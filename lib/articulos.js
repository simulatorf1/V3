// lib/articulos.js
// Generación automática de artículos para las entradas y cierres de EL 3%.

import { supabaseAdmin } from './supabaseAdmin';

function slugify(texto) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatoPrecio(n) {
  if (n === null || n === undefined) return '—';
  return Number(n).toFixed(2);
}

function formatoPorcentaje(n) {
  if (n === null || n === undefined) return '—';
  const signo = n >= 0 ? '+' : '';
  return `${signo}${Number(n).toFixed(2)}%`;
}

function slugEntrada(ticker, fechaSenal) {
  return `entrada-${ticker.toLowerCase()}-${fechaSenal}`;
}

function slugCierre(ticker, fechaVenta) {
  return `cierre-${ticker.toLowerCase()}-${fechaVenta}`;
}

export async function generarArticuloEntrada(operacion, empresa, analisis) {
  if (!operacion || !empresa) return null;
  const slug = slugEntrada(operacion.ticker, operacion.fecha_senal);

  const { data: existente } = await supabaseAdmin
    .from('articulos')
    .select('id')
    .eq('slug', slug)
    .maybeSingle();
  if (existente) return existente;

  const ticker = operacion.ticker;
  const nombre = empresa.nombre || ticker;
  const titulo = `El 3% registra una entrada en ${nombre} tras el giro alcista del SMI`;

  const smiAnterior = Number(operacion.smi_anterior);
  const smiActual = Number(operacion.smi_actual);
  const precioEntrada = Number(operacion.precio_entrada);
  const acciones = Number(operacion.acciones);
  const capital = Number(operacion.capital);
  const comision = Number(operacion.comision_compra);

  const contenido = `## Entrada registrada en ${nombre} (${ticker})

El sistema de **El 3%** ha registrado una entrada en **${nombre}** (${ticker}) el **${operacion.fecha_senal}**.

### Condición cumplida

La estrategia se activa cuando el indicador **SMI** (Stochastic Momentum Index) cumple las tres condiciones siguientes sobre datos diarios cerrados:

1. El SMI de la vela anterior estaba por debajo de **-40** (sobreventa extrema).
2. El SMI gira al alza: el valor actual supera al anterior.
3. El SMI previo al anterior venía bajando o plano, lo que confirma un giro real.

En este caso:

- **SMI anterior:** ${smiAnterior.toFixed(2)}
- **SMI actual:** ${smiActual.toFixed(2)}
- **Umbral de sobreventa:** -40

### Datos de la operación

- **Fecha de la señal:** ${operacion.fecha_senal}
- **Precio de entrada:** ${formatoPrecio(precioEntrada)} €
- **Acciones:** ${acciones}
- **Capital comprometido:** ${formatoPrecio(capital)} €
- **Comisión de compra:** ${formatoPrecio(comision)} €

### Objetivo

El objetivo de la estrategia es alcanzar una rentabilidad neta mínima del **3%** sobre el capital comprometido, después de comisiones. La operación permanece abierta hasta que se alcanza ese objetivo o hasta que se decide vender.

> Esta entrada es un registro automático de una cartera modelo. No constituye una recomendación de inversión ni una orden real de compra.`;

  const resumen = `El 3% registra una entrada en ${nombre} (${ticker}) el ${operacion.fecha_senal} tras cumplirse la condición de giro alcista del SMI desde sobreventa extrema.`;

  const fechaPub = `${operacion.fecha_senal}T00:00:00.000Z`;

  const { data, error } = await supabaseAdmin
    .from('articulos')
    .insert({
      slug,
      titulo,
      ticker,
      operacion_id: operacion.id,
      tipo: 'entrada',
      contenido,
      resumen,
      publicado_at: fechaPub,
      actualizado_at: fechaPub
    })
    .select()
    .single();

  if (error) {
    console.error('Error creando artículo de entrada:', error);
    return null;
  }
  return data;
}

export async function generarArticuloCierre(operacion, empresa) {
  if (!operacion || !empresa) return null;
  const slug = slugCierre(operacion.ticker, operacion.fecha_venta);

  const { data: existente } = await supabaseAdmin
    .from('articulos')
    .select('id')
    .eq('slug', slug)
    .maybeSingle();
  if (existente) return existente;

  const ticker = operacion.ticker;
  const nombre = empresa.nombre || ticker;
  const titulo = `El 3% cierra la operación en ${nombre} con una rentabilidad neta de ${formatoPorcentaje(operacion.rentabilidad_neta)}`;

  const contenido = `## Cierre de la operación en ${nombre} (${ticker})

La operación abierta el **${operacion.fecha_entrada}** en **${nombre}** (${ticker}) se ha cerrado el **${operacion.fecha_venta}**.

### Resultado

- **Precio de entrada:** ${formatoPrecio(operacion.precio_entrada)} €
- **Precio de venta:** ${formatoPrecio(operacion.precio_venta)} €
- **Acciones:** ${operacion.acciones}
- **Comisión total (compra + venta):** ${formatoPrecio(Number(operacion.comision_compra) + Number(operacion.comision_venta))} €
- **Resultado neto:** ${formatoPrecio(operacion.resultado_neto)} €
- **Rentabilidad neta:** ${formatoPorcentaje(operacion.rentabilidad_neta)}

### Máximo alcanzado durante la operación

- **Máximo alcanzado:** ${formatoPrecio(operacion.maximo_alcanzado)} €
- **Rentabilidad máxima observada:** ${formatoPorcentaje(operacion.maximo_rentabilidad)}

> El máximo alcanzado es un dato retrospectivo: refleja el precio más alto que registró la acción mientras la operación estuvo abierta. No representa un precio que el sistema pudiera haber anticipado.`;

  const resumen = `El 3% cierra la operación en ${nombre} (${ticker}) con una rentabilidad neta de ${formatoPorcentaje(operacion.rentabilidad_neta)}.`;

  const fechaPub = `${operacion.fecha_venta}T00:00:00.000Z`;

  const { data, error } = await supabaseAdmin
    .from('articulos')
    .insert({
      slug,
      titulo,
      ticker,
      operacion_id: operacion.id,
      tipo: 'cierre',
      contenido,
      resumen,
      publicado_at: fechaPub,
      actualizado_at: fechaPub
    })
    .select()
    .single();

  if (error) {
    console.error('Error creando artículo de cierre:', error);
    return null;
  }
  return data;
}
