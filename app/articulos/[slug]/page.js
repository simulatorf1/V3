Vamos con la descarga incremental de 1 vela. Así el cron solo pide la última vela, la añade al historial y guarda el historial completo (250 velas para el gráfico de un año).

---

1. SQL: añadir columna velas_grafico a paginas

Supabase → SQL Editor:

```sql
alter table public.paginas
  add column if not exists velas_grafico jsonb;
```

Eso añade una columna para guardar las 250 velas + 250 SMIs del gráfico. El datos se queda con 60 velas para el SMI y la señal.

---

2. lib/autogenerar.js (completo) — descarga incremental de 1 vela

```js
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
```

Commit: Descarga incremental de 1 vela y velas_grafico separado, directo a main.

---

3. app/analisis/[slug]/page.js (completo) — lee velas_grafico en lugar de datos

```js
// app/analisis/[slug]/page.js

import Link from 'next/link';
import GraficoConGemelos from '../../../components/GraficoConGemelos';
import EstrellaFavorito from '../../../components/EstrellaFavorito';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

export const revalidate = 86400;
const BASE_URL = 'https://equaty.es';

function fechaMadrid(fecha = new Date()) {
  return new Date(fecha).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function fechaCorta(f) { if (!f) return ''; return String(f).slice(0, 10); }
function formatoPrecio(n) { if (n === null || n === undefined) return '—'; return Number(n).toFixed(2) + ' €'; }
function formatoPct(n) { if (n === null || n === undefined) return '—'; const s = n >= 0 ? '+' : ''; return `${s}${Number(n).toFixed(2)}%`; }
function extraerTicker(slug) { if (slug.includes('__')) return slug.split('__')[0].toUpperCase(); return slug.split('-')[0].toUpperCase(); }

async function generateMetadata({ params }) {
  const ticker = extraerTicker(params.slug);
  const { data: empresa } = await supabaseAdmin.from('empresas').select('ticker, nombre').eq('ticker', ticker).maybeSingle();
  if (!empresa) return { title: `${ticker} — Ficha` };
  const titulo = `${empresa.nombre} (${empresa.ticker}) — Precio, SMI y operaciones`;
  const descripcion = `Ficha de ${empresa.nombre} (${empresa.ticker}): evolución del precio, indicador SMI, señales y operaciones registradas.`;
  const canonical = `${BASE_URL}/analisis/${params.slug}`;
  return {
    title: titulo, description: descripcion, alternates: { canonical },
    openGraph: { title: `${titulo} | Equaty`, description: descripcion, url: canonical, siteName: 'Equaty', type: 'article', locale: 'es_ES' }
  };
}

const cardStyle = { padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' };
const thStyle = { textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', background: '#1a1a1a', whiteSpace: 'nowrap' };
const tdStyle = { padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#f5f5f5' };
const seccionTitle = { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' };

export default async function PaginaEmpresa({ params }) {
  const slug = params.slug;
  const ticker = extraerTicker(slug);

  const { data: empresa } = await supabaseAdmin.from('empresas').select('*').eq('ticker', ticker).maybeSingle();
  if (!empresa) {
    return (
      <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center', padding: '80px 16px' }}>
        <h1>{ticker}</h1>
        <p style={{ color: '#a0a0a0', marginTop: '20px' }}>Esta empresa no está registrada todavía.</p>
        <p style={{ marginTop: '20px' }}><Link href="/" style={{ color: '#2563eb' }}>← Volver a la portada</Link></p>
      </div>
    );
  }

  const { data: pagina } = await supabaseAdmin.from('paginas').select('*').eq('ticker', ticker).maybeSingle();
  if (!pagina) {
    return (
      <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center', padding: '80px 16px' }}>
        <h1>{empresa.nombre} ({empresa.ticker})</h1>
        <p style={{ color: '#a0a0a0', marginTop: '20px' }}>Esta empresa está registrada, pero todavía no tiene datos.</p>
        <p style={{ marginTop: '20px' }}><Link href="/" style={{ color: '#2563eb' }}>← Volver a la portada</Link></p>
      </div>
    );
  }

  const analisis = pagina.datos || {};
  const grafico = pagina.velas_grafico || {};
  const velasGrafico = grafico.velas || analisis.velasUltimas60 || [];
  const smisGrafico = grafico.smis || analisis.smisUltimos60 || [];

  const { data: operaciones } = await supabaseAdmin.from('operaciones').select('*').eq('ticker', empresa.ticker).order('fecha_entrada', { ascending: false });
  const abiertas = (operaciones || []).filter((o) => o.estado === 'abierta');
  const cerradas = (operaciones || []).filter((o) => o.estado === 'cerrada');
  const { data: articulos } = await supabaseAdmin.from('articulos').select('slug, titulo, tipo, publicado_at').eq('ticker', empresa.ticker).order('publicado_at', { ascending: false }).limit(10);
  const { data: otrosArticulos } = await supabaseAdmin.from('articulos').select('slug, titulo, ticker, tipo, publicado_at').neq('ticker', empresa.ticker).order('publicado_at', { ascending: false }).limit(8);

  const enCartera = abiertas.length > 0;
  const totalOps = cerradas.length;
  const ganadoras = cerradas.filter((o) => Number(o.resultado_neto) > 0).length;
  const totalResultado = cerradas.reduce((a, o) => a + Number(o.resultado_neto || 0), 0);
  const rentabilidadMedia = totalOps > 0 ? cerradas.reduce((a, o) => a + Number(o.rentabilidad_neta || 0), 0) / totalOps : 0;
  const totalComisiones = cerradas.reduce((a, o) => a + Number(o.comision_compra || 0) + Number(o.comision_venta || 0), 0);

  let precioObjetivo = null;
  if (abiertas.length > 0) {
    const op = abiertas[0];
    const acciones = Number(op.acciones);
    const pe = Number(op.precio_entrada);
    const comC = Number(op.comision_compra || 6);
    const importeCompra = acciones * pe;
    const denom = importeCompra + comC;
    let P = (0.03 * denom + importeCompra + comC) / acciones;
    for (let i = 0; i < 3; i++) { const comV = 6 + acciones * P * 0.0001; P = (0.03 * denom + importeCompra + comC + comV) / acciones; }
    precioObjetivo = P;
  }

  const canonical = `${BASE_URL}/analisis/${slug}`;
  const schema = { '@context': 'https://schema.org', '@type': 'FinancialProduct', name: empresa.nombre, identifier: empresa.ticker, url: canonical };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <link rel="canonical" href={canonical} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      <div className="equaty-grid-2col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: '24px' }}>
        <div>
          <nav style={{ color: '#888', fontSize: '12px', marginBottom: '16px' }}>
            <Link href="/" style={{ color: '#888' }}>Inicio</Link>{' · '}<span style={{ color: '#e5e5e5' }}>{empresa.nombre}</span>
          </nav>

          <div style={{ padding: '20px', background: enCartera ? 'linear-gradient(135deg, #14532d 0%, #1a1a1a 100%)' : 'linear-gradient(135deg, #1a1a1a 0%, #0a0a0a 100%)', border: `1px solid ${enCartera ? '#22c55e' : '#3a3a3a'}`, borderRadius: '8px', marginBottom: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '16px', flexWrap: 'wrap' }}>
              <div>
                <h1 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 4px', color: '#f5f5f5' }}>{empresa.nombre}</h1>
                <div style={{ fontSize: '14px', color: '#a0a0a0' }}>{empresa.ticker} · {empresa.mercado || 'Mercado no especificado'}{empresa.sector && ` · ${empresa.sector}`}</div>
              </div>
              <EstrellaFavorito ticker={empresa.ticker} nombre={empresa.nombre} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '16px', marginTop: '16px' }}>
              <div>
                <div style={{ fontSize: '10px', color: '#a0a0a0', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Precio actual</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#f5f5f5' }}>{formatoPrecio(analisis.precioActual)}</div>
              </div>
              <div>
                <div style={{ fontSize: '10px', color: '#a0a0a0', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>SMI actual</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: analisis.smiActual > 40 ? '#ef4444' : analisis.smiActual < -40 ? '#22c55e' : '#f5f5f5' }}>{analisis.smiActual?.toFixed(2)}</div>
              </div>
              <div>
                <div style={{ fontSize: '10px', color: '#a0a0a0', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Estado</div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: enCartera ? '#22c55e' : '#a0a0a0' }}>{enCartera ? `En cartera (${abiertas.length})` : 'Fuera'}</div>
              </div>
              {precioObjetivo && (
                <div>
                  <div style={{ fontSize: '10px', color: '#a0a0a0', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Precio objetivo</div>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: '#eab308' }}>{formatoPrecio(precioObjetivo)}</div>
                </div>
              )}
            </div>
          </div>

          <section style={{ marginBottom: '24px' }}>
            <div style={seccionTitle}>Precio y SMI (último año)</div>
            <GraficoConGemelos velas={velasGrafico} smis={smisGrafico} nombreEmpresa={empresa.nombre} />
          </section>

          {totalOps > 0 && (
            <section style={{ marginBottom: '24px' }}>
              <div style={seccionTitle}>Resumen de resultados en esta empresa</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase' }}>Operaciones</div><div style={{ fontSize: '20px', fontWeight: 800 }}>{totalOps}</div></div>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase' }}>Ganadoras</div><div style={{ fontSize: '20px', fontWeight: 800, color: '#22c55e' }}>{ganadoras}</div></div>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase' }}>Resultado neto</div><div style={{ fontSize: '20px', fontWeight: 800, color: totalResultado >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(totalResultado)}</div></div>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase' }}>Rentabilidad media</div><div style={{ fontSize: '20px', fontWeight: 800, color: rentabilidadMedia >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPct(rentabilidadMedia)}</div></div>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase' }}>Comisiones</div><div style={{ fontSize: '20px', fontWeight: 800 }}>{formatoPrecio(totalComisiones)}</div></div>
              </div>
            </section>
          )}

          {abiertas.length > 0 && (
            <section style={{ marginBottom: '24px' }}>
              <div style={seccionTitle}>Operaciones abiertas</div>
              <div style={{ ...cardStyle, padding: 0, overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={thStyle}>Entrada</th><th style={thStyle}>Precio</th><th style={thStyle}>Acciones</th><th style={thStyle}>Máximo</th><th style={thStyle}>Rent. máx.</th><th style={thStyle}>Precio objetivo</th></tr></thead>
                  <tbody>
                    {abiertas.map((op) => {
                      const acciones = Number(op.acciones);
                      const pe = Number(op.precio_entrada);
                      const comC = Number(op.comision_compra || 6);
                      const importeCompra = acciones * pe;
                      const denom = importeCompra + comC;
                      let P = (0.03 * denom + importeCompra + comC) / acciones;
                      for (let i = 0; i < 3; i++) { const comV = 6 + acciones * P * 0.0001; P = (0.03 * denom + importeCompra + comC + comV) / acciones; }
                      return (
                        <tr key={op.id}>
                          <td style={tdStyle}>{op.fecha_entrada}</td>
                          <td style={tdStyle}>{formatoPrecio(op.precio_entrada)}</td>
                          <td style={tdStyle}>{op.acciones}</td>
                          <td style={tdStyle}>{formatoPrecio(op.maximo_alcanzado)}</td>
                          <td style={{ ...tdStyle, color: Number(op.maximo_rentabilidad) >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPct(op.maximo_rentabilidad)}</td>
                          <td style={{ ...tdStyle, color: '#eab308' }}>{formatoPrecio(P)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {cerradas.length > 0 && (
            <section style={{ marginBottom: '24px' }}>
              <div style={seccionTitle}>Operaciones cerradas</div>
              <div style={{ ...cardStyle, padding: 0, overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={thStyle}>Compra</th><th style={thStyle}>Venta</th><th style={thStyle}>Resultado</th><th style={thStyle}>Rent. neta</th><th style={thStyle}>Máx. posterior</th></tr></thead>
                  <tbody>
                    {cerradas.map((op) => (
                      <tr key={op.id}>
                        <td style={tdStyle}>{op.fecha_entrada} · {formatoPrecio(op.precio_entrada)}</td>
                        <td style={tdStyle}>{op.fecha_venta} · {formatoPrecio(op.precio_venta)}</td>
                        <td style={{ ...tdStyle, color: Number(op.resultado_neto) >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(op.resultado_neto)}</td>
                        <td style={{ ...tdStyle, color: Number(op.rentabilidad_neta) >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPct(op.rentabilidad_neta)}</td>
                        <td style={tdStyle}>{op.maximo_posterior ? formatoPrecio(op.maximo_posterior) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {articulos && articulos.length > 0 && (
            <section style={{ marginBottom: '24px' }}>
              <div style={seccionTitle}>Publicaciones relacionadas</div>
              <div style={{ display: 'grid', gap: '6px' }}>
                {articulos.map((a) => (
                  <Link key={a.slug} href={`/articulos/${a.slug}`} style={{ ...cardStyle, textDecoration: 'none', color: '#f5f5f5', fontSize: '13px', padding: '10px 12px' }}>
                    <strong style={{ fontWeight: 600 }}>{a.titulo}</strong>
                    <div style={{ fontSize: '11px', color: '#707070', marginTop: '2px' }}>{a.tipo} · {a.publicado_at?.slice(0, 10)}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside>
          <div style={{ position: 'sticky', top: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>Resumen</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: '#a0a0a0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Precio actual</span><strong style={{ color: '#f5f5f5' }}>{formatoPrecio(analisis.precioActual)}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>SMI actual</span><strong style={{ color: analisis.smiActual > 40 ? '#ef4444' : analisis.smiActual < -40 ? '#22c55e' : '#f5f5f5' }}>{analisis.smiActual?.toFixed(2)}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Estado</span><strong style={{ color: enCartera ? '#22c55e' : '#a0a0a0' }}>{enCartera ? 'En cartera' : 'Fuera'}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Resultado histórico</span><strong style={{ color: totalResultado >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(totalResultado)}</strong></div>
              </div>
            </div>

            {precioObjetivo && abiertas.length > 0 && (
              <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #eab308', borderRadius: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#eab308', marginBottom: '8px' }}>Objetivo 3%</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#eab308' }}>{formatoPrecio(precioObjetivo)}</div>
                <div style={{ fontSize: '11px', color: '#a0a0a0', marginTop: '4px' }}>Venta automática cuando lo alcance</div>
              </div>
            )}

            {operaciones && operaciones.length > 0 && (
              <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>Historial</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {operaciones.slice(0, 5).map((op) => (
                    <div key={op.id} style={{ fontSize: '12px', color: '#a0a0a0', display: 'flex', justifyContent: 'space-between' }}>
                      <span>{op.fecha_entrada}</span>
                      <span style={{ color: op.estado === 'abierta' ? '#eab308' : (Number(op.resultado_neto) >= 0 ? '#22c55e' : '#ef4444'), fontWeight: 600 }}>{op.estado === 'abierta' ? 'Abierta' : formatoPct(op.rentabilidad_neta)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {otrosArticulos && otrosArticulos.length > 0 && (
              <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>Últimas actualizaciones</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {otrosArticulos.map((a) => (
                    <Link key={a.slug} href={`/articulos/${a.slug}`} style={{ color: '#f5f5f5', textDecoration: 'none', fontSize: '12px', lineHeight: 1.4 }}>
                      {a.titulo}
                      <div style={{ fontSize: '10px', color: '#707070', marginTop: '2px' }}>{a.ticker} · {fechaCorta(a.publicado_at)}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <Link href="/" style={{ color: '#a0a0a0', fontSize: '12px', textDecoration: 'none' }}>← Volver a la portada</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
```

