// lib/operaciones.js

import { supabaseAdmin } from './supabaseAdmin';

export const CAPITAL_POR_OPERACION = 10000;
export const COMISION_POR_OPERACION = 5;
export const OBJETIVO_RENTABILIDAD = 0.03; // 3% neto

export function calcularAcciones(precioEntrada) {
  if (!precioEntrada || precioEntrada <= 0) return 0;
  return Math.floor(CAPITAL_POR_OPERACION / precioEntrada);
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
      capital: CAPITAL_POR_OPERACION,
      comision_compra: COMISION_POR_OPERACION,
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

/**
 * Calcula si una operación alcanza el 3% NETO al precio dado.
 * Neto = (acciones * precio - acciones * precio_entrada - comisiones) / (acciones * precio_entrada + comisión_compra)
 * Debe ser >= 0.03.
 */
export function alcanza3Neto(operacion, precio) {
  if (!operacion || !precio || precio <= 0) return false;
  const acciones = Number(operacion.acciones);
  const precioEntrada = Number(operacion.precio_entrada);
  const comisionCompra = Number(operacion.comision_compra ?? COMISION_POR_OPERACION);
  const comisionVenta = COMISION_POR_OPERACION;
  const importeCompra = acciones * precioEntrada;
  const importeVenta = acciones * precio;
  const neto = importeVenta - importeCompra - comisionCompra - comisionVenta;
  const rentabilidad = neto / (importeCompra + comisionCompra);
  return rentabilidad >= OBJETIVO_RENTABILIDAD;
}

/**
 * Si el precio alcanza el 3% neto, cierra la operación automáticamente.
 * Devuelve { cerrada: boolean, operacion }.
 */
export async function cerrarSiAlcanza3(operacion, precio, fecha) {
  if (!operacion || operacion.estado !== 'abierta') return { cerrada: false };
  if (!alcanza3Neto(operacion, precio)) return { cerrada: false };

  const res = await registrarVenta({
    id: operacion.id,
    fechaVenta: fecha,
    precioVenta: precio,
    comisionVenta: COMISION_POR_OPERACION
  });
  return { cerrada: res.ok, operacion: res.operacion };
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

  const comisionCompra = Number(op.comision_compra ?? COMISION_POR_OPERACION);
  const comisionV = Number(comisionVenta ?? COMISION_POR_OPERACION);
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

export function haAlcanzadoObjetivo(operacion) {
  if (!operacion) return false;
  const precioEntrada = Number(operacion.precio_entrada);
  const maximo = Number(operacion.maximo_alcanzado);
  const comisiones = Number(operacion.comision_compra ?? COMISION_POR_OPERACION) + COMISION_POR_OPERACION;
  const acciones = Number(operacion.acciones);
  if (!precioEntrada || !maximo || !acciones) return false;
  const neto = acciones * maximo - acciones * precioEntrada - comisiones;
  const rentabilidad = neto / (acciones * precioEntrada + COMISION_POR_OPERACION);
  return rentabilidad >= OBJETIVO_RENTABILIDAD;
}
