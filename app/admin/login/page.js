// app/admin/login/page.js
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminLoginPage() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const router = useRouter();

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Error de autenticación');
        return;
      }
      router.push('/admin');
      router.refresh();
    } catch (err) {
      setError(err.message || 'Error de red');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0a', color: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <form onSubmit={onSubmit} style={{ width: '100%', maxWidth: '360px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '8px', padding: '24px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 800, margin: '0 0 4px', color: '#f5f5f5' }}>Administración</h1>
        <p style={{ fontSize: '12px', color: '#a0a0a0', margin: '0 0 20px' }}>EL 3% · Acceso privado</p>

        <label style={{ display: 'block', fontSize: '12px', color: '#a0a0a0', marginBottom: '6px' }}>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            autoComplete="current-password"
            style={{ width: '100%', padding: '10px', marginTop: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5', fontSize: '14px', boxSizing: 'border-box' }}
          />
        </label>

        {error && (
          <div style={{ marginTop: '12px', padding: '10px', background: '#7f1d1d', color: '#fecaca', borderRadius: '4px', fontSize: '12px' }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={enviando || !password}
          style={{ marginTop: '16px', width: '100%', padding: '10px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '14px', fontWeight: 600, cursor: enviando ? 'wait' : 'pointer', opacity: enviando || !password ? 0.6 : 1 }}
        >
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
