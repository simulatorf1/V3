// app/analisis/[slug]/page.js

import Link from 'next/link';
import GraficoConGemelos from '../../../components/GraficoConGemelos';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

export const revalidate = 3600;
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

  // Precio objetivo (3% neto) para la operación abierta si existe
  let precioObjetivo = null;
  if (abiertas.length > 0) {
    const op = abiertas[0];
    const acciones = Number(op.acciones);
    const pe = Number(op.precio_entrada);
    const comC = Number(op.comision_compra || 6);
    const importeCompra = acciones * pe;
    const denom = importeCompra + comC;
    let P = (0.03 * denom + importeCompra + comC) / acciones;
    for (let i = 0; i < 3; i++) {
      const comV = 6 + acciones * P * 0.0001;
      P = (0.03 * denom + importeCompra + comC + comV) / acciones;
    }
    precioObjetivo = P;
  }

  const canonical = `${BASE_URL}/analisis/${slug}`;
  const schema = {
    '@context': 'https://schema.org', '@type': 'FinancialProduct',
    name: empresa.nombre, identifier: empresa.ticker, url: canonical
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <link rel="canonical" href={canonical} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: '24px' }}>
        {/* COLUMNA PRINCIPAL */}
        <div>
          <nav style={{ color: '#888', fontSize: '12px', marginBottom: '16px' }}>
            <Link href="/" style={{ color: '#888' }}>Inicio</Link>{' · '}
            <span style={{ color: '#e5e5e5' }}>{empresa.nombre}</span>
          </nav>

          <h1 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 4px', color: '#f5f5f5' }}>
            {empresa.nombre} <span style={{ color: '#a0a0a0', fontWeight: 400 }}>({empresa.ticker})</span>
          </h1>
          <p style={{ color: '#a0a0a0', fontSize: '12px', margin: '0 0 16px' }}>
            {empresa.mercado || 'Mercado no especificado'}{empresa.sector && ` · ${empresa.sector}`}{' · '}Actualizado: {fechaMadrid(pagina.actualizado_at)}
          </p>

          {/* Estado actual */}
          <div style={{ padding: '14px 16px', background: enCartera ? '#14532d' : '#1a1a1a', border: `1px solid ${enCartera ? '#22c55e' : '#3a3a3a'}`, borderRadius: '6px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.6px', color: enCartera ? '#bbf7d0' : '#a0a0a0', marginBottom: '4px' }}>Estado actual</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: enCartera ? '#22c55e' : '#f5f5f5' }}>
                {enCartera ? `Dentro de la cartera (${abiertas.length})` : 'Fuera de la cartera'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: '#a0a0a0' }}>
              <span>SMI actual: <strong style={{ color: '#f5f5f5' }}>{analisis.smiActual?.toFixed(2)}</strong></span>
              {precioObjetivo && <span>Precio objetivo: <strong style={{ color: '#eab308' }}>{formatoPrecio(precioObjetivo)}</strong></span>}
            </div>
          </div>

          {/* Gráfico */}
          <section style={{ marginBottom: '24px' }}>
            <div style={seccionTitle}>Precio y SMI (último año)</div>
            <GraficoConGemelos
              velas={analisis.velasUltimas60 || []}
              smis={analisis.smisUltimos60 || []}
              nombreEmpresa={empresa.nombre}
            />
          </section>

          {/* Resumen de resultados */}
          {totalOps > 0 && (
            <section style={{ marginBottom: '24px' }}>
              <div style={seccionTitle}>Resumen de resultados en esta empresa</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Operaciones</div><div style={{ fontSize: '20px', fontWeight: 800, color: '#f5f5f5' }}>{totalOps}</div></div>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Ganadoras</div><div style={{ fontSize: '20px', fontWeight: 800, color: '#22c55e' }}>{ganadoras}</div></div>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Resultado neto</div><div style={{ fontSize: '20px', fontWeight: 800, color: totalResultado >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(totalResultado)}</div></div>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Rentabilidad media</div><div style={{ fontSize: '20px', fontWeight: 800, color: rentabilidadMedia >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPct(rentabilidadMedia)}</div></div>
                <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Comisiones totales</div><div style={{ fontSize: '20px', fontWeight: 800, color: '#f5f5f5' }}>{formatoPrecio(totalComisiones)}</div></div>
              </div>
            </section>
          )}

          {/* Operaciones abiertas */}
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
                      for (let i = 0; i < 3; i++) {
                        const comV = 6 + acciones * P * 0.0001;
                        P = (0.03 * denom + importeCompra + comC + comV) / acciones;
                      }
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

          {/* Operaciones cerradas */}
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
              <p style={{ fontSize: '11px', color: '#707070', marginTop: '8px', lineHeight: 1.5 }}>
                <strong style={{ color: '#a0a0a0' }}>Máx. posterior:</strong> el precio más alto que alcanzó la acción después de vender al 3%. Es un dato retrospectivo, no un precio que se pudiera anticipar.
              </p>
            </section>
          )}

          {/* Publicaciones */}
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

        {/* BARRA LATERAL */}
        <aside>
          <div style={{ position: 'sticky', top: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Resumen rápido */}
            <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>Resumen</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: '#a0a0a0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Precio actual</span>
                  <strong style={{ color: '#f5f5f5' }}>{formatoPrecio(analisis.precioActual)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>SMI actual</span>
                  <strong style={{ color: analisis.smiActual > 40 ? '#ef4444' : analisis.smiActual < -40 ? '#22c55e' : '#f5f5f5' }}>{analisis.smiActual?.toFixed(2)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Estado</span>
                  <strong style={{ color: enCartera ? '#22c55e' : '#a0a0a0' }}>{enCartera ? 'En cartera' : 'Fuera'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Resultado histórico</span>
                  <strong style={{ color: totalResultado >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(totalResultado)}</strong>
                </div>
              </div>
            </div>

            {/* Precio objetivo si está en cartera */}
            {precioObjetivo && abiertas.length > 0 && (
              <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #eab308', borderRadius: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#eab308', marginBottom: '8px' }}>Objetivo 3%</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#eab308' }}>{formatoPrecio(precioObjetivo)}</div>
                <div style={{ fontSize: '11px', color: '#a0a0a0', marginTop: '4px' }}>
                  Ventas automáticamente cuando el precio lo alcance
                </div>
              </div>
            )}

            {/* Últimas operaciones de la empresa */}
            {operaciones && operaciones.length > 0 && (
              <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>Historial de operaciones</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {operaciones.slice(0, 5).map((op) => (
                    <div key={op.id} style={{ fontSize: '12px', color: '#a0a0a0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>{op.fecha_entrada}</span>
                      <span style={{ color: op.estado === 'abierta' ? '#eab308' : (Number(op.resultado_neto) >= 0 ? '#22c55e' : '#ef4444'), fontWeight: 600 }}>
                        {op.estado === 'abierta' ? 'Abierta' : formatoPct(op.rentabilidad_neta)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Últimas publicaciones globales */}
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
