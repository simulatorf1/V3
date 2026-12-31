// components/EstrellaFicha.js
'use client';

import { useEffect, useState } from 'react';
import EstrellaFavorito from './EstrellaFavorito';

export default function EstrellaFicha({ ticker, nombre }) {
  const [esFavorito, setEsFavorito] = useState(false);
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    try {
      const email = localStorage.getItem('equaty_email');
      if (!email) { setCargado(true); return; }
      fetch(`/api/favoritos/estado-multiple?email=${encodeURIComponent(email)}`)
        .then((r) => r.json())
        .then((d) => { setEsFavorito((d.favoritos || []).includes(ticker)); setCargado(true); })
        .catch(() => setCargado(true));
    } catch (e) { setCargado(true); }
  }, [ticker]);

  if (!cargado) return null;

  return (
    <EstrellaFavorito
      ticker={ticker}
      nombre={nombre}
      esFavoritoInicial={esFavorito}
    />
  );
}
