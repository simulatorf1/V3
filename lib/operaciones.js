// lib/operaciones.js

import { supabaseAdmin } from './supabaseAdmin';

export const CAPITAL_POR_OPERACION = 10000;
export const COMISION_FIJA = 6;
export const COMISION_VARIABLE = 0.0001; // 0.01%
export const OBJETIVO_RENTABILIDAD = 0.03; // 3% neto

export function calcularAcciones(precioEntrada) {
  if (!precioEntrada || precioEntrada <= 0) return 0;
  return Math.floor(CAPITAL_POR_OPERACION / precioEntrada);
}

export function calcularComisiones(importe) {
  if (!importe || importe <= 0) return COMISION_FIJA;
  return COMISION_FIJA + importe * COMISION_VARIABLE;
}

export function generarIdUnico(ticker, fechaSenal) {
  return `${ticker.toUpperCase()}_${fechaSenal}`;
}

export async function registrarEntrada({ ticker, fechaSenal, precioEntrada, smiAnterior, smiActual }) {
  const tickerUpper = ticker.toUpperCase();
  const idUnico = generarIdUnico(tickerUpper, fechaSenal);

  const { data: existente } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('id_unico', idUnico)
    .maybeSingle();

  if (existente) return { operacion: existente, creada: false, motivo: 'ya_existe_misma_fecha' };

  const { data: abierta } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('ticker', tickerUpper)
    .eq('estado', 'abierta')
    .maybeSingle();

  if (abierta) return { operacion: abierta, creada: false, motivo: 'ya_hay_abierta' };

  const acciones = calcularAcciones(precioEntrada);
  if (acciones <= 0) {
    return { operacion: null, creada: false, error: 'Precio de entrada inválido o capital insuficiente' };
  }

  const importeCompra = acciones * precioEntrada;
  const comisionCompra = calcularComisiones(importeCompra);

  const { data, error } = await supabaseAdmin
    .from('operaciones')
    .insert({
      id_unico: idUnico,
      ticker: tickerUpper,
      fecha_senal: fechaSenal,
      fecha_entrada: fechaSenal,
      precio_entrada: precioEntrada,
      smi_anterior: smiAnterior,
      smi_actual: smiActual,
      capital: importeCompra,
      comision_compra: comisionCompra,
      acciones,
      estado: 'abierta',
      maximo_alcanzado: precioEntrada,
      maximo_rentabilidad: 0,
      maximo_fecha: fechaSenal
    })
    .select()
    .single();

  if (error) {
    console.error('Error registrando entrada:', error);
    return { operacion: null, creada: false, error: error.message };
  }

  return { operacion: data, creada: true };
}

export async function actualizarMaximo(operacion, precioActual, fechaActual) {
  if (!operacion || operacion.estado !== 'abierta') return operacion;
  if (!precioActual || precioActual <= 0) return operacion;

  const maxActual = operacion.maximo_alcanzado ?? operacion.precio_entrada;
  if (precioActual <= maxActual) return operacion;

  const rentabilidadMax = ((precioActual - operacion.precio_entrada) / operacion.precio_entrada) * 100;
  const { data, error } = await supabaseAdmin
    .from('operaciones')
    .update({
      maximo_alcanzado: precioActual,
      maximo_rentabilidad: rentabilidadMax,
      maximo_fecha: fechaActual,
      actualizada_at: new Date().toISOString()
    })
    .eq('id', operacion.id)
    .select()
    .single();

  if (error) {
    console.error('Error actualizando máximo:', error);
    return operacion;
  }
  return data;
}

export function precioVentaTeorico(operacion) {
  const acciones = Number(operacion.acciones);
  const precioEntrada = Number(operacion.precio_entrada);
  const comisionCompra = Number(operacion.comision_compra ?? COMISION_FIJA);
  if (!acciones || !precioEntrada) return null;

  const importeCompra = acciones * precioEntrada;
  const denom = importeCompra + comisionCompra;
  let P = (OBJETIVO_RENTABILIDAD * denom + importeCompra + comisionCompra) / acciones + 2;
  for (let i = 0; i < 3; i++) {
    const comisionVenta = calcularComisiones(acciones * P);
    P = (OBJETIVO_RENTABILIDAD * denom + importeCompra + comisionCompra + comisionVenta) / acciones;
  }
  return P;
}

export async function registrarVenta({ id, fechaVenta, precioVenta, comisionVenta }) {
  const { data: op, error: errLectura } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (errLectura || !op) return { ok: false, error: 'Operación no encontrada' };
  if (op.estado !== 'abierta') return { ok: false, error: 'La operación ya está cerrada' };
  if (!precioVenta || precioVenta <= 0) return { ok: false, error: 'Precio de venta inválido' };

  const comisionCompra = Number(op.comision_compra ?? COMISION_FIJA);
  const comisionV = Number(comisionVenta ?? calcularComisiones(Number(op.acciones) * Number(precioVenta)));
  const acciones = Number(op.acciones);
  const precioEntrada = Number(op.precio_entrada);

  const importeCompra = acciones * precioEntrada;
  const importeVenta = acciones * precioVenta;
  const resultadoNeto = importeVenta - importeCompra - comisionCompra - comisionV;
  const rentabilidadNeta = (resultadoNeto / (importeCompra + comisionCompra)) * 100;

  const { data, error } = await supabaseAdmin
    .from('operaciones')
    .update({
      estado: 'cerrada',
      fecha_venta: fechaVenta,
      precio_venta: precioVenta,
      comision_venta: comisionV,
      resultado_neto: resultadoNeto,
      rentabilidad_neta: rentabilidadNeta,
      actualizada_at: new Date().toISOString()
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error registrando venta:', error);
    return { ok: false, error: error.message };
  }

  return { ok: true, operacion: data };
}

export function alcanza3Neto(operacion, precio) {
  if (!operacion || !precio || precio <= 0) return false;
  const acciones = Number(operacion.acciones);
  const precioEntrada = Number(operacion.precio_entrada);
  const comisionCompra = Number(operacion.comision_compra ?? COMISION_FIJA);
  const importeCompra = acciones * precioEntrada;
  const importeVenta = acciones * precio;
  const comisionVenta = calcularComisiones(importeVenta);
  const neto = importeVenta - importeCompra - comisionCompra - comisionVenta;
  const rentabilidad = neto / (importeCompra + comisionCompra);
  return rentabilidad >= OBJETIVO_RENTABILIDAD;
}

export async function cerrarSiAlcanza3(operacion, precio, fecha) {
  if (!operacion || operacion.estado !== 'abierta') return { cerrada: false };
  if (!alcanza3Neto(operacion, precio)) return { cerrada: false };

  const comisionVenta = calcularComisiones(Number(operacion.acciones) * Number(precio));
  const res = await registrarVenta({
    id: operacion.id,
    fechaVenta: fecha,
    precioVenta: precio,
    comisionVenta
  });
  return { cerrada: res.ok, operacion: res.operacion };
}
