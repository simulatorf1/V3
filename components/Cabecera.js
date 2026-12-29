'use client';

import Link from 'next/link';
import { useState } from 'react';

export default function Cabecera() {
  const [menuAbierto, setMenuAbierto] = useState(false);

  const enlaces = [
    { href: '/hoy', texto: 'Hoy' },
    { href: '/empresas', texto: 'Empresas' },
    { href: '/sectores', texto: 'Sectores' },
    { href: '/noticias', texto: 'Noticias' },
    { href: '/metodologia', texto: 'Metodología' }
  ];

  return (
    <header className="v3-header">
      <div className="v3-header-inner">
        <Link href="/" className="v3-logo">
          Equaty
        </Link>

        <form action="/buscar" method="GET" className="v3-header-buscar">
          <input
            type="text"
            name="q"
            placeholder="Busca una empresa o ticker…"
            aria-label="Buscar empresa"
          />
        </form>

        <nav className="v3-menu-desktop">
          {enlaces.map((e) => (
            <Link key={e.href} href={e.href}>
              {e.texto}
            </Link>
          ))}
        </nav>

        <a
          href="https://x.com/Equaty_web"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            marginLeft: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            background: '#000',
            color: '#fff',
            border: '1px solid #2a2a2a',
            borderRadius: '6px',
            fontSize: '13px',
            fontWeight: 600,
            textDecoration: 'none',
            whiteSpace: 'nowrap'
          }}
        >
          𝕏 Síguenos
        </a>

        <button
          onClick={() => setMenuAbierto(!menuAbierto)}
          className="v3-menu-boton"
          aria-label="Abrir menú"
          style={{
            marginLeft: '8px',
            background: '#1a1a1a',
            color: '#f5f5f5',
            border: '1px solid #2a2a2a',
            borderRadius: '4px',
            padding: '6px 10px',
            cursor: 'pointer'
          }}
        >
          ☰
        </button>
      </div>

      {menuAbierto && (
        <nav
          className="v3-menu-movil"
          style={{
            background: '#1a1a1a',
            borderTop: '1px solid #2a2a2a'
          }}
        >
          {enlaces.map((e) => (
            <Link
              key={e.href}
              href={e.href}
              onClick={() => setMenuAbierto(false)}
              style={{ color: '#f5f5f5' }}
            >
              {e.texto}
            </Link>
          ))}
          <a
            href="https://x.com/Equaty_web"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMenuAbierto(false)}
            style={{ color: '#f5f5f5', fontWeight: 600, textDecoration: 'none' }}
          >
            𝕏 Síguenos
          </a>
        </nav>
      )}
    </header>
  );
}
