// app/suscripciones/page.js
'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

function SuscripcionesContenido() {
  const searchParams = useSearchParams();
  const estado = searchParams?.get('estado');
  const [email, setEmail] = useState('');
  const [frecuencia, setFrecuencia] = useState('diario');
  const [mensaje, setMensaje] = useState(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (estado === 'confirmado') setMensaje('✅ Suscripción confirmada. Ya recibirás los avisos.');
    else if (estado === 'baja') setMensaje('Has sido dado de baja correctamente.');
    else if (estado === 'invalido' || estado === 'error') setMensaje('❌ El enlace no es válido o ha expirado.');
  }, [estado]);

  async function suscribir(e) {
    e.preventDefault();
    setEnviando(true);
    setMensaje(null);
    try {
      const r = await fetch('/api/suscripciones/crear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, frecuencia })
      });
      const d = await r.json();
      if (r.ok) {
        setMensaje('✅ Te hemos enviado un correo de confirmación. Revisa tu bandeja de entrada y pulsa el enlace.');
        setEmail('');
      } else setMensaje(d.error || 'Error');
    } catch (err) { setMensaje('Error de red'); }
    setEnviando(false);
  }

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 8px', color: '#f5f5f5' }}>Suscripciones</h1>
      <p style={{ color: '#a0a0a0', fontSize: '13px', margin: '0 0 24px', lineHeight: 1.6 }}>
        Recibe un resumen de las operaciones de Equaty por correo. Solo documentamos nuestras propias operaciones: no es una recomendación de inversión.
      </p>
      <form onSubmit={suscribir} style={{ padding: '20px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
        <label style={{ display: 'block', fontSize: '12px', color: '#a0a0a0', marginBottom: '6px' }}>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="tu@email.com" style={{ width: '100%', padding: '10px', marginTop: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5', boxSizing: 'border-box' }} />
        </label>
        <label style={{ display: 'block', fontSize: '12px', color: '#a0a0a0', marginBottom: '12px' }}>
          Frecuencia
          <select value={frecuencia} onChange={(e) => setFrecuencia(e.target.value)} style={{ width: '100%', padding: '10px', marginTop: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5', boxSizing: 'border-box' }}>
            <option value="diario">Diario</option>
            <option value="semanal">Semanal</option>
          </select>
        </label>
        <button type="submit" disabled={enviando} style={{ width: '100%', padding: '10px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '14px', fontWeight: 600, cursor: enviando ? 'wait' : 'pointer' }}>{enviando ? 'Enviando…' : 'Suscribirme'}</button>
        {mensaje && <p style={{ marginTop: '12px', fontSize: '12px', color: mensaje.startsWith('✅') ? '#22c55e' : '#ef4444', lineHeight: 1.5 }}>{mensaje}</p>}
      </form>
    </div>
  );
}

export default function SuscripcionesPage() {
  return (
    <Suspense fallback={<div style={{ padding: '60px 16px', textAlign: 'center', color: '#a0a0a0' }}>Cargando…</div>}>
      <SuscripcionesContenido />
    </Suspense>
  );
}
