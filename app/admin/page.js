Voy con todos los archivos. Los paso completos, uno por uno.

---

1. app/globals.css (completo) — arreglar cabecera, pie y estilos generales

```css
/* app/globals.css */

:root {
  --bg: #0a0a0a;
  --bg-card: #1a1a1a;
  --bg-card-hover: #222222;
  --border: #2a2a2a;
  --border-strong: #3a3a3a;
  --text: #f5f5f5;
  --text-soft: #a0a0a0;
  --text-mute: #707070;
  --green: #22c55e;
  --red: #ef4444;
  --yellow: #eab308;
  --blue: #2563eb;
}

* {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

a { color: var(--text); text-decoration: none; }
a:hover { color: #fff; }
h1, h2, h3, h4, h5, h6 { color: var(--text); margin: 0; }

/* Cabecera */
.v3-header {
  background: #0a0a0a;
  border-bottom: 1px solid #2a2a2a;
  position: sticky;
  top: 0;
  z-index: 40;
}
.v3-header-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.v3-logo {
  font-size: 20px;
  font-weight: 800;
  color: #f5f5f5;
  text-decoration: none;
  letter-spacing: -0.02em;
  flex-shrink: 0;
}
.v3-header-buscar {
  flex: 1 1 200px;
  min-width: 160px;
  display: flex;
}
.v3-header-buscar input {
  width: 100%;
  padding: 8px 12px;
  font-size: 13px;
  border: 1px solid #3a3a3a;
  background: #1a1a1a;
  color: #f5f5f5;
  border-radius: 6px;
  outline: none;
}
.v3-menu-desktop {
  display: flex;
  gap: 16px;
  align-items: center;
}
.v3-menu-desktop a {
  color: #a0a0a0;
  font-size: 13px;
  text-decoration: none;
  white-space: nowrap;
}
.v3-menu-desktop a:hover { color: #f5f5f5; }
.v3-menu-boton {
  display: none;
  background: #1a1a1a;
  color: #f5f5f5;
  border: 1px solid #2a2a2a;
  border-radius: 4px;
  padding: 6px 10px;
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
}
.v3-menu-movil {
  display: none;
  flex-direction: column;
  gap: 0;
  padding: 8px 16px 16px;
  background: #1a1a1a;
  border-top: 1px solid #2a2a2a;
}
.v3-menu-movil a {
  color: #f5f5f5;
  padding: 10px 0;
  border-bottom: 1px solid #2a2a2a;
  text-decoration: none;
  font-size: 14px;
}
.v3-menu-movil a:last-child { border-bottom: none; }

@media (max-width: 768px) {
  .v3-menu-desktop { display: none; }
  .v3-menu-boton { display: inline-flex; align-items: center; justify-content: center; }
  .v3-menu-movil.visible { display: flex; }
  .v3-header-buscar { order: 3; flex-basis: 100%; }
}

/* Pie */
.v3-footer {
  border-top: 1px solid #2a2a2a;
  background: #0a0a0a;
  margin-top: 48px;
}
.v3-footer-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 32px 16px 24px;
}
.v3-footer-links {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: center;
  margin-bottom: 16px;
}
.v3-footer-links a {
  color: #a0a0a0;
  font-size: 12px;
  text-decoration: none;
}
.v3-footer-links a:hover { color: #f5f5f5; }

/* Tablas */
table { width: 100%; border-collapse: collapse; background: var(--bg-card); color: var(--text); }
thead th {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border-strong);
  color: var(--text-soft);
  font-weight: 600;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  background: var(--bg-card);
  white-space: nowrap;
}
tbody td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
  color: var(--text);
  font-size: 13px;
}
tbody tr:last-child td { border-bottom: none; }
tbody tr:hover { background: var(--bg-card-hover); }

/* Inputs */
input, select, textarea {
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  padding: 8px 10px;
  font-size: 14px;
  font-family: inherit;
}
input:focus, select:focus, textarea:focus { outline: none; border-color: var(--blue); }
button { font-family: inherit; }

/* Scrollbar */
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: var(--bg); }
::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 5px; }
::-webkit-scrollbar-thumb:hover { background: #4a4a4a; }
```

---

2. components/Cabecera.js (completo)

