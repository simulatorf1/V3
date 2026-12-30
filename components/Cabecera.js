'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Cabecera() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [q, setQ] = useState('');
  const router = useRouter();

  const enlaces = [
    { href: '/posiciones', texto: 'Histórico' },
    { href: '/favoritos', texto: 'Favoritos' },
    { href: '/metodologia', texto: 'Metodología' }
  ];

  function buscar(e) {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    router.push(`/buscar?q=${encodeURIComponent(term)}`);
  }

  return (
    <header className="v3-header">
      <div className="v3-header-inner">
        <Link href="/" className="v3-logo">Equaty</Link>

        <form onSubmit={buscar} className="v3-header-buscar">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Busca una empresa o ticker…"
            aria-label="Buscar empresa"
          />
        </form>

        <nav className="v3-menu-desktop">
          {enlaces.map((e) => (
            <Link key={e.href} href={e.href}>{e.texto}</Link>
          ))}
          <a href="https://x.com/Equaty_web" target="_blank" rel="noopener noreferrer"
             style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', background: '#000', color: '#fff', border: '1px solid #2a2a2a', borderRadius: '6px', fontSize: '13px', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}>
            𝕏
          </a>
        </nav>

        <button
          onClick={() => setMenuAbierto(!menuAbierto)}
          className="v3-menu-boton"
          aria-label="Abrir menú"
        >
          ☰
        </button>
      </div>

      <nav className={`v3-menu-movil ${menuAbierto ? 'visible' : ''}`}>
        {enlaces.map((e) => (
          <Link key={e.href} href={e.href} onClick={() => setMenuAbierto(false)}>
            {e.texto}
          </Link>
        ))}
        <a href="https://x.com/Equaty_web" target="_blank" rel="noopener noreferrer" onClick={() => setMenuAbierto(false)}>
          𝕏 Síguenos
        </a>
      </nav>
    </header>
  );
}
