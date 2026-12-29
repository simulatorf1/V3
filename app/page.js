// app/page.js

import { Suspense } from 'react';
import Link from 'next/link';
import { supabaseAdmin } from '../lib/supabaseAdmin';
import Buscador from '../components/Buscador';

export const revalidate = 60;

function formatoPrecio(n) {
  if (n === null || n === undefined) return '—';
  return Number(n).toFixed(2) + ' €';
}

function formatoPct(n) {
  if (n === null || n === undefined) return '—';
  const signo = n >= 0 ? '+' : '';
  return `${signo}${Number(n).toFixed(2)}%`;
}

function fechaCorta(fecha) {
  if (!fecha) return '';
  return String(fecha).slice(0, 10);
}

const cardStyle = {
  padding: '12px',
  background: '#1a1a1a',
  border: '1px solid #2a2a2a',
  borderRadius: '6px'
};
const thStyle = {
  textAlign: 'left',
  padding: '8px 10px',
  borderBottom: '1px solid #3a3a3a',
  color: '#a0a0a0',
  fontWeight: 600,
  fontSize: '11px',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  background: '#1a1a1a'
};
const tdStyle = {
  padding: '8px 10px',
  borderBottom: '1px solid #2a2a2a',
  fontSize: '13px',
  color: '#f5f5f5'
};
const seccionTitle = {
  fontSize: '11px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.6px',
  color: '#a0a0a0',
  marginBottom: '8px'
};

async function cargarDatos() {
  const [
    senalesRes,
    abiertasRes,
    cerradasRes,
    articulosRes,
    empresasRes
  ] = await Promise.all([
    supabaseAdmin
      .from('senales')
      .select('*')
      .order('fecha', { ascending: false })
      .limit(50),
    supabaseAdmin
      .from('operaciones')
      .select('*')
      .eq('estado', 'abierta')
      .order('fecha_entrada', { ascending: false }),
    supabaseAdmin
      .from('operaciones')
      .select('*')
      .eq('estado', 'cerrada')
      .order('fecha_venta', { ascending: false })
      .limit(20),
    supabaseAdmin
      .from('articulos')
      .select('slug, titulo, ticker, tipo, publicado_at')
      .order('publicado_at', { ascending: false })
      .limit(10),
    supabaseAdmin
      .from('empresas')
      .select('ticker, nombre')
  ]);

  const mapaEmpresas = {};
  for (const e of empresasRes.data || []) mapaEmpresas[e.ticker] = e.nombre;

  const todasSenales = senalesRes.data || [];

  const fechas = [...new Set(todasSenales.map((s) => s.fecha))].sort().reverse();
  const fechaUltima = fechas[0] || null;
  const senalesUltimoDia = fechaUltima
    ? todasSenales.filter((s) => s.fecha === fechaUltima)
    : [];

  const tickersConSenalReciente = new Set(
    todasSenales.slice(0, 50).map((s) => s.ticker)
  );

  const { data: paginasVigilancia } = await supabaseAdmin
    .from('paginas')
    .select('ticker, slug, smi_actual, smi_ultimos_3, precio_actual, actualizado_at')
    .lt('smi_actual', -30)
    .order('smi_actual', { ascending: true })
    .limit(30);

  const vigilancia = (paginasVigilancia || [])
    .filter((p) => !tickersConSenalReciente.has(p.ticker))
    .slice(0, 10)
    .map((p) => {
      const smis = p.smi_ultimos_3 || [];
      const s0 = smis[smis.length - 1];
      const s1 = smis[smis.length - 2];
      return {
        ticker: p.ticker,
        nombre: mapaEmpresas[p.ticker] || p.ticker,
        slug: p.slug,
        smiActual: p.smi_actual,
        smiAnterior: s1 ?? null,
        variacion: (s0 !== null && s0 !== undefined && s1 !== null && s1 !== undefined) ? s0 - s1 : null,
        distancia: p.smi_actual !== null && p.smi_actual !== undefined ? p.smi_actual - (-40) : null
      };
    });

  const cerradas = cerradasRes.data || [];
  const mesActual = new Date().toISOString().slice(0, 7);
  const cerradasMes = cerradas.filter((op) => (op.fecha_venta || '').startsWith(mesActual));
  const ganadorasMes = cerradasMes.filter((op) => Number(op.resultado_neto) > 0).length;
  const perdedorasMes = cerradasMes.filter((op) => Number(op.resultado_neto) < 0).length;
  const beneficioNetoMes = cerradasMes.reduce((a, op) => a + Number(op.resultado_neto || 0), 0);
  const capitalMes = cerradasMes.reduce((a, op) => a + Number(op.capital || 0), 0);
  const rentabilidadMes = capitalMes > 0 ? (beneficioNetoMes / capitalMes) * 100 : 0;

  return {
    senalesUltimoDia: senalesUltimoDia.map((s) => ({
      ticker: s.ticker,
      nombre: mapaEmpresas[s.ticker] || s.ticker,
      fecha: s.fecha,
      smiAnterior: s.smi_anterior,
      smiActual: s.smi_actual,
      precio: s.precio_cierre
    })),
    fechaUltima,
    abiertas: abiertasRes.data || [],
    cerradas: cerradas.slice(0, 10),
    articulos: articulosRes.data || [],
    vigilancia,
    resultadosMes: {
      mes: mesActual,
      cerradas: cerradasMes.length,
      ganadoras: ganadorasMes,
      perdedoras: perdedorasMes,
      beneficioNeto: beneficioNetoMes,
      rentabilidad: rentabilidadMes
    },
    mapaEmpresas
  };
}

