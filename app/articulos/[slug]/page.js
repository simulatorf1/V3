// app/articulos/[slug]/page.js

import Link from 'next/link';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

export const revalidate = 600;

const BASE_URL = 'https://equaty.es';

function fechaMadrid(fecha) {
  if (!fecha) return '';
  return new Date(fecha).toLocaleString('es-ES', {
    timeZone: 'Europe/Madrid',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

// Renderiza un contenido markdown muy básico: encabezados, listas, párrafos, negritas, citas.
function renderContenido(texto) {
  if (!texto) return null;
  const lineas = texto.split('\n');
  const bloques = [];
  let lista = null;

  const renderInline = (str) => {
    const partes = str.split(/(\*\*[^*]+\*\*)/g);
    return partes.map((p, i) => {
      if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
      return <span key={i}>{p}</span>;
    });
  };

  const cerrarLista = () => {
    if (lista) {
      bloques.push(<ul key={'ul-' + bloques.length} style={{ margin: '8px 0 16px', paddingLeft: '20px', color: '#ccc', fontSize: '14px', lineHeight: 1.7 }}>{lista}</ul>);
      lista = null;
    }
  };

  lineas.forEach((linea, idx) => {
    const l = linea.trim();
    if (l.startsWith('## ')) {
      cerrarLista();
      bloques.push(<h2 key={'h2-' + idx} style={{ fontSize: '18px', fontWeight: 700, margin: '24px 0 10px', color: '#f5f5f5' }}>{l.slice(3)}</h2>);
    } else if (l.startsWith('### ')) {
      cerrarLista();
      bloques.push(<h3 key={'h3-' + idx} style={{ fontSize: '15px', fontWeight: 700, margin: '18px 0 8px', color: '#f5f5f5' }}>{l.slice(4)}</h3>);
    } else if (l.startsWith('- ')) {
      if (!lista) lista = [];
      lista.push(<li key={'li-' + idx} style={{ marginBottom: '4px' }}>{renderInline(l.slice(2))}</li>);
    } else if (l.startsWith('> ')) {
      cerrarLista();
      bloques.push(<blockquote key={'bq-' + idx} style={{ margin: '16px 0', padding: '10px 14px', borderLeft: '3px solid #444', color: '#888', fontSize: '13px', fontStyle: 'italic' }}>{renderInline(l.slice(2))}</blockquote>);
    } else if (l === '') {
      cerrarLista();
    } else {
      cerrarLista();
      bloques.push(<p key={'p-' + idx} style={{ margin: '0 0 14px', color: '#ccc', fontSize: '14px', lineHeight: 1.7 }}>{renderInline(l)}</p>);
    }
  });

  cerrarLista();
  return bloques;
}

async function generateMetadata({ params }) {
  const slug = params.slug;
  const { data: art } = await supabaseAdmin
    .from('articulos')
    .select('titulo, resumen, ticker, publicado_at')
    .eq('slug', slug)
    .maybeSingle();

  if (!art) return { title: 'Artículo no encontrado' };

  const canonical = `${BASE_URL}/articulos/${slug}`;
  const desc = art.resumen || art.titulo;

  return {
    title: `${art.titulo} | Equaty`,
    description: desc,
    alternates: { canonical },
    openGraph: {
      title: art.titulo,
      description: desc,
      url: canonical,
      siteName: 'Equaty',
      type: 'article',
      locale: 'es_ES',
      publishedTime: art.publicado_at
    },
    twitter: {
      card: 'summary_large_image',
      title: art.titulo,
      description: desc
    }
  };
}

export default async function PaginaArticulo({ params }) {
  const slug = params.slug;

  const { data: art } = await supabaseAdmin
    .from('articulos')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (!art) {
    return (
      <div style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center', padding: '80px 16px' }}>
        <h1>Artículo no encontrado</h1>
        <p style={{ color: '#888' }}>El artículo que buscas no existe o ha sido retirado.</p>
        <Link href="/" style={{ color: '#2563eb' }}>← Volver a la portada</Link>
      </div>
    );
  }

  const canonical = `${BASE_URL}/articulos/${slug}`;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: art.titulo,
    description: art.resumen || art.titulo,
    datePublished: art.publicado_at,
    dateModified: art.actualizado_at || art.publicado_at,
    author: { '@type': 'Organization', name: 'Equaty' },
    publisher: { '@type': 'Organization', name: 'Equaty' },
    mainEntityOfPage: canonical
  };

  return (
    <div style={{ maxWidth: '760px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <link rel="canonical" href={canonical} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      <nav style={{ color: '#888', fontSize: '12px', marginBottom: '16px' }}>
        <Link href="/" style={{ color: '#888' }}>Inicio</Link>
        {' · '}
        <Link href={`/analisis/${art.ticker.toLowerCase()}`} style={{ color: '#888' }}>{art.ticker}</Link>
        {' · '}
        <span style={{ color: '#e5e5e5' }}>Artículo</span>
      </nav>

      <div style={{ fontSize: '11px', color: '#666', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '6px' }}>
        {art.tipo === 'entrada' ? 'Registro de entrada' : art.tipo === 'cierre' ? 'Registro de cierre' : art.tipo}
        {' · '}
        {fechaMadrid(art.publicado_at)}
      </div>

      <h1 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 16px', color: '#f5f5f5', lineHeight: 1.25 }}>
        {art.titulo}
      </h1>

      {art.resumen && (
        <p style={{ fontSize: '15px', color: '#aaa', margin: '0 0 24px', lineHeight: 1.6 }}>
          {art.resumen}
        </p>
      )}

      <article>
        {renderContenido(art.contenido)}
      </article>

      <hr style={{ border: 'none', borderTop: '1px solid #222', margin: '32px 0 16px' }} />

      <div style={{ fontSize: '12px', color: '#666', lineHeight: 1.6 }}>
        <p style={{ margin: '0 0 8px' }}>
          Este artículo documenta una operación registrada automáticamente por la estrategia EL 3% sobre datos diarios cerrados. No constituye una recomendación de inversión.
        </p>
        <p style={{ margin: 0 }}>
          <Link href={`/analisis/${art.ticker.toLowerCase()}`} style={{ color: '#888' }}>Ver ficha de {art.ticker}</Link>
          {' · '}
          <Link href="/metodologia" style={{ color: '#888' }}>Metodología</Link>
        </p>
      </div>
    </div>
  );
}
