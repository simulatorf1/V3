// components/Buscador.js
'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';

function construirSlug(ticker, nombre) {
  const nombreLimpio = (nombre || ticker)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${ticker.toLowerCase()}__${nombreLimpio}`;
}

export default function Buscador() {
  const [query, setQuery] = useState('');
  const [resultados, setResultados] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [buscado, setBuscado] = useState(false);
  const [creando, setCreando] = useState(false);
  const [mensajeCrear, setMensajeCrear] = useState(null);
  const timeoutRef = useRef(null);

  // Debounce: buscar 250ms después de que el usuario deje de teclear
  useEffect(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setMensajeCrear(null);

    const q = query.trim();
    if (q.length < 1) {
      setResultados([]);
      setBuscado(false);
      setCargando(false);
      return;
    }

    setCargando(true);
    timeoutRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/buscar?q=${encodeURIComponent(q)}`);
        const json = await res.json();
        setResultados(json.resultados || []);
        setBuscado(true);
      } catch (err) {
        console.error(err);
        setResultados([]);
        setBuscado(true);
      }
      setCargando(false);
    }, 250);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [query]);

  async function crearEmpresa() {
    const t = query.trim().toUpperCase();
    if (!t) return;
    setCreando(true);
    setMensajeCrear(null);
    try {
      const res = await fetch(`/api/generar/${encodeURIComponent(t)}`);
      const json = await res.json();
      if (!res.ok) {
        setMensajeCrear({ tipo: 'error', texto: json.error || 'No se pudo crear la empresa' });
      } else {
        setMensajeCrear({ tipo: 'ok', texto: `Empresa ${json.empresa?.ticker || t} creada. Los datos se actualizarán en el próximo ciclo diario.` });
        // Limpiar búsqueda y refrescar resultados
        setQuery('');
      }
    } catch (e) {
      setMensajeCrear({ tipo: 'error', texto: e.message || 'Error de red' });
    } finally {
      setCreando(false);
    }
  }

  const pareceTicker = /^[A-Z0-9.\-]{2,10}$/.test(query.trim().toUpperCase());
  const sinResultados = buscado && !cargando && resultados.length === 0 && query.trim().length > 0;

  return (
    <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '8px', padding: '12px' }}>
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Busca una empresa o ticker… (ej: Inditex, ITX, SAN)"
        autoFocus
        style={{
          width: '100%',
          padding: '12px 14px',
          fontSize: '15px',
          border: '1px solid #3a3a3a',
          background: '#0a0a0a',
          color: '#f5f5f5',
          borderRadius: '6px',
          outline: 'none',
          boxSizing: 'border-box'
        }}
      />

      {cargando && (
        <p style={{ color: '#a0a0a0', marginTop: '10px', fontSize: '12px', margin: '10px 0 0' }}>Buscando…</p>
      )}

      {mensajeCrear && (
        <div style={{
          marginTop: '10px',
          padding: '10px 12px',
          background: mensajeCrear.tipo === 'ok' ? '#14532d' : '#7f1d1d',
          color: mensajeCrear.tipo === 'ok' ? '#bbf7d0' : '#fecaca',
          borderRadius: '6px',
          fontSize: '12px'
        }}>
          {mensajeCrear.texto}
        </div>
      )}

      {resultados.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
          {resultados.map((r) => (
            <li key={r.ticker} style={{ borderBottom: '1px solid #2a2a2a', padding: '10px 0' }}>
              <Link
                href={`/analisis/${construirSlug(r.ticker, r.nombre)}`}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textDecoration: 'none', color: '#f5f5f5', fontSize: '13px', gap: '12px' }}
              >
                <span>
                  <strong>{r.nombre || r.ticker}</strong>
                  <span style={{ color: '#a0a0a0' }}> ({r.ticker})</span>
                  {r.mercado && <span style={{ color: '#707070' }}> · {r.mercado}</span>}
                </span>
                {r.tipo && <span style={{ background: '#2a2a2a', color: '#a0a0a0', padding: '2px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 600 }}>{r.tipo}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {sinResultados && (
        <div style={{ marginTop: '12px', padding: '12px', background: '#0a0a0a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
          <p style={{ color: '#a0a0a0', fontSize: '12px', margin: '0 0 8px' }}>
            No se encontraron resultados para «{query}».
          </p>
          {pareceTicker ? (
            <>
              <p style={{ color: '#707070', fontSize: '11px', margin: '0 0 8px' }}>
                Si «{query.toUpperCase()}» es un ticker válido, puedes añadirlo al sistema. Se procesará en el próximo ciclo diario.
              </p>
              <button
                onClick={crearEmpresa}
                disabled={creando}
                style={{ padding: '8px 14px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: creando ? 'wait' : 'pointer', opacity: creando ? 0.6 : 1 }}
              >
                {creando ? 'Creando…' : `Añadir ${query.toUpperCase()}`}
              </button>
            </>
          ) : (
            <p style={{ color: '#707070', fontSize: '11px', margin: 0 }}>
              Prueba con otro nombre o escribe el ticker exacto (por ejemplo SAN, ITX, BBVA).
            </p>
          )}
        </div>
      )}
    </div>
  );
}
