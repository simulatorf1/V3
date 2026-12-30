'use client';

import { useEffect, useState } from 'react';

export default function EstrellaFavorito({ ticker, nombre }) {
  const [email, setEmail] = useState(null);
  const [esFav, setEsFav] = useState(false);
  const [cargado, setCargado] = useState(false);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => {
    try {
      const e = localStorage.getItem('equaty_email');
      if (e) {
        setEmail(e);
        fetch(`/api/favoritos/estado?email=${encodeURIComponent(e)}&ticker=${encodeURIComponent(ticker)}`)
          .then((r) => r.json())
          .then((d) => { setEsFav(!!d.esFavorito); setCargado(true); })
          .catch(() => setCargado(true));
      } else {
        setCargado(true);
      }
    } catch (e) { setCargado(true); }
  }, [ticker]);

  async function toggle() {
    if (!email) { setMostrarForm(true); return; }
    setEnviando(true);
    try {
      const res = await fetch('/api/favoritos/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, ticker })
      });
      const d = await res.json();
      setEsFav(!!d.esFavorito);
    } catch (e) { setMensaje('Error de red'); }
    setEnviando(false);
  }

  async function guardarEmail(e) {
    e.preventDefault();
    if (!emailInput || !emailInput.includes('@')) { setMensaje('Email inválido'); return; }
    setEnviando(true);
    try {
      const res = await fetch('/api/favoritos/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.trim().toLowerCase(), ticker })
      });
      if (res.ok) {
        localStorage.setItem('equaty_email', emailInput.trim().toLowerCase());
        setEmail(emailInput.trim().toLowerCase());
        setEsFav(true);
        setMostrarForm(false);
        setMensaje('Guardado. Revisa tu correo para confirmar la suscripción.');
      }
    } catch (err) { setMensaje('Error de red'); }
    setEnviando(false);
  }

  if (!cargado) return <span style={{ opacity: 0.3 }}>⭐</span>;

  return (
    <>
      <button onClick={toggle} disabled={enviando} aria-label={esFav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
        style={{ background: 'none', border: '1px solid #3a3a3a', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer', fontSize: '14px', color: esFav ? '#eab308' : '#a0a0a0', opacity: enviando ? 0.5 : 1 }}>
        {esFav ? '★' : '☆'}
      </button>
      {mostrarForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 100 }}>
          <form onSubmit={guardarEmail} style={{ background: '#1a1a1a', border: '1px solid #3a3a3a', borderRadius: '8px', padding: '20px', maxWidth: '360px', width: '100%' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '15px', color: '#f5f5f5' }}>Guardar {nombre || ticker} en favoritos</h3>
            <p style={{ fontSize: '12px', color: '#a0a0a0', margin: '0 0 12px' }}>
              Te pedimos un email para guardar tus favoritos y avisarte cuando compremos o vendamos esta empresa. Puedes darte de baja en cualquier momento.
            </p>
            <input type="email" placeholder="tu@email.com" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} autoFocus required style={{ width: '100%', padding: '8px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5', marginBottom: '10px', boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setMostrarForm(false)} style={{ padding: '6px 12px', background: '#333', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '12px', cursor: 'pointer' }}>Cancelar</button>
              <button type="submit" disabled={enviando} style={{ padding: '6px 12px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 600, cursor: enviando ? 'wait' : 'pointer' }}>{enviando ? '...' : 'Guardar'}</button>
            </div>
          </form>
        </div>
      )}
      {mensaje && <span style={{ fontSize: '11px', color: '#22c55e', marginLeft: '8px' }}>{mensaje}</span>}
    </>
  );
}
