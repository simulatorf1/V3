// lib/backfill.js

import { supabaseAdmin } from './supabaseAdmin';
import { descargarVelas } from './yahoo';
import { calcularSMI } from './indicador';
import { registrarEntrada, actualizarMaximo, alcanza3Neto, COMISION_POR_OPERACION } from './operaciones';
import { generarArticuloEntrada, generarArticuloCierre } from './articulos';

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

/**
 * Recorre las velas desde la señal hasta el final del rango y simula la venta
 * si se alcanza el 3% neto. Cierra la operación en la fecha y precio en que ocurre.
 */
async function simularVentaSiToca(operacion, velas, desdeIndice, hasta) {
  for (let j = desdeIndice + 1; j < velas.length; j++) {
    const v = velas[j];
    if (v.date > hasta) break;
    if (alcanza3Neto(operacion, v.high || v.close)) {
      // Si el high alcanza el 3%, vendemos al precio exacto del 3% (neto).
      // Calculamos el precio de venta que produce exactamente 3% neto.
      const acciones = Number(operacion.acciones);
      const precioEntrada = Number(operacion.precio_entrada);
      const comisionCompra = Number(operacion.comision_compra ?? COMISION_POR_OPERACION);
      const comisionVenta = COMISION_POR_OPERACION;
      // Queremos: (acciones * P - acciones * E - comCompra - comVenta) / (acciones * E + comCompra) = 0.03
      // P = (0.03 * (acciones*E + comCompra) + acciones*E + comCompra + comVenta) / acciones
      const importeCompra = acciones * precioEntrada;
      const denom = acciones * precioEntrada + comisionCompra;
      const P = (0.03 * denom + importeCompra + comisionCompra + comisionVenta) / acciones;
      // Si el high de la vela alcanza ese precio, vendemos a ese precio.
      if ((v.high || 0) >= P) {
        return { fechaVenta: v.date, precioVenta: P };
      }
    }
  }
  return null;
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

      // Simular venta al 3% neto
      const venta = await simularVentaSiToca(operacion, velas, s.indiceVela, hasta);
      if (venta) {
        const { registrarVenta } = await import('./operaciones');
        const res = await registrarVenta({
          id: operacion.id,
          fechaVenta: venta.fechaVenta,
          precioVenta: venta.precioVenta,
          comisionVenta: COMISION_POR_OPERACION
        });
        if (res.ok) {
          operacionesCerradas.push(res.operacion);
          try {
            await generarArticuloCierre(res.operacion, empresa);
          } catch (e) {
            console.error('Error artículo cierre backfill:', e.message);
          }
        }
      }
    }
  }

  // Actualizar máximo de las operaciones abiertas del ticker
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
