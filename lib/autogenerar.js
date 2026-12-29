// lib/autogenerar.js

import { supabase } from './supabase';
import { supabaseAdmin } from './supabaseAdmin';
import { descargarVelas, infoTicker } from './yahoo';
import { calcularSMI, zonaSMI } from './indicador';
import { detectarSenalEL3, estadoEL3 } from './senales';
import { registrarEntrada, actualizarMaximo, cerrarSiAlcanza3 } from './operaciones';
import { generarArticuloEntrada } from './articulos';

const NUM_VELAS = 120;

function slugify(texto) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Busca la empresa por ticker. Si no existe, la crea con datos de Yahoo.
 * NO analiza. Solo crea la fila en `empresas`.
 */
export async function obtenerOCrearEmpresa(tickerUsuario) {
  const tickerUpper = tickerUsuario.toUpperCase();

  const { data: existente } = await supabase
    .from('empresas')
    .select('*')
    .eq('ticker', tickerUpper)
    .maybeSingle();

  if (existente) return existente;

  let info;
  try {
    info = await infoTicker(tickerUpper);
  } catch (e) {
    console.error('Yahoo no reconoce el ticker:', tickerUpper, e.message);
    return null;
  }

  const { data: nueva, error } = await supabaseAdmin
    .from('empresas')
    .insert({
      ticker: info.ticker,
      nombre: info.nombre,
      mercado: info.mercado,
      sector: info.sector
    })
    .select()
    .single();

  if (error) {
    console.error('Error insertando empresa:', error);
    return null;
  }

  return nueva;
}

/**
 * Analiza una empresa: descarga velas diarias, calcula SMI, detecta señal EL 3%.
 * Devuelve un objeto pequeño (sin noticias, sector, fundamentales, semanales).
 */
export async function generarAnalisis(ticker, empresa) {
  const tickerUpper = ticker.toUpperCase();

  const { velas: velasRaw } = await descargarVelas(tickerUpper, '1y', '1d');
  if (!velasRaw || velasRaw.length < 20) {
    throw new Error('Datos insuficientes para ' + tickerUpper);
  }

  const hoy = new Date().toISOString().slice(0, 10);
  const velas = velasRaw.filter((v) => v.date < hoy);
  if (velas.length < 20) {
    throw new Error('Datos insuficientes tras filtrar vela en curso para ' + tickerUpper);
  }

  const smis = calcularSMI(velas);
  const smiActual = smis[smis.length - 1];
  const zona = zonaSMI(smiActual);

  const senalEL3 = detectarSenalEL3(velas, smis);
  const estado3 = estadoEL3(velas, smis);

  const velasUltimas = velas.slice(-NUM_VELAS).map((v) => ({
    date: v.date,
    open: v.open,
    high: v.high,
    low: v.low,
    close: v.close
  }));
  const smisUltimos = smis.slice(-NUM_VELAS);

  return {
    ticker: tickerUpper,
    precioActual: velas[velas.length - 1].close,
    smiActual,
    zona,
    smiUltimos3: smis.slice(-3),
    senalEL3,
    estadoEL3: estado3,
    velasUltimas60: velasUltimas,
    smisUltimos60: smisUltimos,
    generado_at: new Date().toISOString()
  };
}

/**
 * Procesa una empresa completa (la llama el cron):
 * - Genera análisis
 * - Guarda en `paginas` con datos pequeños
 * - Si hay señal, registra entrada + genera artículo
 * - Actualiza máximo de operaciones abiertas
 */
export async function procesarEmpresa(empresa) {
  const tickerUpper = empresa.ticker.toUpperCase();

  const analisis = await generarAnalisis(tickerUpper, empresa);

  // Guardar en paginas (datos pequeños)
  const slug = `${tickerUpper.toLowerCase()}__${slugify(empresa.nombre)}`;
  const { error: errUpsert } = await supabaseAdmin
    .from('paginas')
    .upsert(
      {
        empresa_id: empresa.id,
        ticker: tickerUpper,
        slug,
        datos: analisis,
        precio_actual: analisis.precioActual ?? null,
        zona: analisis.zona ?? null,
        smi_actual: analisis.smiActual ?? null,
        smi_ultimos_3: analisis.smiUltimos3 ?? null,
        actualizado_at: new Date().toISOString()
      },
      { onConflict: 'ticker' }
    );

  if (errUpsert) {
    console.error('Error guardando análisis:', errUpsert);
    throw new Error('Error guardando análisis: ' + JSON.stringify(errUpsert));
  }

  // Si hay señal, registrar entrada + artículo
  let operacionCreada = null;
  let articuloCreado = null;

  if (analisis.senalEL3) {
    const s = analisis.senalEL3;
    const { operacion, creada } = await registrarEntrada({
      ticker: tickerUpper,
      fechaSenal: s.fechaSenal,
      precioEntrada: s.precioEntrada,
      smiAnterior: s.smiAnterior,
      smiActual: s.smiActual
    });
    if (creada && operacion) {
      operacionCreada = operacion;
      try {
        articuloCreado = await generarArticuloEntrada(operacion, empresa, analisis);
      } catch (e) {
        console.error('Error generando artículo de entrada:', e.message);
      }
    }
  }

  // Actualizar máximo y comprobar venta automática al 3% neto
  if (analisis.precioActual && analisis.velasUltimas60?.length) {
    const ultimaFecha = analisis.velasUltimas60[analisis.velasUltimas60.length - 1].date;
    const { data: abiertas } = await supabaseAdmin
      .from('operaciones')
      .select('*')
      .eq('ticker', tickerUpper)
      .eq('estado', 'abierta');
    for (const op of abiertas || []) {
      const opActualizada = await actualizarMaximo(op, analisis.precioActual, ultimaFecha);
      const { cerrada } = await cerrarSiAlcanza3(opActualizada || op, analisis.precioActual, ultimaFecha);
      if (cerrada) {
        // Generar artículo de cierre si es nuevo
        try {
          const { data: empresaFull } = await supabaseAdmin
            .from('empresas')
            .select('*')
            .eq('ticker', tickerUpper)
            .maybeSingle();
          if (empresaFull) {
            const { generarArticuloCierre } = await import('./articulos');
            const { data: opCerrada } = await supabaseAdmin
              .from('operaciones')
              .select('*')
              .eq('id', op.id)
              .maybeSingle();
            if (opCerrada) {
              await generarArticuloCierre(opCerrada, empresaFull);
            }
          }
        } catch (e) {
          console.error('Error generando artículo de cierre:', e.message);
        }
      }
    }
  }

  return {
    ticker: tickerUpper,
    precioActual: analisis.precioActual,
    smiActual: analisis.smiActual,
    senal: analisis.senalEL3 ? true : false,
    operacionCreada: operacionCreada ? operacionCreada.id : null,
    articuloCreado: articuloCreado ? articuloCreado.slug : null
  };
}