```js
'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Cabecera() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [q, setQ] = useState('');
  const router = useRouter();

  const enlaces = [
    { href: '/posiciones', texto: 'Histórico' },
    { href: '/favoritos', texto: 'Favoritos' },
    { href: '/metodologia', texto: 'Metodología' }
  ];

  function buscar(e) {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    router.push(`/buscar?q=${encodeURIComponent(term)}`);
  }

  return (
    <header className="v3-header">
      <div className="v3-header-inner">
        <Link href="/" className="v3-logo">Equaty</Link>

        <form onSubmit={buscar} className="v3-header-buscar">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Busca una empresa o ticker…"
            aria-label="Buscar empresa"
          />
        </form>

        <nav className="v3-menu-desktop">
          {enlaces.map((e) => (
            <Link key={e.href} href={e.href}>{e.texto}</Link>
          ))}
          <a href="https://x.com/Equaty_web" target="_blank" rel="noopener noreferrer"
             style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', background: '#000', color: '#fff', border: '1px solid #2a2a2a', borderRadius: '6px', fontSize: '13px', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}>
            𝕏
          </a>
        </nav>

        <button
          onClick={() => setMenuAbierto(!menuAbierto)}
          className="v3-menu-boton"
          aria-label="Abrir menú"
        >
          ☰
        </button>
      </div>

      <nav className={`v3-menu-movil ${menuAbierto ? 'visible' : ''}`}>
        {enlaces.map((e) => (
          <Link key={e.href} href={e.href} onClick={() => setMenuAbierto(false)}>
            {e.texto}
          </Link>
        ))}
        <a href="https://x.com/Equaty_web" target="_blank" rel="noopener noreferrer" onClick={() => setMenuAbierto(false)}>
          𝕏 Síguenos
        </a>
      </nav>
    </header>
  );
}
```

---

3. components/Pie.js (completo)

```js
import Link from 'next/link';

export default function Pie() {
  const enlaces = [
    { href: '/metodologia', texto: 'Metodología' },
    { href: '/aviso-legal', texto: 'Aviso Legal' },
    { href: '/privacidad', texto: 'Política de Privacidad' },
    { href: '/cookies', texto: 'Política de Cookies' },
    { href: '/terminos', texto: 'Términos y Condiciones' },
    { href: '/contacto', texto: 'Contacto' }
  ];

  return (
    <footer className="v3-footer">
      <div className="v3-footer-inner">
        <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '16px 20px', marginBottom: '28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '2px', color: '#f5f5f5' }}>Síguenos en X</div>
            <div style={{ color: '#a0a0a0', fontSize: '13px' }}>
              Datos y estadísticas en <strong style={{ color: '#60a5fa' }}>@Equaty_web</strong>
            </div>
          </div>
          <a href="https://x.com/Equaty_web" target="_blank" rel="noopener noreferrer"
             style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 18px', background: '#000', color: '#fff', border: '1px solid #2a2a2a', borderRadius: '6px', fontSize: '14px', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}>
            𝕏 Seguir
          </a>
        </div>

        <div className="v3-footer-links">
          {enlaces.map((e) => (
            <Link key={e.href} href={e.href}>{e.texto}</Link>
          ))}
        </div>

        <p style={{ textAlign: 'center', lineHeight: 1.6, fontSize: '12px', color: '#707070', margin: 0 }}>
          Contenido estadístico e informativo basado en datos históricos. No constituye asesoramiento financiero, recomendación de inversión, oferta ni solicitud de compra o venta de instrumentos financieros. La evolución pasada no garantiza resultados futuros.
        </p>
      </div>
    </footer>
  );
}
```

---

4. app/api/cron/diario/route.js (completo) — sin cambios funcionales, pero lo mantengo

Sin cambios, ya funciona.

---

5. app/admin/page.js (completo) — con botón "Ejecutar cron completo"

