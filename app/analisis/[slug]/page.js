// app/analisis/[slug]/page.js

import Link from 'next/link';
import { obtenerOCrearEmpresa, obtenerAnalisis } from '../../../lib/autogenerar';
import Grafico from '../../../components/Grafico';
import WatchlistBoton from '../../../components/WatchlistBoton';
import WatchlistZona from '../../../components/WatchlistZona';
import RegistrarVisita from '../../../components/RegistrarVisita';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

export const revalidate = 3600;
export const maxDuration = 60;

const BASE_URL = 'https://equaty.es';

function fechaMadrid(fecha = new Date()) {
  return new Date(fecha).toLocaleString('es-ES', {
    timeZone: 'Europe/Madrid',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatoPrecio(n) {
  if (n === null || n === undefined) return '—';
  return Number(n).toFixed(2) + ' €';
}

function formatoPct(n) {
  if (n === null || n === undefined) return '—';
  const signo = n >= 0 ? '+' : '';
  return `${signo}${Number(n).toFixed(2)}%`;
}

function extraerTicker(slug) {
  if (slug.includes('__')) return slug.split('__')[0].toUpperCase();
  return slug.split('-')[0].toUpperCase();
}

async function generateMetadata({ params }) {
  const slug = params.slug;
  const ticker = extraerTicker(slug);

  try {
    const empresa = await obtenerOCrearEmpresa(ticker);
    if (!empresa) {
      return { title: `${ticker} — Ficha` };
    }
    const titulo = `${empresa.nombre} (${empresa.ticker}) — Precio, SMI y operaciones`;
    const descripcion = `Ficha de ${empresa.nombre} (${empresa.ticker}) en Equaty: evolución del precio, indicador SMI, señales de la estrategia EL 3% y operaciones registradas.`;
    const canonical = `${BASE_URL}/analisis/${slug}`;

    return {
      title: titulo,
      description: descripcion,
      alternates: { canonical },
      openGraph: {
        title: `${titulo} | Equaty`,
        description: descripcion,
        url: canonical,
        siteName: 'Equaty',
        type: 'article',
        locale: 'es_ES'
      },
      twitter: {
        card: 'summary_large_image',
        title: `${titulo} | Equaty`,
        description: descripcion
      }
    };
  } catch (e) {
    return { title: `${ticker} — Ficha` };
  }
}

const cardStyle = { padding: '16px', background: '#111', border: '1px solid #222', borderRadius: '6px' };
const thStyle = { textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #333', color: '#999', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase' };
const tdStyle = { padding: '6px 8px', borderBottom: '1px solid #1a1a1a', fontSize: '12px' };
const seccionTitle = { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#666', marginBottom: '8px' };

export default async function PaginaEmpresa({ params }) {
  const slug = params.slug;
  const ticker = extraerTicker(slug);

  let empresa = null;
  try {
    empresa = await obtenerOCrearEmpresa(ticker);
  } catch (e) {
    console.error('Error empresa:', e.message);
  }

  if (!empresa) {
    return (
      <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center', paddingTop: '80px' }}>
        <meta httpEquiv="refresh" content="3" />
        <h1>{ticker}</h1>
        <p style={{ color: '#888', marginTop: '20px' }}>Cargando empresa por primera vez…</p>
      </div>
    );
  }

  let analisis = null;
  try {
    const r = await obtenerAnalisis(ticker, empresa);
    analisis = r.analisis;
  } catch (e) {
    console.error('Error análisis:', e.message);
  }

  if (!analisis) {
    return (
      <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center', paddingTop: '80px' }}>
        <meta httpEquiv="refresh" content="3" />
        <h1>{empresa.nombre} ({empresa.ticker})</h1>
        <p style={{ color: '#888', marginTop: '20px' }}>Cargando análisis por primera vez…</p>
      </div>
    );
  }

  // Operaciones de esta empresa
  const { data: operaciones } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('ticker', empresa.ticker)
    .order('fecha_entrada', { ascending: false });

  const abiertas = (operaciones || []).filter((o) => o.estado === 'abierta');
  const cerradas = (operaciones || []).filter((o) => o.estado === 'cerrada');

  // Artículos relacionados
  const { data: articulos } = await supabaseAdmin
    .from('articulos')
    .select('slug, titulo, tipo, publicado_at')
    .eq('ticker', empresa.ticker)
    .order('publicado_at', { ascending: false })
    .limit(10);

  const senal = analisis.senalEL3;
  const estado = analisis.estadoEL3;

  const canonical = `${BASE_URL}/analisis/${slug}`;

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 16px 40px' }}>
      <RegistrarVisita ticker={empresa.ticker} ruta={`/analisis/${slug}`} />
      <link rel="canonical" href={canonical} />

      <nav style={{ color: '#888', fontSize: '12px', margin: '16px 0' }}>
        <Link href="/" style={{ color: '#888' }}>Inicio</Link>
        {' · '}
        <span style={{ color: '#e5e5e5' }}>{empresa.nombre}</span>
      </nav>

      <h1 style={{ fontSize: '22px', margin: '0 0 4px' }}>
        {empresa.nombre} <span style={{ color: '#888', fontWeight: 400 }}>({empresa.ticker})</span>
      </h1>

      <div style={{ marginTop: '8px', marginBottom: '8px' }}>
        <WatchlistZona>
          <WatchlistBoton ticker={empresa.ticker} nombre={empresa.nombre} />
        </WatchlistZona>
      </div>

      <p style={{ color: '#888', fontSize: '12px', margin: '0 0 16px' }}>
        {empresa.mercado || 'Mercado no especificado'}
        {empresa.sector && ` · ${empresa.sector}`}
        {' · '}Actualizado: {fechaMadrid()}
      </p>

      {/* Estado de la señal EL 3% */}
      <section style={{ marginBottom: '24px' }}>
        <div style={seccionTitle}>Estado de la señal EL 3%</div>
        {senal ? (
          <div style={{ ...cardStyle, borderColor: '#22c55e' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <strong style={{ color: '#22c55e', fontSize: '14px' }}>SEÑAL DE COMPRA · {senal.fechaSenal}</strong>
              <span style={{ fontSize: '11px', color: '#888' }}>
                SMI {senal.smiAnterior.toFixed(2)} → {senal.smiActual.toFixed(2)}
              </span>
            </div>
            <p style={{ fontSize: '12px', color: '#aaa', margin: '8px 0 0' }}>
              Precio de referencia (cierre): {formatoPrecio(senal.precioEntrada)}
            </p>
          </div>
        ) : estado && estado.estado === 'vigilancia' ? (
          <div style={{ ...cardStyle, borderColor: '#eab308' }}>
            <strong style={{ color: '#eab308', fontSize: '13px' }}>En vigilancia</strong>
            <p style={{ fontSize: '12px', color: '#aaa', margin: '6px 0 0' }}>
              SMI actual: <strong>{estado.smiActual?.toFixed(2)}</strong>
              {estado.smiAnterior !== null && ` · anterior: ${estado.smiAnterior.toFixed(2)}`}
              {estado.distanciaUmbral !== null && ` · distancia a -40: ${estado.distanciaUmbral.toFixed(2)}`}
            </p>
          </div>
        ) : (
          <div style={cardStyle}>
            <p style={{ fontSize: '12px', color: '#666', margin: 0 }}>
              Sin señal activa. SMI actual: <strong>{analisis.smiActual?.toFixed(2)}</strong>
            </p>
          </div>
        )}
      </section>

      {/* Gráfico */}
      <section style={{ marginBottom: '24px' }}>
        <div style={seccionTitle}>Precio y SMI</div>
        <div style={cardStyle}>
          <Grafico
            velas={analisis.velasUltimas60}
            smis={analisis.smisUltimos60}
            smiActual={analisis.smiActual}
            nombreEmpresa={empresa.nombre}
          />
        </div>
      </section>

      {/* Operaciones abiertas */}
      {abiertas.length > 0 && (
        <section style={{ marginBottom: '24px' }}>
          <div style={seccionTitle}>Operaciones abiertas en esta empresa</div>
          <div style={{ ...cardStyle, padding: 0, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Entrada</th>
                  <th style={thStyle}>Precio</th>
                  <th style={thStyle}>Acciones</th>
                  <th style={thStyle}>Máximo</th>
                  <th style={thStyle}>Rent. máx.</th>
                  <th style={thStyle}>SMI señal</th>
                </tr>
              </thead>
              <tbody>
                {abiertas.map((op) => (
                  <tr key={op.id}>
                    <td style={tdStyle}>{op.fecha_entrada}</td>
                    <td style={tdStyle}>{formatoPrecio(op.precio_entrada)}</td>
                    <td style={tdStyle}>{op.acciones}</td>
                    <td style={tdStyle}>{formatoPrecio(op.maximo_alcanzado)}</td>
                    <td style={{ ...tdStyle, color: Number(op.maximo_rentabilidad) >= 0 ? '#22c55e' : '#ef4444' }}>
                      {formatoPct(op.maximo_rentabilidad)}
                    </td>
                    <td style={tdStyle}>{op.smi_anterior?.toFixed(1)} → {op.smi_actual?.toFixed(1)}</td>
                  </tr>
                ))}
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
              <thead>
                <tr>
                  <th style={thStyle}>Compra</th>
                  <th style={thStyle}>Venta</th>
                  <th style={thStyle}>Resultado</th>
                  <th style={thStyle}>Rent. neta</th>
                  <th style={thStyle}>Máx.</th>
                </tr>
              </thead>
              <tbody>
                {cerradas.map((op) => (
                  <tr key={op.id}>
                    <td style={tdStyle}>{op.fecha_entrada} · {formatoPrecio(op.precio_entrada)}</td>
                    <td style={tdStyle}>{op.fecha_venta} · {formatoPrecio(op.precio_venta)}</td>
                    <td style={{ ...tdStyle, color: Number(op.resultado_neto) >= 0 ? '#22c55e' : '#ef4444' }}>
                      {formatoPrecio(op.resultado_neto)}
                    </td>
                    <td style={{ ...tdStyle, color: Number(op.rentabilidad_neta) >= 0 ? '#22c55e' : '#ef4444' }}>
                      {formatoPct(op.rentabilidad_neta)}
                    </td>
                    <td style={tdStyle}>{formatoPct(op.maximo_rentabilidad)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Artículos */}
      {articulos && articulos.length > 0 && (
        <section style={{ marginBottom: '24px' }}>
          <div style={seccionTitle}>Publicaciones relacionadas</div>
          <div style={{ display: 'grid', gap: '6px' }}>
            {articulos.map((a) => (
              <Link
                key={a.slug}
                href={`/articulos/${a.slug}`}
                style={{ ...cardStyle, textDecoration: 'none', color: '#e5e5e5', fontSize: '13px', padding: '10px 12px' }}
              >
                <strong style={{ fontWeight: 600 }}>{a.titulo}</strong>
                <div style={{ fontSize: '11px', color: '#666', marginTop: '2px' }}>
                  {a.tipo} · {a.publicado_at?.slice(0, 10)}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section style={{ marginBottom: '24px' }}>
        <div style={cardStyle}>
          <p style={{ fontSize: '11px', color: '#666', margin: 0, lineHeight: 1.6 }}>
            El 3% es una cartera modelo: las operaciones mostradas son registros automáticos basados en la regla del SMI, no recomendaciones de inversión ni órdenes reales de compra o venta. La evolución pasada no garantiza resultados futuros.{' '}
            <Link href="/metodologia" style={{ color: '#888' }}>Metodología</Link>.
          </p>
        </div>
      </section>

    </div>
  );
}
