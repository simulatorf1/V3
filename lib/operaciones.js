// lib/operaciones.js
// Registro y gestión de operaciones de la estrategia EL 3%.

import { supabaseAdmin } from './supabaseAdmin';

export const CAPITAL_POR_OPERACION = 10000;
export const COMISION_POR_OPERACION = 5;
export const OBJETIVO_RENTABILIDAD = 0.03; // 3% neto

/**
 * Calcula el número de acciones enteras que caben en el capital.
 */
export function calcularAcciones(precioEntrada) {
  if (!precioEntrada || precioEntrada <= 0) return 0;
  return Math.floor(CAPITAL_POR_OPERACION / precioEntrada);
}

/**
 * Genera un identificador único y reproducible para una operación.
 */
export function generarIdUnico(ticker, fechaSenal) {
  return `${ticker.toUpperCase()}_${fechaSenal}`;
}

/**
 * Registra una operación nueva a partir de una señal EL 3%.
 * Si ya existe una operación para ese ticker y fecha, la devuelve sin duplicar.
 */
export async function registrarEntrada({ ticker, fechaSenal, precioEntrada, smiAnterior, smiActual }) {
  const tickerUpper = ticker.toUpperCase();
  const idUnico = generarIdUnico(tickerUpper, fechaSenal);

  const { data: existente } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('id_unico', idUnico)
    .maybeSingle();

  if (existente) return { operacion: existente, creada: false };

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

/**
 * Actualiza el máximo alcanzado de una operación abierta con la cotización actual.
 */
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
 * Registra la venta de una operación abierta.
 * Calcula resultado neto y rentabilidad neta (después de comisiones).
 */
export async function registrarVenta({ id, fechaVenta, precioVenta, comisionVenta }) {
  const { data: op, error: errLectura } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (errLectura || !op) {
    return { ok: false, error: 'Operación no encontrada' };
  }
  if (op.estado !== 'abierta') {
    return { ok: false, error: 'La operación ya está cerrada' };
  }
  if (!precioVenta || precioVenta <= 0) {
    return { ok: false, error: 'Precio de venta inválido' };
  }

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

/**
 * Devuelve true si la operación ha alcanzado el objetivo del 3% neto.
 */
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
