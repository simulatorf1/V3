// lib/backfill.js

import { supabaseAdmin } from './supabaseAdmin';
import { descargarVelas } from './yahoo';
import { calcularSMI } from './indicador';
import {
  registrarEntrada,
  registrarVenta,
  actualizarMaximo,
  calcularComisiones,
  precioVentaTeorico
} from './operaciones';
import { generarArticuloEntrada, generarArticuloCierre } from './articulos';

const DIAS_MAXIMO_POSTERIOR = 30;

function detectarSenalesEnRango(velas, smis, desde, hasta) {
  const senales = [];
  for (let i = 2; i < smis.length; i++) {
    const s0 = smis[i];
    const s1 = smis[i - 1];
    const s2 = smis[i - 2];
    if (s0 === null || s1 === null || s2 === null) continue;

    const fecha = velas[i].date;
    if (fecha < desde || fecha > hasta) continue;

    const enSobreventa = s1 < -40;
    const giraAlAlza = s0 > s1;
    const veniaBajandoOPlano = s2 >= s1;

    if (enSobreventa && giraAlAlza && veniaBajandoOPlano) {
      senales.push({
        fechaSenal: fecha,
        precioEntrada: velas[i].close,
        smiAnterior: s1,
        smiActual: s0,
        smiPrevio: s2,
        indiceVela: i
      });
    }
  }
  return senales;
}

function buscarVenta(operacion, velas, desdeIndice, hasta) {
  const precioTeorico = precioVentaTeorico(operacion);
  if (!precioTeorico) return null;

  for (let j = desdeIndice + 1; j < velas.length; j++) {
    const v = velas[j];
    if (v.date > hasta) break;
    if ((v.high || 0) >= precioTeorico) {
      return { fechaVenta: v.date, precioVenta: v.close };
    }
  }
  return null;
}

function calcularMaximoPosterior(velas, fechaVenta, dias) {
  const idxVenta = velas.findIndex((v) => v.date === fechaVenta);
  if (idxVenta === -1) return { maximo: null, fechaMaximo: null };
  let maximo = -Infinity;
  let fechaMaximo = null;
  for (let j = idxVenta + 1; j < velas.length && j <= idxVenta + dias; j++) {
    const v = velas[j];
    if ((v.high || 0) > maximo) {
      maximo = v.high;
      fechaMaximo = v.date;
    }
  }
  return { maximo: maximo > -Infinity ? maximo : null, fechaMaximo };
}

export async function backfillEmpresa(empresa, desde, hasta) {
  const tickerUpper = empresa.ticker.toUpperCase();

  const { velas: velasRaw } = await descargarVelas(tickerUpper, '6mo', '1d');
  if (!velasRaw || velasRaw.length < 20) {
    throw new Error('Datos insuficientes para ' + tickerUpper);
  }

  const hoy = new Date().toISOString().slice(0, 10);
  const velas = velasRaw.filter((v) => v.date < hoy);
  const smis = calcularSMI(velas);

  const senales = detectarSenalesEnRango(velas, smis, desde, hasta);

  const operacionesCreadas = [];
  const operacionesCerradas = [];
  const articulosCreados = [];

  for (const s of senales) {
    const { operacion, creada } = await registrarEntrada({
      ticker: tickerUpper,
      fechaSenal: s.fechaSenal,
      precioEntrada: s.precioEntrada,
      smiAnterior: s.smiAnterior,
      smiActual: s.smiActual
    });

    if (creada && operacion) {
      operacionesCreadas.push(operacion);

      try {
        const analisisMin = {
          velasUltimas60: velas.slice(-120),
          smisUltimos60: smis.slice(-120),
          precioActual: velas[velas.length - 1].close,
          smiActual: smis[smis.length - 1]
        };
        const art = await generarArticuloEntrada(operacion, empresa, analisisMin);
        if (art) articulosCreados.push(art);
      } catch (e) {
        console.error('Error artículo entrada backfill:', e.message);
      }

      const venta = buscarVenta(operacion, velas, s.indiceVela, hasta);
      if (venta) {
        const comisionVenta = calcularComisiones(operacion.acciones * venta.precioVenta);
        const res = await registrarVenta({
          id: operacion.id,
          fechaVenta: venta.fechaVenta,
          precioVenta: venta.precioVenta,
          comisionVenta
        });
        if (res.ok) {
          operacionesCerradas.push(res.operacion);
          try {
            await generarArticuloCierre(res.operacion, empresa);
          } catch (e) {
            console.error('Error artículo cierre backfill:', e.message);
          }

          // Máximo posterior
          const { maximo, fechaMaximo } = calcularMaximoPosterior(velas, venta.fechaVenta, DIAS_MAXIMO_POSTERIOR);
          if (maximo) {
            await supabaseAdmin
              .from('operaciones')
              .update({
                maximo_posterior: maximo,
                fecha_maximo_posterior: fechaMaximo,
                rentabilidad_max_posterior: ((maximo - venta.precioVenta) / venta.precioVenta) * 100
              })
              .eq('id', operacion.id);
          }
        }
      }
    }
  }

  const ultimaFecha = velas[velas.length - 1].date;
  const precioActual = velas[velas.length - 1].close;
  const { data: abiertas } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('ticker', tickerUpper)
    .eq('estado', 'abierta');
  for (const op of abiertas || []) {
    await actualizarMaximo(op, precioActual, ultimaFecha);
  }

  return {
    ticker: tickerUpper,
    senalesDetectadas: senales.length,
    operacionesCreadas: operacionesCreadas.length,
    operacionesCerradas: operacionesCerradas.length,
    articulosCreados: articulosCreados.length
  };
}
