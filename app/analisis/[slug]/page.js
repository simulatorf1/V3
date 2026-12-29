// app/analisis/[slug]/page.js

import Link from 'next/link';
import Grafico from '../../../components/Grafico';
import WatchlistBoton from '../../../components/WatchlistBoton';
import WatchlistZona from '../../../components/WatchlistZona';
import RegistrarVisita from '../../../components/RegistrarVisita';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

export const revalidate = 3600;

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

  const { data: empresa } = await supabaseAdmin
    .from('empresas')
    .select('ticker, nombre')
    .eq('ticker', ticker)
    .maybeSingle();

  if (!empresa) return { title: `${ticker} — Ficha` };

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
    }
  };
}

const cardStyle = { padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' };
const thStyle = { textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', background: '#1a1a1a' };
const tdStyle = { padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#f5f5f5' };
const seccionTitle = { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' };

export default async function PaginaEmpresa({ params }) {
  const slug = params.slug;
  const ticker = extraerTicker(slug);

  const { data: empresa } = await supabaseAdmin
    .from('empresas')
    .select('*')
    .eq('ticker', ticker)
    .maybeSingle();

  if (!empresa) {
    return (
      <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center', padding: '80px 16px' }}>
        <h1>{ticker}</h1>
        <p style={{ color: '#a0a0a0', marginTop: '20px' }}>
          Esta empresa no está registrada todavía. Búscala en la portada para añadirla.
        </p>
        <p style={{ marginTop: '20px' }}>
          <Link href="/" style={{ color: '#2563eb' }}>← Volver a la portada</Link>
        </p>
      </div>
    );
  }

  const { data: pagina } = await supabaseAdmin
    .from('paginas')
    .select('*')
    .eq('ticker', ticker)
    .maybeSingle();

  if (!pagina) {
    return (
      <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center', padding: '80px 16px' }}>
        <h1>{empresa.nombre} ({empresa.ticker})</h1>
        <p style={{ color: '#a0a0a0', marginTop: '20px' }}>
          Esta empresa está registrada, pero todavía no tiene datos. Se procesará en el próximo ciclo diario.
        </p>
        <p style={{ marginTop: '20px' }}>
          <Link href="/" style={{ color: '#2563eb' }}>← Volver a la portada</Link>
        </p>
      </div>
    );
  }

  const analisis = pagina.datos || {};

  const { data: operaciones } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('ticker', empresa.ticker)
    .order('fecha_entrada', { ascending: false });

  const abiertas = (operaciones || []).filter((o) => o.estado === 'abierta');
  const cerradas = (operaciones || []).filter((o) => o.estado === 'cerrada');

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

      <nav style={{ color: '#a0a0a0', fontSize: '12px', margin: '16px 0' }}>
        <Link href="/" style={{ color: '#a0a0a0' }}>Inicio</Link>
        {' · '}
        <span style={{ color: '#f5f5f5' }}>{empresa.nombre}</span>
      </nav>

      <h1 style={{ fontSize: '22px', margin: '0 0 4px', color: '#f5f5f5' }}>
        {empresa.nombre} <span style={{ color: '#a0a0a0', fontWeight: 400 }}>({empresa.ticker})</span>
      </h1>

      <div style={{ marginTop: '8px', marginBottom: '8px' }}>
        <WatchlistZona>
          <WatchlistBoton ticker={empresa.ticker} nombre={empresa.nombre} />
        </WatchlistZona>
      </div>

      <p style={{ color: '#a0a0a0', fontSize: '12px', margin: '0 0 16px' }}>
        {empresa.mercado || 'Mercado no especificado'}
        {empresa.sector && ` · ${empresa.sector}`}
        {' · '}Actualizado: {fechaMadrid(pagina.actualizado_at)}
      </p>

      <section style={{ marginBottom: '24px' }}>
        <div style={seccionTitle}>Estado de la señal EL 3%</div>
        {senal ? (
          <div style={{ ...cardStyle, borderColor: '#22c55e' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <strong style={{ color: '#22c55e', fontSize: '14px' }}>SEÑAL DE COMPRA · {senal.fechaSenal}</strong>
              <span style={{ fontSize: '11px', color: '#a0a0a0' }}>
                SMI {senal.smiAnterior.toFixed(2)} → {senal.smiActual.toFixed(2)}
              </span>
            </div>
            <p style={{ fontSize: '12px', color: '#a0a0a0', margin: '8px 0 0' }}>
              Precio de referencia (cierre): {formatoPrecio(senal.precioEntrada)}
            </p>
          </div>
        ) : estado && estado.estado === 'vigilancia' ? (
          <div style={{ ...cardStyle, borderColor: '#eab308' }}>
            <strong style={{ color: '#eab308', fontSize: '13px' }}>En vigilancia</strong>
            <p style={{ fontSize: '12px', color: '#a0a0a0', margin: '6px 0 0' }}>
              SMI actual: <strong style={{ color: '#f5f5f5' }}>{estado.smiActual?.toFixed(2)}</strong>
              {estado.smiAnterior !== null && ` · anterior: ${estado.smiAnterior.toFixed(2)}`}
              {estado.distanciaUmbral !== null && ` · distancia a -40: ${estado.distanciaUmbral.toFixed(2)}`}
            </p>
          </div>
        ) : (
          <div style={cardStyle}>
            <p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>
              Sin señal activa. SMI actual: <strong style={{ color: '#f5f5f5' }}>{analisis.smiActual?.toFixed(2)}</strong>
            </p>
          </div>
        )}
      </section>

      <section style={{ marginBottom: '24px' }}>
        <div style={seccionTitle}>Precio y SMI</div>
        <div style={cardStyle}>
          <Grafico
            velas={analisis.velasUltimas60 || []}
            smis={analisis.smisUltimos60 || []}
            smiActual={analisis.smiActual}
            nombreEmpresa={empresa.nombre}
          />
        </div>
      </section>

      {abiertas.length > 0 && (
        <section style={{ marginBottom: '24px' }}>
          <div style={seccionTitle}>Operaciones abiertas</div>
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

      {articulos && articulos.length > 0 && (
        <section style={{ marginBottom: '24px' }}>
          <div style={seccionTitle}>Publicaciones relacionadas</div>
          <div style={{ display: 'grid', gap: '6px' }}>
            {articulos.map((a) => (
              <Link
                key={a.slug}
                href={`/articulos/${a.slug}`}
                style={{ ...cardStyle, textDecoration: 'none', color: '#f5f5f5', fontSize: '13px', padding: '10px 12px' }}
              >
                <strong style={{ fontWeight: 600 }}>{a.titulo}</strong>
                <div style={{ fontSize: '11px', color: '#707070', marginTop: '2px' }}>
                  {a.tipo} · {a.publicado_at?.slice(0, 10)}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section style={{ marginBottom: '24px' }}>
        <div style={cardStyle}>
          <p style={{ fontSize: '11px', color: '#707070', margin: 0, lineHeight: 1.6 }}>
            El 3% es una cartera modelo: las operaciones mostradas son registros automáticos basados en la regla del SMI, no recomendaciones de inversión ni órdenes reales de compra o venta. La evolución pasada no garantiza resultados futuros.{' '}
            <Link href="/metodologia" style={{ color: '#a0a0a0' }}>Metodología</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
