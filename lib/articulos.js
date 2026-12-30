// lib/articulos.js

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

// Plantillas de titulares para entradas. Usan {nombre} y {precio}.
const TITULARES_ENTRADA = [
  `El 3% entra en {nombre} a {precio} €: el SMI dio la señal`,
  `{nombre} a {precio} €: el giro del SMI que hemos aprovechado`,
  `Nueva entrada en {nombre} a {precio} €`,
  `Entramos en {nombre}: precio de entrada {precio} €`,
  `{nombre} entra en cartera a {precio} €`,
  `Compras en {nombre} a {precio} € tras el giro del SMI`,
  `El SMI dijo "compra" en {nombre}: entramos a {precio} €`,
  `{nombre} a {precio} €: así aprovechamos la sobreventa`,
  `Entrada en {nombre}: el SMI gira al alza a {precio} €`,
  `{nombre} cae por debajo de -40 en el SMI: compramos a {precio} €`,
  `Oportunidad en {nombre}: entramos a {precio} €`,
  `El 3% compra {nombre} a {precio} €`,
  `{nombre} en cartera: precio de entrada {precio} €`,
  `Compra en {nombre}: {precio} € por acción`,
  `{nombre} a {precio} €: el SMI confirmó el giro`,
  `Giro alcista en el SMI de {nombre}: entramos a {precio} €`,
  `{nombre} marca mínimos en el SMI: compra a {precio} €`,
  `Nueva posición: {nombre} a {precio} €`,
  `El 3% abre posición en {nombre} a {precio} €`,
  `{nombre} se incorpora a la cartera a {precio} €`,
  `Sobreventa en {nombre}: el SMI gira y entramos a {precio} €`,
  `Entrada en {nombre}: {precio} € por acción`,
  `{nombre} a {precio} €: compra confirmada por el SMI`,
  `El 3% compra {nombre} tras el giro del SMI`,
  `{nombre} entra en el 3%: {precio} € por acción`,
  `Aprovechamos la sobreventa de {nombre}: entramos a {precio} €`,
  `{nombre} a {precio} €: el SMI dice "compra"`,
  `Nueva compra: {nombre} a {precio} €`,
  `El 3% se posiciona en {nombre} a {precio} €`,
  `{nombre} a {precio} €: entrada tras el giro alcista del SMI`,
  `Entramos en {nombre} a {precio} €: el SMI lo confirma`,
  `{nombre} en cartera a {precio} €: así fue la señal`,
  `Compra confirmada: {nombre} a {precio} €`,
  `El SMI marca compra en {nombre}: {precio} € por acción`,
  `{nombre} a {precio} €: nueva entrada en cartera`,
  `Sobreventa extrema en {nombre}: compramos a {precio} €`,
  `{nombre} entra en el 3% a {precio} €: el SMI giró al alza`,
  `El 3% compra {nombre} a {precio} €: el SMI lo confirma`,
  `{nombre} a {precio} €: la señal del SMI que esperábamos`,
  `Nueva entrada en cartera: {nombre} a {precio} €`
];

