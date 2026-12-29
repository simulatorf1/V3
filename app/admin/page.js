// app/admin/page.js
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

function formatoPrecio(n) {
  if (n === null || n === undefined) return '—';
  return Number(n).toFixed(2) + ' €';
}

function formatoPct(n) {
  if (n === null || n === undefined) return '—';
  const signo = n >= 0 ? '+' : '';
  return `${signo}${Number(n).toFixed(2)}%`;
}

export default function AdminPage() {
  const router = useRouter();
  const [abiertas, setAbiertas] = useState([]);
  const [cerradas, setCerradas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [vender, setVender] = useState(null);
  const [fechaVenta, setFechaVenta] = useState('');
  const [precioVenta, setPrecioVenta] = useState('');
  const [comisionVenta, setComisionVenta] = useState('6');
  const [enviando, setEnviando] = useState(false);

  // Backfill
  const [backfillDesde, setBackfillDesde] = useState('2026-12-01');
  const [backfillHasta, setBackfillHasta] = useState('2026-12-31');
  const [backfillEstado, setBackfillEstado] = useState(null);
  const [backfillEjecutando, setBackfillEjecutando] = useState(false);

  async function cargar() {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/operaciones', { cache: 'no-store' });
      if (res.status === 401) {
        router.replace('/admin/login');
        return;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      setAbiertas(data.abiertas || []);
      setCerradas(data.cerradas || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  function abrirVender(op) {
    setVender(op);
    setFechaVenta(new Date().toISOString().slice(0, 10));
    setPrecioVenta('');
    setComisionVenta(String(op.comision_compra ?? 6));
  }

  async function confirmarVenta() {
    if (!vender) return;
    if (!fechaVenta || !precioVenta) return;
    setEnviando(true);
    try {
      const res = await fetch('/api/admin/operaciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: vender.id,
          fechaVenta,
          precioVenta: Number(precioVenta),
          comisionVenta: Number(comisionVenta)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      setVender(null);
      await cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  }

  async function ejecutarBackfill() {
    setBackfillEjecutando(true);
    setBackfillEstado({ actual: 0, total: 9, mensaje: 'Iniciando…', resultados: [] });
    try {
      let offset = 0;
      let totalSenales = 0;
      let totalOperaciones = 0;
      let totalArticulos = 0;
      let totalErrores = 0;

      for (offset = 0; offset < 90; offset += 10) {
        setBackfillEstado((prev) => ({ ...prev, actual: offset / 10 + 1, mensaje: `Procesando offset=${offset}…` }));
        const r = await fetch(`/api/admin/backfill?desde=${backfillDesde}&hasta=${backfillHasta}&limit=10&offset=${offset}`, {
          credentials: 'include'
        });
        if (!r.ok) {
          const txt = await r.text();
          setBackfillEstado((prev) => ({ ...prev, mensaje: `Error HTTP ${r.status}: ${txt.slice(0, 200)}` }));
          totalErrores++;
          break;
        }
        const j = await r.json();
        totalSenales += j.totalSenales || 0;
        totalOperaciones += j.totalOperaciones || 0;
        totalArticulos += j.totalArticulos || 0;
        totalErrores += (j.resultados || []).filter((x) => !x.ok).length;

        setBackfillEstado((prev) => ({
          ...prev,
          actual: offset / 10 + 1,
          mensaje: `offset=${offset}: ${j.totalSenales} señales, ${j.totalOperaciones} ops, ${j.totalArticulos} arts`,
          totalSenales,
          totalOperaciones,
          totalArticulos,
          totalErrores
        }));

        await new Promise((res) => setTimeout(res, 2000));
      }

      setBackfillEstado((prev) => ({
        ...prev,
        mensaje: `Terminado. ${totalSenales} señales, ${totalOperaciones} operaciones, ${totalArticulos} artículos, ${totalErrores} errores.`,
        completado: true
      }));
      await cargar();
    } catch (e) {
      setBackfillEstado((prev) => ({ ...prev, mensaje: 'Error: ' + e.message }));
    } finally {
      setBackfillEjecutando(false);
    }
  }

  const styleTabla = { width: '100%', borderCollapse: 'collapse', fontSize: '13px', background: '#1a1a1a' };
  const styleTh = { textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', background: '#1a1a1a' };
  const styleTd = { padding: '8px 10px', borderBottom: '1px solid #2a2a2a', color: '#f5f5f5', fontSize: '13px' };
  const styleBtn = { padding: '6px 12px', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' };
  const styleBtnSec = { padding: '6px 12px', background: '#333', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' };

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0a', color: '#f5f5f5', padding: '24px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 800, margin: 0 }}>Administración · EL 3%</h1>
          <Link href="/" style={{ color: '#a0a0a0', fontSize: '12px', textDecoration: 'none' }}>← Volver</Link>
        </div>

        {error && (
          <div style={{ padding: '12px', background: '#7f1d1d', color: '#fecaca', borderRadius: '6px', marginBottom: '16px', fontSize: '13px' }}>
            {error}
          </div>
        )}

        {/* Backfill */}
        <div style={{ marginBottom: '32px', padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 12px' }}>Backfill (relleno histórico)</h2>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '12px' }}>
            <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
              Desde
              <input type="date" value={backfillDesde} onChange={(e) => setBackfillDesde(e.target.value)} style={{ marginLeft: '6px', padding: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} />
            </label>
            <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
              Hasta
              <input type="date" value={backfillHasta} onChange={(e) => setBackfillHasta(e.target.value)} style={{ marginLeft: '6px', padding: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} />
            </label>
            <button
              onClick={ejecutarBackfill}
              disabled={backfillEjecutando}
              style={{ padding: '8px 16px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 600, cursor: backfillEjecutando ? 'wait' : 'pointer', opacity: backfillEjecutando ? 0.6 : 1 }}
            >
              {backfillEjecutando ? 'Ejecutando…' : 'Ejecutar backfill'}
            </button>
          </div>
          {backfillEstado && (
            <div style={{ fontSize: '12px', color: '#a0a0a0', background: '#0a0a0a', padding: '10px 12px', borderRadius: '4px', border: '1px solid #2a2a2a' }}>
              <div>{backfillEstado.mensaje}</div>
              {backfillEstado.completado && (
                <div style={{ marginTop: '6px', color: '#22c55e' }}>
                  Completado. Totales: {backfillEstado.totalSenales} señales, {backfillEstado.totalOperaciones} operaciones, {backfillEstado.totalArticulos} artículos, {backfillEstado.totalErrores} errores.
                </div>
              )}
            </div>
          )}
        </div>

        <h2 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 12px' }}>Posiciones abiertas ({abiertas.length})</h2>
        {cargando ? (
          <p style={{ color: '#707070', fontSize: '13px' }}>Cargando…</p>
        ) : abiertas.length === 0 ? (
          <p style={{ color: '#707070', fontSize: '13px' }}>Sin posiciones abiertas.</p>
        ) : (
          <div style={{ overflowX: 'auto', marginBottom: '32px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
            <table style={styleTabla}>
              <thead>
                <tr>
                  <th style={styleTh}>Empresa</th>
                  <th style={styleTh}>Fecha</th>
                  <th style={styleTh}>Entrada</th>
                  <th style={styleTh}>Acciones</th>
                  <th style={styleTh}>Máximo</th>
                  <th style={styleTh}>SMI ant.</th>
                  <th style={styleTh}>SMI act.</th>
                  <th style={styleTh}></th>
                </tr>
              </thead>
              <tbody>
                {abiertas.map((op) => (
                  <tr key={op.id}>
                    <td style={styleTd}><strong>{op.ticker}</strong></td>
                    <td style={styleTd}>{op.fecha_entrada}</td>
                    <td style={styleTd}>{formatoPrecio(op.precio_entrada)}</td>
                    <td style={styleTd}>{op.acciones}</td>
                    <td style={styleTd}>{formatoPrecio(op.maximo_alcanzado)}</td>
                    <td style={styleTd}>{op.smi_anterior?.toFixed(2)}</td>
                    <td style={styleTd}>{op.smi_actual?.toFixed(2)}</td>
                    <td style={styleTd}><button style={styleBtn} onClick={() => abrirVender(op)}>VENDER</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h2 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 12px' }}>Operaciones cerradas ({cerradas.length})</h2>
        {cerradas.length === 0 ? (
          <p style={{ color: '#707070', fontSize: '13px' }}>Sin operaciones cerradas.</p>
        ) : (
          <div style={{ overflowX: 'auto', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
            <table style={styleTabla}>
              <thead>
                <tr>
                  <th style={styleTh}>Empresa</th>
                  <th style={styleTh}>Compra</th>
                  <th style={styleTh}>Venta</th>
                  <th style={styleTh}>Resultado</th>
                  <th style={styleTh}>Rent. neta</th>
                  <th style={styleTh}>Máx.</th>
                </tr>
              </thead>
              <tbody>
                {cerradas.map((op) => (
                  <tr key={op.id}>
                    <td style={styleTd}><strong>{op.ticker}</strong></td>
                    <td style={styleTd}>{op.fecha_entrada} · {formatoPrecio(op.precio_entrada)}</td>
                    <td style={styleTd}>{op.fecha_venta} · {formatoPrecio(op.precio_venta)}</td>
                    <td style={{ ...styleTd, color: op.resultado_neto >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(op.resultado_neto)}</td>
                    <td style={{ ...styleTd, color: op.rentabilidad_neta >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPct(op.rentabilidad_neta)}</td>
                    <td style={styleTd}>{formatoPct(op.maximo_rentabilidad)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {vender && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 50 }}>
            <div style={{ background: '#1a1a1a', border: '1px solid #3a3a3a', borderRadius: '8px', padding: '20px', maxWidth: '400px', width: '100%' }}>
              <h3 style={{ margin: '0 0 12px', fontSize: '16px' }}>Vender {vender.ticker}</h3>
              <p style={{ fontSize: '12px', color: '#a0a0a0', margin: '0 0 16px' }}>
                Precio de entrada: {formatoPrecio(vender.precio_entrada)} · {vender.acciones} acciones
              </p>
              <div style={{ display: 'grid', gap: '10px', marginBottom: '16px' }}>
                <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
                  Fecha de venta
                  <input type="date" value={fechaVenta} onChange={(e) => setFechaVenta(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '4px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} />
                </label>
                <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
                  Precio de venta (€)
                  <input type="number" step="0.01" value={precioVenta} onChange={(e) => setPrecioVenta(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '4px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} />
                </label>
                <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
                  Comisión de venta (€)
                  <input type="number" step="0.01" value={comisionVenta} onChange={(e) => setComisionVenta(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '4px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} />
                </label>
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button style={styleBtnSec} onClick={() => setVender(null)} disabled={enviando}>Cancelar</button>
                <button style={styleBtn} onClick={confirmarVenta} disabled={enviando || !fechaVenta || !precioVenta}>
                  {enviando ? '...' : 'Confirmar venta'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
