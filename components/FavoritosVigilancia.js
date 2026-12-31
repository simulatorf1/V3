// components/FavoritosVigilancia.js
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import EstrellaFavorito from './EstrellaFavorito';

export default function FavoritosVigilancia({ empresas }) {
  const [favoritos, setFavoritos] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    try {
      const email = localStorage.getItem('equaty_email');
      if (!email) { setCargando(false); return; }
      fetch(`/api/favoritos/estado-multiple?email=${encodeURIComponent(email)}`)
        .then((r) => r.json())
        .then((d) => { setFavoritos(d.favoritos || []); setCargando(false); })
        .catch(() => setCargando(false));
    } catch (e) { setCargando(false); }
  }, []);

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
      {empresas.map((v) => (
        <div key={v.ticker} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Link href={`/analisis/${v.ticker.toLowerCase()}`}
            style={{ padding: '8px 14px', background: '#1a1a1a', border: '1px solid #3a3a3a', borderRadius: '999px', color: '#f5f5f5', textDecoration: 'none', fontSize: '13px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            {v.nombre}
            <span style={{ fontSize: '11px', color: '#eab308', fontWeight: 700 }}>{v.smiActual?.toFixed(1)}</span>
          </Link>
          {!cargando && (
            <EstrellaFavorito
              ticker={v.ticker}
              nombre={v.nombre}
              esFavoritoInicial={favoritos.includes(v.ticker)}
            />
          )}
        </div>
      ))}
    </div>
  );
}