```js
// app/admin/page.js
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

function formatoPrecio(n) { if (n === null || n === undefined) return '—'; return Number(n).toFixed(2) + ' €'; }
function formatoPct(n) { if (n === null || n === undefined) return '—'; const s = n >= 0 ? '+' : ''; return `${s}${Number(n).toFixed(2)}%`; }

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

  const [backfillDesde, setBackfillDesde] = useState('2026-12-01');
  const [backfillHasta, setBackfillHasta] = useState('2026-12-31');
  const [backfillEstado, setBackfillEstado] = useState(null);
  const [backfillEjecutando, setBackfillEjecutando] = useState(false);

  const [cronEstado, setCronEstado] = useState(null);
  const [cronEjecutando, setCronEjecutando] = useState(false);

  async function cargar() {
    setCargando(true); setError(null);
    try {
      const res = await fetch('/api/admin/operaciones', { cache: 'no-store' });
      if (res.status === 401) { router.replace('/admin/login'); return; }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      setAbiertas(data.abiertas || []); setCerradas(data.cerradas || []);
    } catch (e) { setError(e.message); } finally { setCargando(false); }
  }

  useEffect(() => { cargar(); }, []);

  function abrirVender(op) {
    setVender(op);
    setFechaVenta(new Date().toISOString().slice(0, 10));
    setPrecioVenta('');
    setComisionVenta(String(op.comision_compra ?? 6));
  }

  async function confirmarVenta() {
    if (!vender || !fechaVenta || !precioVenta) return;
    setEnviando(true);
    try {
      const res = await fetch('/api/admin/operaciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: vender.id, fechaVenta, precioVenta: Number(precioVenta), comisionVenta: Number(comisionVenta) })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      setVender(null); await cargar();
    } catch (e) { setError(e.message); } finally { setEnviando(false); }
  }

  async function ejecutarBackfill() {
    setBackfillEjecutando(true);
    setBackfillEstado({ mensaje: 'Iniciando…' });
    let totalSenales = 0, totalOperaciones = 0, totalArticulos = 0, totalErrores = 0;
    try {
      for (let offset = 0; offset < 90; offset += 10) {
        setBackfillEstado({ mensaje: `Procesando offset=${offset}…` });
        const r = await fetch(`/api/admin/backfill?desde=${backfillDesde}&hasta=${backfillHasta}&limit=10&offset=${offset}`, { credentials: 'include' });
        if (!r.ok) { setBackfillEstado({ mensaje: `Error HTTP ${r.status}` }); break; }
        const j = await r.json();
        totalSenales += j.totalSenales || 0; totalOperaciones += j.totalOperaciones || 0; totalArticulos += j.totalArticulos || 0;
        totalErrores += (j.resultados || []).filter((x) => !x.ok).length;
        setBackfillEstado({ mensaje: `offset=${offset}: ${j.totalSenales} señales, ${j.totalOperaciones} ops, ${j.totalArticulos} arts` });
        await new Promise((res) => setTimeout(res, 2000));
      }
      setBackfillEstado({ mensaje: `Terminado. ${totalSenales} señales, ${totalOperaciones} operaciones, ${totalArticulos} artículos, ${totalErrores} errores.`, completado: true });
      await cargar();
    } catch (e) { setBackfillEstado({ mensaje: 'Error: ' + e.message }); } finally { setBackfillEjecutando(false); }
  }

  async function ejecutarCronCompleto() {
    setCronEjecutando(true);
    setCronEstado({ mensaje: 'Iniciando cron completo…' });
    try {
      const total = 84;
      let offset = 0;
      let procesadas = 0, errores = 0, senales = 0, opsNuevas = 0, artsNuevos = 0, maxPost = 0;
      while (offset < total) {
        setCronEstado({ mensaje: `Procesando offset=${offset}…` });
        const r = await fetch(`/api/cron/diario?limit=10&offset=${offset}`, {
          headers: { 'Authorization': 'Bearer ' + (localStorage.getItem('cron_secret') || '') }
        });
        if (r.status === 401) {
          setCronEstado({ mensaje: 'Necesitas guardar el CRON_SECRET en el navegador. Pega abajo el valor y pulsa "Guardar".' });
          setCronEjecutando(false);
          return;
        }
        const j = await r.json();
        procesadas += j.procesadas || 0; errores += j.errores || 0; senales += j.senales || 0;
        opsNuevas += j.operacionesNuevas || 0; artsNuevos += j.articulosNuevos || 0; maxPost += j.maxPostActualizados || 0;
        setCronEstado({ mensaje: `offset=${offset}: ${j.procesadas} proc, ${j.senales} señales, ${j.operacionesNuevas} ops` });
        offset += 10;
        await new Promise((res) => setTimeout(res, 1500));
      }
      setCronEstado({ mensaje: `Terminado. ${procesadas} procesadas, ${errores} errores, ${senales} señales, ${opsNuevas} operaciones nuevas, ${artsNuevos} artículos, ${maxPost} máx. posterior`, completado: true });
      await cargar();
    } catch (e) { setCronEstado({ mensaje: 'Error: ' + e.message }); } finally { setCronEjecutando(false); }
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

        {error && <div style={{ padding: '12px', background: '#7f1d1d', color: '#fecaca', borderRadius: '6px', marginBottom: '16px', fontSize: '13px' }}>{error}</div>}

        {/* Cron completo */}
        <div style={{ marginBottom: '24px', padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 12px' }}>Ejecutar cron completo ahora</h2>
          <p style={{ fontSize: '12px', color: '#a0a0a0', margin: '0 0 12px' }}>
            Procesa todas las empresas (84) y actualiza tablas, señales, operaciones y artículos. Guarda tu CRON_SECRET en el navegador para que funcione:
          </p>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <input
              type="password"
              placeholder="CRON_SECRET"
              onBlur={(e) => { if (e.target.value) localStorage.setItem('cron_secret', e.target.value); }}
              style={{ flex: 1, minWidth: '200px', padding: '8px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }}
            />
            <button
              onClick={() => {
                const input = document.querySelector('input[placeholder="CRON_SECRET"]');
                if (input?.value) { localStorage.setItem('cron_secret', input.value); setCronEstado({ mensaje: 'Guardado.' }); }
              }}
              style={{ padding: '8px 14px', background: '#333', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
            >
              Guardar
            </button>
            <button
              onClick={ejecutarCronCompleto}
              disabled={cronEjecutando}
              style={{ padding: '8px 16px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 600, cursor: cronEjecutando ? 'wait' : 'pointer', opacity: cronEjecutando ? 0.6 : 1 }}
            >
              {cronEjecutando ? 'Ejecutando…' : 'Ejecutar cron completo'}
            </button>
          </div>
          {cronEstado && (
            <div style={{ fontSize: '12px', color: '#a0a0a0', background: '#0a0a0a', padding: '10px 12px', borderRadius: '4px', border: '1px solid #2a2a2a' }}>
              {cronEstado.mensaje}
            </div>
          )}
        </div>

        {/* Backfill */}
        <div style={{ marginBottom: '24px', padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 12px' }}>Backfill (relleno histórico)</h2>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '12px' }}>
            <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
              Desde <input type="date" value={backfillDesde} onChange={(e) => setBackfillDesde(e.target.value)} style={{ marginLeft: '6px', padding: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} />
            </label>
            <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
              Hasta <input type="date" value={backfillHasta} onChange={(e) => setBackfillHasta(e.target.value)} style={{ marginLeft: '6px', padding: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} />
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
              {backfillEstado.mensaje}
            </div>
          )}
        </div>

        <h2 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 12px' }}>Posiciones abiertas ({abiertas.length})</h2>
        {cargando ? <p style={{ color: '#707070', fontSize: '13px' }}>Cargando…</p> : abiertas.length === 0 ? <p style={{ color: '#707070', fontSize: '13px' }}>Sin posiciones abiertas.</p> : (
          <div style={{ overflowX: 'auto', marginBottom: '32px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
            <table style={styleTabla}>
              <thead><tr><th style={styleTh}>Empresa</th><th style={styleTh}>Fecha</th><th style={styleTh}>Entrada</th><th style={styleTh}>Acciones</th><th style={styleTh}>Máximo</th><th style={styleTh}>SMI ant.</th><th style={styleTh}>SMI act.</th><th style={styleTh}></th></tr></thead>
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
        {cerradas.length === 0 ? <p style={{ color: '#707070', fontSize: '13px' }}>Sin operaciones cerradas.</p> : (
          <div style={{ overflowX: 'auto', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
            <table style={styleTabla}>
              <thead><tr><th style={styleTh}>Empresa</th><th style={styleTh}>Compra</th><th style={styleTh}>Venta</th><th style={styleTh}>Resultado</th><th style={styleTh}>Rent. neta</th><th style={styleTh}>Máx.</th></tr></thead>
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
              <p style={{ fontSize: '12px', color: '#a0a0a0', margin: '0 0 16px' }}>Precio de entrada: {formatoPrecio(vender.precio_entrada)} · {vender.acciones} acciones</p>
              <div style={{ display: 'grid', gap: '10px', marginBottom: '16px' }}>
                <label style={{ fontSize: '12px', color: '#a0a0a0' }}>Fecha de venta <input type="date" value={fechaVenta} onChange={(e) => setFechaVenta(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '4px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} /></label>
                <label style={{ fontSize: '12px', color: '#a0a0a0' }}>Precio de venta (€) <input type="number" step="0.01" value={precioVenta} onChange={(e) => setPrecioVenta(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '4px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} /></label>
                <label style={{ fontSize: '12px', color: '#a0a0a0' }}>Comisión de venta (€) <input type="number" step="0.01" value={comisionVenta} onChange={(e) => setComisionVenta(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '4px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }} /></label>
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button style={styleBtnSec} onClick={() => setVender(null)} disabled={enviando}>Cancelar</button>
                <button style={styleBtn} onClick={confirmarVenta} disabled={enviando || !fechaVenta || !precioVenta}>{enviando ? '...' : 'Confirmar venta'}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
