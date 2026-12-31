// components/FavoritosLoader.js
'use client';

import { useEffect, useState } from 'react';

export default function FavoritosLoader({ tickers, children }) {
  const [favoritos, setFavoritos] = useState(null);
  const [email, setEmail] = useState(null);

  useEffect(() => {
    try {
      const e = localStorage.getItem('equaty_email');
      if (!e) { setFavoritos([]); return; }
      setEmail(e);
      fetch(`/api/favoritos/estado-multiple?email=${encodeURIComponent(e)}`)
        .then((r) => r.json())
        .then((d) => setFavoritos(d.favoritos || []))
        .catch(() => setFavoritos([]));
    } catch (e) { setFavoritos([]); }
  }, []);

  if (favoritos === null) {
    return children({ favoritos: [], cargando: true, email });
  }

  return children({ favoritos, cargando: false, email });
}
