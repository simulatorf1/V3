// app/favoritos/page.js
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const cardStyle = { padding: '12px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' };

export default function PaginaFavoritos() {
  const [favoritos, setFavoritos] = useState([]);
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('equaty_favoritos') || localStorage.getItem('v3_favoritos') || '[]';
      const lista = JSON.parse(raw);
      if (Array.isArray(lista)) setFavoritos(lista);
    } catch (e) {
      setFavoritos([]);
    }
    setCargado(true);
  }, []);

  function quitarFavorito(ticker) {
    const nuevos = favoritos.filter((f) => (f.ticker || f) !== ticker);
    setFavoritos(nuevos);
    try {
      localStorage.setItem('equaty_favoritos', JSON.stringify(nuevos));
      localStorage.setItem('v3_favoritos', JSON.stringify(nuevos));
    } catch (e) {}
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <h1 style={{ fontSize: '22px', fontWeight: 800, margin: '0 0 4px', color: '#f5f5f5' }}>Mis favoritos</h1>
      <p style={{ color: '#a0a0a0', fontSize: '13px', margin: '0 0 24px' }}>
        Empresas que has marcado como favoritas. Se guardan en tu navegador.
      </p>

      {!cargado ? (
        <div style={cardStyle}>
          <p style={{ fontSize: '13px', color: '#707070', margin: 0 }}>Cargando…</p>
        </div>
      ) : favoritos.length === 0 ? (
        <div style={cardStyle}>
          <p style={{ fontSize: '13px', color: '#a0a0a0', margin: '0 0 8px' }}>
            No tienes empresas favoritas todavía.
          </p>
          <p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>
            Añade empresas desde su ficha pulsando el botón de favorito.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '6px' }}>
          {favoritos.map((f) => {
            const ticker = (f.ticker || f || '').toString();
            const nombre = f.nombre || ticker;
            const slug = `${ticker.toLowerCase()}`;
            return (
              <div key={ticker} style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <Link href={`/analisis/${slug}`} style={{ color: '#f5f5f5', textDecoration: 'none', fontWeight: 600, fontSize: '14px' }}>
                  {nombre} <span style={{ color: '#a0a0a0', fontWeight: 400 }}>({ticker})</span>
                </Link>
                <button
                  onClick={() => quitarFavorito(ticker)}
                  style={{ padding: '4px 10px', background: '#333', color: '#f5f5f5', border: '1px solid #3a3a3a', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}
                >
                  Quitar
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ marginTop: '24px' }}>
        <Link href="/" style={{ color: '#a0a0a0', fontSize: '13px', textDecoration: 'none' }}>← Volver a la portada</Link>
      </div>
    </div>
  );
}
