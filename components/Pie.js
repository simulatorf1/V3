import Link from 'next/link';

export default function Pie() {
  const enlaces = [
    { href: '/metodologia', texto: 'Metodología' },
    { href: '/fuentes', texto: 'Fuentes' },
    { href: '/aviso-legal', texto: 'Aviso Legal' },
    { href: '/privacidad', texto: 'Política de Privacidad' },
    { href: '/cookies', texto: 'Política de Cookies' },
    { href: '/terminos', texto: 'Términos y Condiciones' },
    { href: '/contacto', texto: 'Contacto' }
  ];

  return (
    <footer className="v3-footer">
      <div className="v3-footer-inner">
        {/* Bloque X */}
        <div
          style={{
            background: '#1a1a1a',
            border: '1px solid #2a2a2a',
            borderRadius: '6px',
            padding: '16px 20px',
            marginBottom: '28px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap'
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '2px', color: '#f5f5f5' }}>
              Síguenos en X
            </div>
            <div style={{ color: '#a0a0a0', fontSize: '13px' }}>
              Datos y estadísticas en{' '}
              <strong style={{ color: '#60a5fa' }}>@Equaty_web</strong>
            </div>
          </div>
          <a
            href="https://x.com/Equaty_web"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              background: '#000',
              color: '#fff',
              border: '1px solid #2a2a2a',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: 600,
              textDecoration: 'none',
              whiteSpace: 'nowrap'
            }}
          >
            𝕏 Seguir
          </a>
        </div>

        <div className="v3-footer-links">
          {enlaces.map((e) => (
            <Link key={e.href} href={e.href}>
              {e.texto}
            </Link>
          ))}
        </div>

        <p
          style={{
            textAlign: 'center',
            lineHeight: '1.6',
            fontSize: '12px',
            color: '#707070',
            margin: 0
          }}
        >
          Contenido estadístico e informativo basado en datos históricos. No constituye
          asesoramiento financiero, recomendación de inversión, oferta ni solicitud de compra o
          venta de instrumentos financieros. La evolución pasada no garantiza resultados futuros.
        </p>
      </div>
    </footer>
  );
}