Commit: Ficha lee velas_grafico, directo a main.

---

4. app/articulos/[slug]/page.js (completo) — lee velas_grafico

```js
// app/articulos/[slug]/page.js

import Link from 'next/link';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';
import GraficoConGemelos from '../../../components/GraficoConGemelos';

export const revalidate = 3600;
const BASE_URL = 'https://equaty.es';

function fechaMadrid(fecha) {
  if (!fecha) return '';
  return new Date(fecha).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric' });
}
function fechaCorta(f) { if (!f) return ''; return String(f).slice(0, 10); }
function formatoPrecio(n) { if (n === null || n === undefined) return '—'; return Number(n).toFixed(2) + ' €'; }
function formatoPct(n) { if (n === null || n === undefined) return '—'; const s = n >= 0 ? '+' : ''; return `${s}${Number(n).toFixed(2)}%`; }

function renderContenido(texto) {
  if (!texto) return null;
  const lineas = texto.split('\n');
  const bloques = [];
  let lista = null;
  const renderInline = (str) => {
    const partes = str.split(/(\*\*[^*]+\*\*)/g);
    return partes.map((p, i) => {
      if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
      return <span key={i}>{p}</span>;
    });
  };
  const cerrarLista = () => {
    if (lista) {
      bloques.push(<ul key={'ul-' + bloques.length} style={{ margin: '8px 0 16px', paddingLeft: '20px', color: '#ccc', fontSize: '14px', lineHeight: 1.7 }}>{lista}</ul>);
      lista = null;
    }
  };
  lineas.forEach((linea, idx) => {
    const l = linea.trim();
    if (l.startsWith('## ')) { cerrarLista(); bloques.push(<h2 key={'h2-' + idx} style={{ fontSize: '18px', fontWeight: 700, margin: '24px 0 10px', color: '#f5f5f5' }}>{l.slice(3)}</h2>); }
    else if (l.startsWith('### ')) { cerrarLista(); bloques.push(<h3 key={'h3-' + idx} style={{ fontSize: '15px', fontWeight: 700, margin: '18px 0 8px', color: '#f5f5f5' }}>{l.slice(4)}</h3>); }
    else if (l.startsWith('- ')) { if (!lista) lista = []; lista.push(<li key={'li-' + idx} style={{ marginBottom: '4px' }}>{renderInline(l.slice(2))}</li>); }
    else if (l.startsWith('> ')) { cerrarLista(); bloques.push(<blockquote key={'bq-' + idx} style={{ margin: '16px 0', padding: '10px 14px', borderLeft: '3px solid #444', color: '#888', fontSize: '13px', fontStyle: 'italic' }}>{renderInline(l.slice(2))}</blockquote>); }
    else if (l === '') { cerrarLista(); }
    else { cerrarLista(); bloques.push(<p key={'p-' + idx} style={{ margin: '0 0 14px', color: '#ccc', fontSize: '14px', lineHeight: 1.7 }}>{renderInline(l)}</p>); }
  });
  cerrarLista();
  return bloques;
}

async function generateMetadata({ params }) {
  const { data: art } = await supabaseAdmin.from('articulos').select('titulo, resumen, ticker, publicado_at').eq('slug', params.slug).maybeSingle();
  if (!art) return { title: 'Artículo no encontrado' };
  const canonical = `${BASE_URL}/articulos/${params.slug}`;
  const desc = art.resumen || art.titulo;
  return {
    title: `${art.titulo} | Equaty`,
    description: desc,
    alternates: { canonical },
    openGraph: { title: art.titulo, description: desc, url: canonical, siteName: 'Equaty', type: 'article', locale: 'es_ES', publishedTime: art.publicado_at }
  };
}

export default async function PaginaArticulo({ params }) {
  const { data: art } = await supabaseAdmin.from('articulos').select('*').eq('slug', params.slug).maybeSingle();
  if (!art) {
    return (
      <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center', padding: '80px 16px' }}>
        <h1>Artículo no encontrado</h1>
        <p style={{ color: '#888' }}>El artículo que buscas no existe.</p>
        <Link href="/" style={{ color: '#2563eb' }}>← Volver a la portada</Link>
      </div>
    );
  }

  const { data: empresa } = await supabaseAdmin.from('empresas').select('*').eq('ticker', art.ticker).maybeSingle();
  const { data: pagina } = await supabaseAdmin.from('paginas').select('datos, velas_grafico, actualizado_at').eq('ticker', art.ticker).maybeSingle();
  const { data: operaciones } = await supabaseAdmin.from('operaciones').select('*').eq('ticker', art.ticker).order('fecha_entrada', { ascending: false });
  const { data: otrosArticulos } = await supabaseAdmin.from('articulos').select('slug, titulo, ticker, tipo, publicado_at').eq('ticker', art.ticker).neq('slug', art.slug).order('publicado_at', { ascending: false }).limit(5);
  const { data: ultimosGlobales } = await supabaseAdmin.from('articulos').select('slug, titulo, ticker, tipo, publicado_at').neq('slug', art.slug).order('publicado_at', { ascending: false }).limit(8);

  const analisis = pagina?.datos || {};
  const grafico = pagina?.velas_grafico || {};
  const velasGrafico = grafico.velas || analisis.velasUltimas60 || [];
  const smisGrafico = grafico.smis || analisis.smisUltimos60 || [];
  const abiertas = (operaciones || []).filter((o) => o.estado === 'abierta');
  const cerradas = (operaciones || []).filter((o) => o.estado === 'cerrada');
  const totalResultado = cerradas.reduce((a, o) => a + Number(o.resultado_neto || 0), 0);

  const canonical = `${BASE_URL}/articulos/${params.slug}`;
  const schema = {
    '@context': 'https://schema.org', '@type': 'Article',
    headline: art.titulo, description: art.resumen || art.titulo,
    datePublished: art.publicado_at, dateModified: art.actualizado_at || art.publicado_at,
    author: { '@type': 'Organization', name: 'Equaty' },
    publisher: { '@type': 'Organization', name: 'Equaty' },
    mainEntityOfPage: canonical
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <link rel="canonical" href={canonical} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      <div className="equaty-grid-2col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: '24px' }}>
        <div>
          <nav style={{ color: '#888', fontSize: '12px', marginBottom: '16px' }}>
            <Link href="/" style={{ color: '#888' }}>Inicio</Link>{' · '}
            <Link href={`/analisis/${art.ticker.toLowerCase()}`} style={{ color: '#888' }}>{art.ticker}</Link>{' · '}
            <span style={{ color: '#e5e5e5' }}>Artículo</span>
          </nav>

          <div style={{ fontSize: '11px', color: '#666', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '6px' }}>
            {art.tipo === 'entrada' ? 'Registro de entrada' : art.tipo === 'cierre' ? 'Registro de cierre' : art.tipo}{' · '}{fechaMadrid(art.publicado_at)}
          </div>

          <h1 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 16px', color: '#f5f5f5', lineHeight: 1.25 }}>{art.titulo}</h1>

          {art.resumen && <p style={{ fontSize: '15px', color: '#aaa', margin: '0 0 24px', lineHeight: 1.6 }}>{art.resumen}</p>}

          {velasGrafico.length > 0 && empresa && (
            <div style={{ marginBottom: '24px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>
                Gráfico de {empresa.nombre}
              </div>
              <GraficoConGemelos velas={velasGrafico} smis={smisGrafico} nombreEmpresa={empresa.nombre} />
            </div>
          )}

          <article>{renderContenido(art.contenido)}</article>

          <hr style={{ border: 'none', borderTop: '1px solid #222', margin: '32px 0 16px' }} />
          <div style={{ fontSize: '12px', color: '#666', lineHeight: 1.6 }}>
            <p style={{ margin: '0 0 8px' }}>
              Este artículo documenta una operación registrada automáticamente por la estrategia EL 3% sobre datos diarios cerrados. No constituye una recomendación de inversión.
            </p>
            <p style={{ margin: 0 }}>
              <Link href={`/analisis/${art.ticker.toLowerCase()}`} style={{ color: '#60a5fa' }}>Ver ficha de {art.ticker}</Link>{' · '}
              <Link href="/metodologia" style={{ color: '#60a5fa' }}>Metodología</Link>
            </p>
          </div>

          {operaciones && operaciones.length > 0 && (
            <section style={{ marginTop: '32px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>
                Historial de operaciones en {empresa?.nombre || art.ticker}
              </div>
              <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px', overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', background: '#1a1a1a' }}>Compra</th>
                      <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', background: '#1a1a1a' }}>Venta</th>
                      <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', background: '#1a1a1a' }}>Resultado</th>
                      <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', background: '#1a1a1a' }}>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {operaciones.map((op) => (
                      <tr key={op.id}>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#f5f5f5' }}>{op.fecha_entrada} · {formatoPrecio(op.precio_entrada)}</td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#f5f5f5' }}>{op.fecha_venta ? `${op.fecha_venta} · ${formatoPrecio(op.precio_venta)}` : '—'}</td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: op.resultado_neto >= 0 ? '#22c55e' : '#ef4444' }}>{op.resultado_neto ? formatoPrecio(op.resultado_neto) : '—'}</td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#f5f5f5' }}>{op.estado === 'abierta' ? 'Abierta' : 'Cerrada'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalResultado !== 0 && (
                <p style={{ fontSize: '12px', color: '#a0a0a0', marginTop: '8px' }}>
                  Resultado acumulado en esta empresa: <strong style={{ color: totalResultado >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(totalResultado)}</strong>
                </p>
              )}
            </section>
          )}
        </div>

        <aside>
          <div style={{ position: 'sticky', top: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {empresa && (
              <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>Esta empresa</div>
                <Link href={`/analisis/${art.ticker.toLowerCase()}`} style={{ color: '#60a5fa', fontWeight: 700, fontSize: '14px', textDecoration: 'none' }}>{empresa.nombre} ({empresa.ticker})</Link>
                <div style={{ marginTop: '10px', fontSize: '12px', color: '#a0a0a0' }}>
                  <div>Estado: <strong style={{ color: abiertas.length > 0 ? '#22c55e' : '#f5f5f5' }}>{abiertas.length > 0 ? `En cartera (${abiertas.length})` : 'Fuera'}</strong></div>
                  <div>SMI actual: <strong style={{ color: '#f5f5f5' }}>{analisis.smiActual?.toFixed(2) || '—'}</strong></div>
                  <div>Resultado acumulado: <strong style={{ color: totalResultado >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(totalResultado)}</strong></div>
                </div>
                <Link href={`/analisis/${art.ticker.toLowerCase()}`} style={{ display: 'block', marginTop: '12px', padding: '8px 12px', background: '#2563eb', color: '#fff', borderRadius: '4px', textAlign: 'center', fontSize: '12px', fontWeight: 600, textDecoration: 'none' }}>Ver ficha completa →</Link>
              </div>
            )}

            {otrosArticulos && otrosArticulos.length > 0 && (
              <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>Más sobre {art.ticker}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {otrosArticulos.map((a) => (
                    <Link key={a.slug} href={`/articulos/${a.slug}`} style={{ color: '#f5f5f5', textDecoration: 'none', fontSize: '13px', lineHeight: 1.4 }}>
                      {a.titulo}
                      <div style={{ fontSize: '10px', color: '#707070', marginTop: '2px' }}>{a.tipo} · {fechaMadrid(a.publicado_at)}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {ultimosGlobales && ultimosGlobales.length > 0 && (
              <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>Últimas actualizaciones</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {ultimosGlobales.map((a) => (
                    <Link key={a.slug} href={`/articulos/${a.slug}`} style={{ color: '#f5f5f5', textDecoration: 'none', fontSize: '12px', lineHeight: 1.4 }}>
                      {a.titulo}
                      <div style={{ fontSize: '10px', color: '#707070', marginTop: '2px' }}>{a.ticker} · {fechaCorta(a.publicado_at)}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <Link href="/" style={{ color: '#a0a0a0', fontSize: '12px', textDecoration: 'none' }}>← Volver a la portada</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
