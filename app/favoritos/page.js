// app/favoritos/page.js
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function FavoritosPage() {
  const [email, setEmail] = useState(null);
  const [emailInput, setEmailInput] = useState('');
  const [favoritos, setFavoritos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => {
    const e = localStorage.getItem('equaty_email');
    if (e) { setEmail(e); cargar(e); } else { setCargando(false); }
  }, []);

  async function cargar(e) {
    setCargando(true);
    try {
      const r = await fetch(`/api/favoritos/lista?email=${encodeURIComponent(e)}`);
      const d = await r.json();
      setFavoritos(d.favoritos || []);
    } catch (err) { setMensaje('Error cargando favoritos'); }
    setCargando(false);
  }

  async function guardarEmail(ev) {
    ev.preventDefault();
    if (!emailInput.includes('@')) return;
    const e = emailInput.trim().toLowerCase();
    localStorage.setItem('equaty_email', e);
    setEmail(e);
    cargar(e);
  }

  async function quitar(ticker) {
    if (!email) return;
    await fetch('/api/favoritos/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, ticker })
    });
    cargar(email);
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 8px', color: '#f5f5f5' }}>Mis favoritos</h1>
      <p style={{ color: '#a0a0a0', fontSize: '13px', margin: '0 0 24px' }}>
        Empresas que sigues de cerca. Recibirás avisos cuando compremos o vendamos cualquiera de ellas.
      </p>

      {!email && (
        <form onSubmit={guardarEmail} style={{ padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px', marginBottom: '24px' }}>
          <p style={{ fontSize: '13px', color: '#a0a0a0', margin: '0 0 12px' }}>Introduce tu email para ver tus favoritos y recibir avisos:</p>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input type="email" placeholder="tu@email.com" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} required style={{ flex: 1, padding: '8px 12px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '6px', color: '#f5f5f5' }} />
            <button type="submit" style={{ padding: '8px 16px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>Cargar favoritos</button>
          </div>
        </form>
      )}

      {email && (
        <>
          <div style={{ marginBottom: '12px', fontSize: '12px', color: '#a0a0a0' }}>
            Sesión: <strong style={{ color: '#f5f5f5' }}>{email}</strong>{' '}
            <button onClick={() => { localStorage.removeItem('equaty_email'); setEmail(null); setFavoritos([]); }} style={{ marginLeft: '8px', background: 'none', border: 'none', color: '#60a5fa', cursor: 'pointer', fontSize: '12px' }}>cambiar</button>
          </div>
          {cargando ? (
            <p style={{ color: '#707070' }}>Cargando…</p>
          ) : favoritos.length === 0 ? (
            <div style={{ padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
              <p style={{ color: '#a0a0a0', fontSize: '13px', margin: 0 }}>No tienes favoritos todavía. Añádelos desde la portada (sección En vigilancia) o desde la ficha de cada empresa.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {favoritos.map((f) => (
                <div key={f.ticker} style={{ padding: '12px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <Link href={`/analisis/${f.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', fontWeight: 600, fontSize: '14px', textDecoration: 'none' }}>{f.nombre || f.ticker}</Link>
                    <div style={{ fontSize: '11px', color: '#707070' }}>{f.ticker} · SMI {f.smiActual?.toFixed(2) || '—'} · {f.estado || '—'}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {f.enCartera && <span style={{ padding: '4px 8px', background: '#14532d', color: '#bbf7d0', borderRadius: '4px', fontSize: '10px', fontWeight: 700 }}>En cartera</span>}
                    <button onClick={() => quitar(f.ticker)} style={{ padding: '4px 10px', background: '#333', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}>Quitar</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {mensaje && <p style={{ marginTop: '12px', color: '#ef4444', fontSize: '12px' }}>{mensaje}</p>}
    </div>
  );
}