export default async function Home() {
  const datos = await cargarDatos();

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '40px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 16px' }}>

        <header style={{ padding: '20px 0 14px', borderBottom: '1px solid #2a2a2a' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', color: '#f5f5f5' }}>Equaty</h1>
          <p style={{ color: '#707070', fontSize: '11px', margin: '2px 0 0' }}>
            Registro transparente de operaciones · No es recomendación de inversión
          </p>
        </header>

        <div style={{ marginTop: '16px' }}>
          <Suspense fallback={<div style={{ height: '44px' }} />}>
            <Buscador dark />
          </Suspense>
        </div>

        <div style={{ marginTop: '12px', padding: '10px 14px', background: '#1a1a1a', border: '1px solid #3a3a3a', borderRadius: '6px', fontSize: '11px', color: '#a0a0a0', lineHeight: 1.5 }}>
          <strong style={{ color: '#f5f5f5' }}>Cartera modelo privada.</strong> Esta web documenta las operaciones de una estrategia propia. No es una recomendación de inversión, no operamos con dinero de terceros y no estamos supervisados por la CNMV. La evolución pasada no garantiza resultados futuros.
        </div>

        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>
            Señales de compra {datos.fechaUltima ? `· ${datos.fechaUltima}` : ''}
          </div>
          {datos.senalesUltimoDia.length === 0 ? (
            <div style={cardStyle}>
              <p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>
                No hay señales de compra en la última sesión.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {datos.senalesUltimoDia.map((s) => (
                <Link
                  key={s.ticker + s.fecha}
                  href={`/analisis/${s.ticker.toLowerCase()}`}
                  style={{ ...cardStyle, textDecoration: 'none', color: '#f5f5f5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}
                >
                  <div>
                    <strong style={{ fontSize: '14px' }}>{s.nombre}</strong>
                    <span style={{ fontSize: '11px', color: '#707070', marginLeft: '8px' }}>{s.ticker}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '14px', fontSize: '11px', color: '#a0a0a0' }}>
                    <span>SMI: <strong style={{ color: '#f5f5f5' }}>{s.smiAnterior?.toFixed(1)} → {s.smiActual?.toFixed(1)}</strong></span>
                    <span>Entrada: <strong style={{ color: '#f5f5f5' }}>{formatoPrecio(s.precio)}</strong></span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>Nuestra cartera abierta ({datos.abiertas.length})</div>
          {datos.abiertas.length === 0 ? (
            <div style={cardStyle}>
              <p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>Sin posiciones abiertas.</p>
            </div>
          ) : (
            <div style={{ ...cardStyle, overflowX: 'auto', padding: 0 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Empresa</th>
                    <th style={thStyle}>Entrada</th>
                    <th style={thStyle}>Precio</th>
                    <th style={thStyle}>Acciones</th>
                    <th style={thStyle}>Máximo</th>
                    <th style={thStyle}>Rent. máx.</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.abiertas.map((op) => (
                    <tr key={op.id}>
                      <td style={tdStyle}>
                        <Link href={`/analisis/${op.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', textDecoration: 'none', fontWeight: 600 }}>
                          {datos.mapaEmpresas[op.ticker] || op.ticker}
                        </Link>
                        <div style={{ fontSize: '10px', color: '#707070' }}>{op.ticker}</div>
                      </td>
                      <td style={tdStyle}>{op.fecha_entrada}</td>
                      <td style={tdStyle}>{formatoPrecio(op.precio_entrada)}</td>
                      <td style={tdStyle}>{op.acciones}</td>
                      <td style={tdStyle}>{formatoPrecio(op.maximo_alcanzado)}</td>
                      <td style={{ ...tdStyle, color: Number(op.maximo_rentabilidad) >= 0 ? '#22c55e' : '#ef4444' }}>
                        {formatoPct(op.maximo_rentabilidad)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>En vigilancia · SMI cerca de -40</div>
          {datos.vigilancia.length === 0 ? (
            <div style={cardStyle}>
              <p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>Sin empresas en vigilancia.</p>
            </div>
          ) : (
            <div style={{ ...cardStyle, overflowX: 'auto', padding: 0 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Empresa</th>
                    <th style={thStyle}>SMI actual</th>
                    <th style={thStyle}>SMI anterior</th>
                    <th style={thStyle}>Variación</th>
                    <th style={thStyle}>Distancia a -40</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.vigilancia.map((v) => (
                    <tr key={v.ticker}>
                      <td style={tdStyle}>
                        <Link href={`/analisis/${v.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', textDecoration: 'none', fontWeight: 600 }}>
                          {v.nombre}
                        </Link>
                        <div style={{ fontSize: '10px', color: '#707070' }}>{v.ticker}</div>
                      </td>
                      <td style={tdStyle}>{v.smiActual?.toFixed(2)}</td>
                      <td style={tdStyle}>{v.smiAnterior !== null ? v.smiAnterior.toFixed(2) : '—'}</td>
                      <td style={{ ...tdStyle, color: v.variacion >= 0 ? '#22c55e' : '#ef4444' }}>
                        {v.variacion !== null ? formatoPct(v.variacion) : '—'}
                      </td>
                      <td style={tdStyle}>{v.distancia !== null ? v.distancia.toFixed(2) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>Últimas operaciones cerradas ({datos.cerradas.length})</div>
          {datos.cerradas.length === 0 ? (
            <div style={cardStyle}>
              <p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>Sin operaciones cerradas todavía.</p>
            </div>
          ) : (
            <div style={{ ...cardStyle, overflowX: 'auto', padding: 0 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Empresa</th>
                    <th style={thStyle}>Compra</th>
                    <th style={thStyle}>Venta</th>
                    <th style={thStyle}>Resultado</th>
                    <th style={thStyle}>Rent. neta</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.cerradas.map((op) => (
                    <tr key={op.id}>
                      <td style={tdStyle}>
                        <strong>{datos.mapaEmpresas[op.ticker] || op.ticker}</strong>
                        <div style={{ fontSize: '10px', color: '#707070' }}>{op.ticker}</div>
                      </td>
                      <td style={tdStyle}>{op.fecha_entrada} · {formatoPrecio(op.precio_entrada)}</td>
                      <td style={tdStyle}>{op.fecha_venta} · {formatoPrecio(op.precio_venta)}</td>
                      <td style={{ ...tdStyle, color: Number(op.resultado_neto) >= 0 ? '#22c55e' : '#ef4444' }}>
                        {formatoPrecio(op.resultado_neto)}
                      </td>
                      <td style={{ ...tdStyle, color: Number(op.rentabilidad_neta) >= 0 ? '#22c55e' : '#ef4444' }}>
                        {formatoPct(op.rentabilidad_neta)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>Resultados · {datos.resultadosMes.mes}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
            <div style={cardStyle}>
              <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Cerradas</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#f5f5f5' }}>{datos.resultadosMes.cerradas}</div>
            </div>
            <div style={cardStyle}>
              <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Ganadoras</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#22c55e' }}>{datos.resultadosMes.ganadoras}</div>
            </div>
            <div style={cardStyle}>
              <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Perdedoras</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#ef4444' }}>{datos.resultadosMes.perdedoras}</div>
            </div>
            <div style={cardStyle}>
              <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Beneficio neto</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: datos.resultadosMes.beneficioNeto >= 0 ? '#22c55e' : '#ef4444' }}>
                {formatoPrecio(datos.resultadosMes.beneficioNeto)}
              </div>
            </div>
            <div style={cardStyle}>
              <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Rentabilidad</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: datos.resultadosMes.rentabilidad >= 0 ? '#22c55e' : '#ef4444' }}>
                {formatoPct(datos.resultadosMes.rentabilidad)}
              </div>
            </div>
          </div>
        </section>

        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>Últimas publicaciones</div>
          {datos.articulos.length === 0 ? (
            <div style={cardStyle}>
              <p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>Sin publicaciones todavía.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '6px' }}>
              {datos.articulos.map((a) => (
                <Link
                  key={a.slug}
                  href={`/articulos/${a.slug}`}
                  style={{ ...cardStyle, textDecoration: 'none', color: '#f5f5f5', fontSize: '13px' }}
                >
                  <strong style={{ fontWeight: 600 }}>{a.titulo}</strong>
                  <div style={{ fontSize: '11px', color: '#707070', marginTop: '2px' }}>
                    {a.ticker} · {a.tipo} · {fechaCorta(a.publicado_at)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section style={{ marginTop: '24px', display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px' }}>
          <Link href="/metodologia" style={{ color: '#a0a0a0', textDecoration: 'none' }}>Metodología</Link>
          <Link href="/posiciones" style={{ color: '#a0a0a0', textDecoration: 'none' }}>Histórico</Link>
          <Link href="/favoritos" style={{ color: '#a0a0a0', textDecoration: 'none' }}>Favoritos</Link>
          <Link href="/aviso-legal" style={{ color: '#a0a0a0', textDecoration: 'none' }}>Aviso legal</Link>
        </section>

      </div>
    </div>
  );
}