// Plantillas de titulares para cierres. Usan {nombre}, {rentabilidad}, {precio}.
const TITULARES_CIERRE = [
  `El 3% vende {nombre} con {rentabilidad} de rentabilidad`,
  `{nombre}: cerramos con {rentabilidad}`,
  `Venta en {nombre}: {rentabilidad} de beneficio`,
  `El 3% cierra {nombre} con {rentabilidad} de ganancia`,
  `{nombre} a {precio} €: vendemos con {rentabilidad}`,
  `Cerramos {nombre} con {rentabilidad}`,
  `{nombre}: el 3% vendido en {precio} €, {rentabilidad} de rentabilidad`,
  `Vendemos {nombre} con {rentabilidad} de ganancia`,
  `El 3% cierra posición en {nombre}: {rentabilidad}`,
  `{nombre} alcanza el objetivo: vendemos con {rentabilidad}`,
  `Cierre en {nombre}: {rentabilidad} de beneficio neto`,
  `{nombre} a {precio} €: vendemos y cerramos con {rentabilidad}`,
  `Venta confirmada: {nombre} con {rentabilidad}`,
  `El 3% vende {nombre}: {precio} € por acción, {rentabilidad}`,
  `Cerramos {nombre}: {rentabilidad} de beneficio`,
  `{nombre} en {precio} €: el 3% vendió con {rentabilidad}`,
  `El 3% cierra {nombre} al alcanzar el 3%`,
  `{nombre}: vendemos en {precio} € con {rentabilidad}`,
  `El 3% vende {nombre} con {rentabilidad} de ganancia neta`,
  `Cerramos posición en {nombre}: {rentabilidad}`,
  `{nombre} alcanza el 3%: vendemos con {rentabilidad}`,
  `Venta en {nombre}: {precio} € por acción, {rentabilidad}`,
  `El 3% cierra {nombre}: {rentabilidad} de rentabilidad`,
  `{nombre} a {precio} €: cerramos con {rentabilidad}`,
  `El 3% vende {nombre} y suma {rentabilidad}`,
  `{nombre}: {rentabilidad} en el bolsillo tras vender a {precio} €`,
  `Cerramos {nombre} con {rentabilidad} de beneficio neto`,
  `Vendemos {nombre} a {precio} €: {rentabilidad}`,
  `El 3% cierra {nombre}: {rentabilidad}`,
  `{nombre} a {precio} €: vendemos con {rentabilidad}`,
  `El 3% vende {nombre} al alcanzar el 3%`,
  `{nombre}: cerramos con {rentabilidad} de rentabilidad`,
  `Venta en {nombre}: {rentabilidad} de ganancia neta`,
  `El 3% cierra {nombre}: {precio} € por acción`,
  `{nombre} a {precio} €: {rentabilidad} de beneficio`,
  `Cerramos {nombre} con {rentabilidad}`,
  `El 3% vende {nombre}: {rentabilidad}`,
  `{nombre} alcanza el 3%: cerramos con {rentabilidad}`,
  `Venta confirmada en {nombre}: {rentabilidad}`,
  `El 3% cierra {nombre}: {rentabilidad} de rentabilidad neta`
];

function elegirTitular(plantillas, variables) {
  const idx = Math.floor(Math.random() * plantillas.length);
  let t = plantillas[idx];
  for (const [k, v] of Object.entries(variables)) {
    t = t.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
  }
  return t;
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
  const precioEntrada = Number(operacion.precio_entrada);
  const titulo = elegirTitular(TITULARES_ENTRADA, {
    nombre,
    precio: formatoPrecio(precioEntrada)
  });

  const smiAnterior = Number(operacion.smi_anterior);
  const smiActual = Number(operacion.smi_actual);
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

El objetivo de la estrategia es alcanzar una rentabilidad neta mínima del **3%** sobre el capital comprometido, después de comisiones. La operación permanece abierta hasta que se alcanza ese objetivo.

> Esta entrada es un registro automático de una cartera modelo. No constituye una recomendación de inversión ni una orden real de compra.`;

  const resumen = `El 3% registra una entrada en ${nombre} (${ticker}) el ${operacion.fecha_senal} a ${formatoPrecio(precioEntrada)} € tras cumplirse la condición de giro alcista del SMI desde sobreventa extrema.`;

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
  const rentabilidad = formatoPorcentaje(operacion.rentabilidad_neta);
  const precioVenta = Number(operacion.precio_venta);
  const titulo = elegirTitular(TITULARES_CIERRE, {
    nombre,
    rentabilidad,
    precio: formatoPrecio(precioVenta)
  });

  const contenido = `## Cierre de la operación en ${nombre} (${ticker})

La operación abierta el **${operacion.fecha_entrada}** en **${nombre}** (${ticker}) se ha cerrado el **${operacion.fecha_venta}**.

### Resultado

- **Precio de entrada:** ${formatoPrecio(operacion.precio_entrada)} €
- **Precio de venta:** ${formatoPrecio(precioVenta)} €
- **Acciones:** ${operacion.acciones}
- **Comisión total (compra + venta):** ${formatoPrecio(Number(operacion.comision_compra) + Number(operacion.comision_venta))} €
- **Resultado neto:** ${formatoPrecio(operacion.resultado_neto)} €
- **Rentabilidad neta:** ${rentabilidad}

### Máximo alcanzado durante la operación

- **Máximo alcanzado:** ${formatoPrecio(operacion.maximo_alcanzado)} €
- **Rentabilidad máxima observada:** ${formatoPorcentaje(operacion.maximo_rentabilidad)}

> El máximo alcanzado es un dato retrospectivo: refleja el precio más alto que registró la acción mientras la operación estuvo abierta. No representa un precio que el sistema pudiera haber anticipado.`;

  const resumen = `El 3% cierra la operación en ${nombre} (${ticker}) con una rentabilidad neta de ${rentabilidad}.`;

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
