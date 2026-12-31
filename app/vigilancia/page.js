// app/vigilancia/page.js
import Link from 'next/link';
import { supabaseAdmin } from '../../lib/supabaseAdmin';
import EstrellaFavorito from '../../components/EstrellaFavorito';

export const revalidate = 300;

export default async function VigilanciaPage() {
  const { data: paginas } = await supabaseAdmin
    .from('paginas')
    .select('ticker, smi_actual, smi_ultimos_3, precio_actual, actualizado_at')
    .lt('smi_actual', -30)
    .order('smi_actual', { ascending: true })
    .limit(50);

  const { data: empresas } = await supabaseAdmin.from('empresas').select('ticker, nombre');
  const mapa = {};
  for (const e of empresas || []) mapa[e.ticker] = e.nombre;

  const { data: abiertas } = await supabaseAdmin.from('operaciones').select('ticker').eq('estado', 'abierta');
  const tickersEnCartera = new Set((abiertas || []).map((o) => o.ticker));

  const items = (paginas || [])
    .filter((p) => !tickersEnCartera.has(p.ticker))
    .map((p) => ({
      ticker: p.ticker,
      nombre: mapa[p.ticker] || p.ticker,
      smiActual: p.smi_actual,
      precio: p.precio_actual
    }));

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 8px', color: '#f5f5f5' }}>En vigilancia</h1>
      <p style={{ color: '#a0a0a0', fontSize: '13px', margin: '0 0 24px', lineHeight: 1.6 }}>
        Empresas con el SMI cerca de -40. Estamos siguiendo su evolución porque la entrada podría producirse muy pronto si el indicador gira al alza. No es una recomendación: solo documentamos lo que estamos vigilando.
      </p>
      {items.length === 0 ? (
        <p style={{ color: '#707070' }}>Sin empresas en vigilancia ahora mismo.</p>
      ) : (
        <div style={{ display: 'grid', gap: '8px', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {items.map((v) => (
            <div key={v.ticker} style={{ padding: '12px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <Link href={`/analisis/${v.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', textDecoration: 'none', fontWeight: 600, fontSize: '14px' }}>{v.nombre}</Link>
                <div style={{ fontSize: '11px', color: '#707070' }}>{v.ticker} · SMI {v.smiActual?.toFixed(2)}</div>
              </div>
              <EstrellaFavorito ticker={v.ticker} nombre={v.nombre} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
