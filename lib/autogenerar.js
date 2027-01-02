// lib/autogenerar.js


import { supabase } from './supabase';
import { supabaseAdmin } from './supabaseAdmin';
import { descargarVelas, infoTicker } from './yahoo';
import { calcularSMI, zonaSMI } from './indicador';
import { detectarSenalEL3, estadoEL3 } from './senales';
import { registrarEntrada, actualizarMaximo, cerrarSiAlcanza3 } from './operaciones';
import { generarArticuloEntrada, generarArticuloCierre } from './articulos';

const NUM_VELAS_DATOS = 60;
const NUM_VELAS_GRAFICO = 250;

function slugify(texto) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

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
      sector: info.sector,
      activa: true
    })
    .select()
    .single();

  if (error) {
    console.error('Error insertando empresa:', error);
    return null;
  }

  return nueva;
}

function mergeVelas(velasHistoricas, velasNuevas) {
  const mapa = new Map();
  for (const v of velasHistoricas || []) {
    if (v && v.date) mapa.set(v.date, v);
  }
  for (const v of velasNuevas || []) {
    if (v && v.date) mapa.set(v.date, v);
  }
  return Array.from(mapa.values()).sort((a, b) => (a.date < b.date ? -1 : 1));
}

export async function generarAnalisis(ticker, empresa) {
  const tickerUpper = ticker.toUpperCase();

  // Leer historial existente
  const { data: paginaExistente } = await supabaseAdmin
    .from('paginas')
    .select('datos, velas_grafico')
    .eq('ticker', tickerUpper)
    .maybeSingle();

  const historialGrafico = paginaExistente?.velas_grafico || {};
  const velasGraficoPrevias = historialGrafico.velas || [];
  const smisGraficoPrevios = historialGrafico.smis || [];

  // Descargar solo la última vela
  let velasNuevas = [];
  try {
    const { velas } = await descargarVelas(tickerUpper, '5d', '1d');
    velasNuevas = velas || [];
  } catch (e) {
    console.error('Error descargando velas:', e.message);
    // Si falla la descarga y tenemos historial, seguimos con el historial
    if (velasGraficoPrevias.length < 20) {
      throw new Error('Datos insuficientes para ' + tickerUpper);
    }
  }

  // Filtrar la vela del día en curso
  const hoy = new Date().toISOString().slice(0, 10);
  const velasNuevasFiltradas = velasNuevas.filter((v) => v.date < hoy);

  // Merge con el historial
  const velas = mergeVelas(velasGraficoPrevias, velasNuevasFiltradas);
  if (velas.length < 20) {
    throw new Error('Datos insuficientes para ' + tickerUpper);
  }

  // Guardar las últimas 250 velas para el gráfico
  const velasParaGrafico = velas.slice(-NUM_VELAS_GRAFICO);

  // Calcular SMI sobre las últimas 60 velas (suficiente para el SMI)
  const velasParaSMI = velas.slice(-NUM_VELAS_DATOS);
  const smis = calcularSMI(velasParaSMI);
  const smiActual = smis[smis.length - 1];
  const zona = zonaSMI(smiActual);

  const senalEL3 = detectarSenalEL3(velasParaSMI, smis);
  const estado3 = estadoEL3(velasParaSMI, smis);

  const velasDatos = velasParaSMI.slice(-NUM_VELAS_DATOS).map((v) => ({
    date: v.date,
    open: v.open,
    high: v.high,
    low: v.low,
    close: v.close,
    volume: v.volume
  }));
  const smisDatos = smis.slice(-NUM_VELAS_DATOS);

  // Para el gráfico, guardar también los SMIs del último año (recalculados sobre las últimas 60)
  const smisParaGrafico = smis.slice(-NUM_VELAS_GRAFICO);

  return {
    ticker: tickerUpper,
    precioActual: velas[velas.length - 1].close,
    smiActual,
    zona,
    smiUltimos3: smis.slice(-3),
    senalEL3,
    estadoEL3: estado3,
    velasUltimas60: velasDatos,
    smisUltimos60: smisDatos,
    velasGrafico: velasParaGrafico,
    smisGrafico: smisParaGrafico,
    generado_at: new Date().toISOString()
  };
}

export async function procesarEmpresa(empresa) {
  const tickerUpper = empresa.ticker.toUpperCase();

  const analisis = await generarAnalisis(tickerUpper, empresa);

  const slug = `${tickerUpper.toLowerCase()}__${slugify(empresa.nombre)}`;

  // Guardar en paginas: datos pequeño (60 velas) + velas_grafico (250 velas)
  const { error: errUpsert } = await supabaseAdmin
    .from('paginas')
    .upsert(
      {
        empresa_id: empresa.id,
        ticker: tickerUpper,
        slug,
        datos: {
          ticker: analisis.ticker,
          precioActual: analisis.precioActual,
          smiActual: analisis.smiActual,
          zona: analisis.zona,
          smiUltimos3: analisis.smiUltimos3,
          senalEL3: analisis.senalEL3,
          estadoEL3: analisis.estadoEL3,
          velasUltimas60: analisis.velasUltimas60,
          smisUltimos60: analisis.smisUltimos60,
          generado_at: analisis.generado_at
        },
        velas_grafico: {
          velas: analisis.velasGrafico,
          smis: analisis.smisGrafico
        },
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
        try {
          const { data: empresaFull } = await supabaseAdmin
            .from('empresas')
            .select('*')
            .eq('ticker', tickerUpper)
            .maybeSingle();
          if (empresaFull) {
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
