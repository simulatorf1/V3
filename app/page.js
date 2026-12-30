// app/page.js

import { Suspense } from 'react';
import Link from 'next/link';
import { supabaseAdmin } from '../lib/supabaseAdmin';
import Buscador from '../components/Buscador';

export const revalidate = 60;

function formatoPrecio(n) { if (n === null || n === undefined) return '—'; return Number(n).toFixed(2) + ' €'; }
function formatoPct(n) { if (n === null || n === undefined) return '—'; const s = n >= 0 ? '+' : ''; return `${s}${Number(n).toFixed(2)}%`; }
function fechaCorta(f) { if (!f) return ''; return String(f).slice(0, 10); }

const cardStyle = { padding: '12px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' };
const thStyle = { textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', background: '#1a1a1a', whiteSpace: 'nowrap' };
const tdStyle = { padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#f5f5f5' };
const seccionTitle = { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' };

async function cargarDatos() {
  const [senalesRes, abiertasRes, cerradasRes, articulosRes, empresasRes, paginasRes] = await Promise.all([
    supabaseAdmin.from('senales').select('*').order('fecha', { ascending: false }).limit(50),
    supabaseAdmin.from('operaciones').select('*').eq('estado', 'abierta').order('fecha_entrada', { ascending: false }),
    supabaseAdmin.from('operaciones').select('*').eq('estado', 'cerrada').order('fecha_venta', { ascending: false }),
    supabaseAdmin.from('articulos').select('slug, titulo, ticker, tipo, publicado_at').order('publicado_at', { ascending: false }).limit(10),
    supabaseAdmin.from('empresas').select('ticker, nombre'),
    supabaseAdmin.from('paginas').select('ticker, smi_actual, smi_ultimos_3, precio_actual, datos, actualizado_at').order('smi_actual', { ascending: true }).limit(100)
  ]);

  const mapaEmpresas = {};
  for (const e of empresasRes.data || []) mapaEmpresas[e.ticker] = e.nombre;

  const todasSenales = senalesRes.data || [];
  const fechas = [...new Set(todasSenales.map((s) => s.fecha))].sort().reverse();
  const fechaUltima = fechas[0] || null;
  const senalesUltimoDia = fechaUltima ? todasSenales.filter((s) => s.fecha === fechaUltima) : [];

  const tickersConSenalReciente = new Set(todasSenales.slice(0, 50).map((s) => s.ticker));
  const vigilancia = (paginasRes.data || [])
    .filter((p) => p.smi_actual !== null && p.smi_actual < -30 && !tickersConSenalReciente.has(p.ticker))
    .slice(0, 12)
    .map((p) => ({ ticker: p.ticker, nombre: mapaEmpresas[p.ticker] || p.ticker, smiActual: p.smi_actual }));

  const cerradas = cerradasRes.data || [];
  const mesActual = new Date().toISOString().slice(0, 7);
  const cerradasMes = cerradas.filter((op) => (op.fecha_venta || '').startsWith(mesActual));

  const ganadorasMes = cerradasMes.filter((op) => Number(op.resultado_neto) > 0).length;
  const perdedorasMes = cerradasMes.filter((op) => Number(op.resultado_neto) < 0).length;
  const beneficioNetoMes = cerradasMes.reduce((a, op) => a + Number(op.resultado_neto || 0), 0);
  const capitalMes = cerradasMes.reduce((a, op) => a + Number(op.capital || 0), 0);
  const rentabilidadMes = capitalMes > 0 ? (beneficioNetoMes / capitalMes) * 100 : 0;

  const abiertasConObjetivo = (abiertasRes.data || []).map((op) => {
    const acciones = Number(op.acciones);
    const precioEntrada = Number(op.precio_entrada);
    const comisionCompra = Number(op.comision_compra || 6);
    const importeCompra = acciones * precioEntrada;
    const denom = importeCompra + comisionCompra;
    let P = (0.03 * denom + importeCompra + comisionCompra) / acciones;
    for (let i = 0; i < 3; i++) {
      const comVenta = 6 + acciones * P * 0.0001;
      P = (0.03 * denom + importeCompra + comisionCompra + comVenta) / acciones;
    }
    return { ...op, precioObjetivo: P };
  });

  return {
    senalesUltimoDia: senalesUltimoDia.map((s) => ({
      ticker: s.ticker, nombre: mapaEmpresas[s.ticker] || s.ticker,
      fecha: s.fecha, smiAnterior: s.smi_anterior, smiActual: s.smi_actual, precio: s.precio_cierre
    })),
    fechaUltima,
    abiertas: abiertasConObjetivo,
    cerradasMes,
    articulos: articulosRes.data || [],
    vigilancia,
    resultadosMes: { mes: mesActual, cerradas: cerradasMes.length, ganadoras: ganadorasMes, perdedoras: perdedorasMes, beneficioNeto: beneficioNetoMes, rentabilidad: rentabilidadMes },
    mapaEmpresas
  };
}

// Componente cliente para la tabla de cartera con búsqueda y scroll
function TablaCartera({ abiertas, mapaEmpresas }) {
  const { useState } = require('react');
  const [filtro, setFiltro] = useState('');
  const filtradas = abiertas.filter((op) => {
    const nombre = (mapaEmpresas[op.ticker] || op.ticker).toLowerCase();
    return nombre.includes(filtro.toLowerCase()) || op.ticker.toLowerCase().includes(filtro.toLowerCase());
  });

  return (
    <div>
      <div style={{ marginBottom: '8px' }}>
        <input
          type="text"
          placeholder="Filtrar por empresa…"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          style={{ width: '100%', padding: '8px 12px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '6px', color: '#f5f5f5', fontSize: '13px' }}
        />
      </div>
      <div style={{ ...cardStyle, overflowX: 'auto', overflowY: 'auto', padding: 0, maxHeight: '400px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
            <tr>
              <th style={thStyle}>Empresa</th>
              <th style={thStyle}>Fecha entrada</th>
              <th style={thStyle}>Precio entrada</th>
              <th style={thStyle}>Acciones</th>
              <th style={thStyle}>Máximo alcanzado</th>
              <th style={thStyle}>Precio actual</th>
              <th style={thStyle}>Rentabilidad actual</th>
              <th style={thStyle}>Precio objetivo</th>
            </tr>
          </thead>
          <tbody>
            {filtradas.map((op) => {
              const precioActual = op.maximo_alcanzado;
              const acciones = Number(op.acciones);
              const pe = Number(op.precio_entrada);
              const comC = Number(op.comision_compra || 6);
              const importe = acciones * precioActual;
              const neto = importe - acciones * pe - comC - 6;
              const rentPct = (neto / (acciones * pe + comC)) * 100;
              return (
                <tr key={op.id}>
                  <td style={tdStyle}>
                    <Link href={`/analisis/${op.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', fontWeight: 600 }}>{mapaEmpresas[op.ticker] || op.ticker}</Link>
                    <div style={{ fontSize: '10px', color: '#707070' }}>{op.ticker}</div>
                  </td>
                  <td style={tdStyle}>{op.fecha_entrada}</td>
                  <td style={tdStyle}>{formatoPrecio(op.precio_entrada)}</td>
                  <td style={tdStyle}>{op.acciones}</td>
                  <td style={tdStyle}>{formatoPrecio(op.maximo_alcanzado)}</td>
                  <td style={tdStyle}>{formatoPrecio(precioActual)}</td>
                  <td style={{ ...tdStyle, color: neto >= 0 ? '#22c55e' : '#ef4444' }}>
                    {formatoPrecio(neto)} <span style={{ fontSize: '10px', color: '#707070' }}>({formatoPct(rentPct)})</span>
                  </td>
                  <td style={{ ...tdStyle, color: '#eab308' }}>{formatoPrecio(op.precioObjetivo)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TablaCerradas({ cerradas, mapaEmpresas }) {
  const { useState } = require('react');
  const [filtro, setFiltro] = useState('');
  const filtradas = cerradas.filter((op) => {
    const nombre = (mapaEmpresas[op.ticker] || op.ticker).toLowerCase();
    return nombre.includes(filtro.toLowerCase()) || op.ticker.toLowerCase().includes(filtro.toLowerCase());
  });

  return (
    <div>
      <div style={{ marginBottom: '8px' }}>
        <input
          type="text"
          placeholder="Filtrar por empresa…"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          style={{ width: '100%', padding: '8px 12px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '6px', color: '#f5f5f5', fontSize: '13px' }}
        />
      </div>
      <div style={{ ...cardStyle, overflowX: 'auto', overflowY: 'auto', padding: 0, maxHeight: '400px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
            <tr>
              <th style={thStyle}>Empresa</th>
              <th style={thStyle}>Fecha compra</th>
              <th style={thStyle}>Precio compra</th>
              <th style={thStyle}>Fecha venta</th>
              <th style={thStyle}>Precio venta</th>
              <th style={thStyle}>Comisiones</th>
              <th style={thStyle}>Resultado</th>
              <th style={thStyle}>Rentabilidad neta</th>
            </tr>
          </thead>
          <tbody>
            {filtradas.map((op) => (
              <tr key={op.id}>
                <td style={tdStyle}>
                  <Link href={`/analisis/${op.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', fontWeight: 600 }}>{mapaEmpresas[op.ticker] || op.ticker}</Link>
                  <div style={{ fontSize: '10px', color: '#707070' }}>{op.ticker}</div>
                </td>
                <td style={tdStyle}>{op.fecha_entrada}</td>
                <td style={tdStyle}>{formatoPrecio(op.precio_entrada)}</td>
                <td style={tdStyle}>{op.fecha_venta}</td>
                <td style={tdStyle}>{formatoPrecio(op.precio_venta)}</td>
                <td style={tdStyle}>{formatoPrecio(Number(op.comision_compra) + Number(op.comision_venta))}</td>
                <td style={{ ...tdStyle, color: Number(op.resultado_neto) >= 0 ? '#22c55e' : '#ef4444', fontWeight: 600 }}>{formatoPrecio(op.resultado_neto)}</td>
                <td style={{ ...tdStyle, color: Number(op.rentabilidad_neta) >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPct(op.rentabilidad_neta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default async function Home() {
  const datos = await cargarDatos();

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '40px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 16px' }}>

        <header style={{ padding: '20px 0 14px', borderBottom: '1px solid #2a2a2a' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', color: '#f5f5f5' }}>Equaty</h1>
          <p style={{ color: '#707070', fontSize: '11px', margin: '2px 0 0' }}>Registro transparente de operaciones · No es recomendación de inversión</p>
        </header>

        <div style={{ marginTop: '16px' }}>
          <Suspense fallback={<div style={{ height: '44px' }} />}><Buscador /></Suspense>
        </div>

        <div style={{ marginTop: '12px', padding: '10px 14px', background: '#1a1a1a', border: '1px solid #3a3a3a', borderRadius: '6px', fontSize: '11px', color: '#a0a0a0', lineHeight: 1.5 }}>
          <strong style={{ color: '#f5f5f5' }}>Cartera modelo privada.</strong> Esta web documenta las operaciones de una estrategia propia. No es una recomendación de inversión, no operamos con dinero de terceros y no estamos supervisados por la CNMV. La evolución pasada no garantiza resultados futuros.
        </div>

        {/* ACTUALIZACIONES DE NUESTRA CARTERA */}
        {datos.articulos.length > 0 && (
          <section style={{ marginTop: '24px' }}>
            <div style={seccionTitle}>Actualizaciones de nuestra cartera</div>
            <div style={{ display: 'grid', gap: '8px', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
              {datos.articulos.slice(0, 4).map((a) => (
                <Link key={a.slug} href={`/articulos/${a.slug}`} style={{ ...cardStyle, textDecoration: 'none', color: '#f5f5f5', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <strong style={{ fontSize: '14px', fontWeight: 700, lineHeight: 1.3 }}>{a.titulo}</strong>
                  <div style={{ fontSize: '11px', color: '#707070' }}>{a.ticker} · {fechaCorta(a.publicado_at)}</div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* EMPRESAS COMPRADAS HOY */}
        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>Empresas compradas hoy {datos.fechaUltima ? `· ${datos.fechaUltima}` : ''}</div>
          {datos.senalesUltimoDia.length === 0 ? (
            <div style={cardStyle}><p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>No hay compras hoy.</p></div>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {datos.senalesUltimoDia.map((s) => (
                <Link key={s.ticker + s.fecha} href={`/analisis/${s.ticker.toLowerCase()}`} style={{ ...cardStyle, textDecoration: 'none', color: '#f5f5f5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <div><strong style={{ fontSize: '14px' }}>{s.nombre}</strong><span style={{ fontSize: '11px', color: '#707070', marginLeft: '8px' }}>{s.ticker}</span></div>
                  <div style={{ display: 'flex', gap: '14px', fontSize: '11px', color: '#a0a0a0' }}>
                    <span>SMI: <strong style={{ color: '#f5f5f5' }}>{s.smiAnterior?.toFixed(1)} → {s.smiActual?.toFixed(1)}</strong></span>
                    <span>Entrada: <strong style={{ color: '#f5f5f5' }}>{formatoPrecio(s.precio)}</strong></span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* NUESTRA CARTERA ACTUAL */}
        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>Nuestra cartera actual ({datos.abiertas.length})</div>
          {datos.abiertas.length === 0 ? (
            <div style={cardStyle}><p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>Sin posiciones abiertas.</p></div>
          ) : (
            <TablaCartera abiertas={datos.abiertas} mapaEmpresas={datos.mapaEmpresas} />
          )}
        </section>

        {/* EN VIGILANCIA */}
        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>En vigilancia</div>
          <p style={{ fontSize: '12px', color: '#707070', margin: '0 0 10px', lineHeight: 1.5 }}>
            Empresas que estamos siguiendo de cerca. El SMI está cerca de -40, lo que significa que la entrada podría producirse muy pronto si el indicador gira al alza.
          </p>
          {datos.vigilancia.length === 0 ? (
            <div style={cardStyle}><p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>Sin empresas en vigilancia.</p></div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {datos.vigilancia.map((v) => (
                <Link key={v.ticker} href={`/analisis/${v.ticker.toLowerCase()}`}
                  style={{ padding: '8px 14px', background: '#1a1a1a', border: '1px solid #3a3a3a', borderRadius: '999px', color: '#f5f5f5', textDecoration: 'none', fontSize: '13px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  {v.nombre}
                  <span style={{ fontSize: '11px', color: '#eab308', fontWeight: 700 }}>{v.smiActual?.toFixed(1)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* OPERACIONES CERRADAS ESTE MES */}
        <section style={{ marginTop: '24px' }}>
          <div style={seccionTitle}>Operaciones cerradas en este mes ({datos.cerradasMes.length})</div>
          {datos.cerradasMes.length === 0 ? (
            <div style={cardStyle}><p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>Sin operaciones cerradas este mes.</p></div>
          ) : (
            <>
              <div style={{ ...cardStyle, marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: '#a0a0a0' }}>Beneficio neto total del mes</span>
                <span style={{ fontSize: '18px', fontWeight: 800, color: datos.resultadosMes.beneficioNeto >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(datos.resultadosMes.beneficioNeto)}</span>
              </div>
              <TablaCerradas cerradas={datos.cerradasMes} mapaEmpresas={datos.mapaEmpresas} />
            </>
          )}
        </section>

        <section style={{ marginTop: '24px', display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px' }}>
          <Link href="/metodologia" style={{ color: '#a0a0a0' }}>Metodología</Link>
          <Link href="/posiciones" style={{ color: '#a0a0a0' }}>Histórico</Link>
          <Link href="/favoritos" style={{ color: '#a0a0a0' }}>Favoritos</Link>
          <Link href="/aviso-legal" style={{ color: '#a0a0a0' }}>Aviso legal</Link>
        </section>
      </div>
    </div>
  );
}
