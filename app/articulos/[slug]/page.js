// app/articulos/[slug]/page.js

import Link from 'next/link';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';
import GraficoConGemelos from '../../../components/GraficoConGemelos';

export const revalidate = 600;
const BASE_URL = 'https://equaty.es';

function fechaMadrid(fecha) {
  if (!fecha) return '';
  return new Date(fecha).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric' });
}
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
  const { data: pagina } = await supabaseAdmin.from('paginas').select('datos, actualizado_at').eq('ticker', art.ticker).maybeSingle();
  const { data: operaciones } = await supabaseAdmin.from('operaciones').select('*').eq('ticker', art.ticker).order('fecha_entrada', { ascending: false });
  const { data: otrosArticulos } = await supabaseAdmin.from('articulos').select('slug, titulo, ticker, tipo, publicado_at').eq('ticker', art.ticker).neq('slug', art.slug).order('publicado_at', { ascending: false }).limit(5);
  const { data: ultimosGlobales } = await supabaseAdmin.from('articulos').select('slug, titulo, ticker, tipo, publicado_at').neq('slug', art.slug).order('publicado_at', { ascending: false }).limit(8);

  const analisis = pagina?.datos || {};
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

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: '24px' }}>
        {/* Columna principal */}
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

          {/* Gráfico de la empresa */}
          {analisis.velasUltimas60 && analisis.velasUltimas60.length > 0 && empresa && (
            <div style={{ marginBottom: '24px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>
                Gráfico de {empresa.nombre}
              </div>
              <GraficoConGemelos
                velas={analisis.velasUltimas60 || []}
                smis={analisis.smisUltimos60 || []}
                nombreEmpresa={empresa.nombre}
              />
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

          {/* Operaciones anteriores de la empresa */}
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

        {/* Barra lateral */}
        <aside>
          <div style={{ position: 'sticky', top: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Resultado de la empresa */}
            {empresa && (
              <div style={{ padding: '14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' }}>Esta empresa</div>
                <Link href={`/analisis/${art.ticker.toLowerCase()}`} style={{ color: '#60a5fa', fontWeight: 700, fontSize: '14px', textDecoration: 'none' }}>
                  {empresa.nombre} ({empresa.ticker})
                </Link>
                <div style={{ marginTop: '10px', fontSize: '12px', color: '#a0a0a0' }}>
                  <div>Estado: <strong style={{ color: abiertas.length > 0 ? '#22c55e' : '#f5f5f5' }}>{abiertas.length > 0 ? `En cartera (${abiertas.length})` : 'Fuera'}</strong></div>
                  <div>SMI actual: <strong style={{ color: '#f5f5f5' }}>{analisis.smiActual?.toFixed(2) || '—'}</strong></div>
                  <div>Resultado acumulado: <strong style={{ color: totalResultado >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(totalResultado)}</strong></div>
                </div>
                <Link href={`/analisis/${art.ticker.toLowerCase()}`} style={{ display: 'block', marginTop: '12px', padding: '8px 12px', background: '#2563eb', color: '#fff', borderRadius: '4px', textAlign: 'center', fontSize: '12px', fontWeight: 600, textDecoration: 'none' }}>
                  Ver ficha completa →
                </Link>
              </div>
            )}

            {/* Otros artículos de la empresa */}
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

            {/* Últimas publicaciones globales */}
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

function fechaCorta(f) { if (!f) return ''; return String(f).slice(0, 10); }
