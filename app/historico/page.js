// app/historico/page.js
import Link from 'next/link';
import { supabaseAdmin } from '../../lib/supabaseAdmin';

export const revalidate = 600;

function formatoPrecio(n) { if (n === null || n === undefined) return '—'; return Number(n).toFixed(2) + ' €'; }
function formatoPct(n) { if (n === null || n === undefined) return '—'; const s = n >= 0 ? '+' : ''; return `${s}${Number(n).toFixed(2)}%`; }

const cardStyle = { padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' };
const seccionTitle = { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' };

export default async function HistoricoPage({ searchParams }) {
  const filtroEmpresa = (searchParams?.empresa || '').toUpperCase();
  const filtroAnio = searchParams?.anio || '';
  const filtroMes = searchParams?.mes || '';
  const filtroResultado = searchParams?.resultado || '';

  const { data: cerradas } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('estado', 'cerrada')
    .order('fecha_venta', { ascending: false });

  const { data: empresas } = await supabaseAdmin.from('empresas').select('ticker, nombre');
  const mapa = {};
  for (const e of empresas || []) mapa[e.ticker] = e.nombre;

  const filtradas = (cerradas || []).filter((op) => {
    if (filtroEmpresa && op.ticker !== filtroEmpresa) return false;
    if (filtroAnio && !(op.fecha_venta || '').startsWith(filtroAnio)) return false;
    if (filtroMes && !(op.fecha_venta || '').slice(5, 7).includes(filtroMes)) return false;
    if (filtroResultado === 'ganadoras' && Number(op.resultado_neto) <= 0) return false;
    if (filtroResultado === 'perdedoras' && Number(op.resultado_neto) >= 0) return false;
    return true;
  });

  // Agrupar por mes
  const porMes = {};
  for (const op of filtradas) {
    const mes = (op.fecha_venta || '').slice(0, 7);
    if (!porMes[mes]) porMes[mes] = { beneficio: 0, ops: 0, ganadoras: 0, perdedoras: 0 };
    porMes[mes].beneficio += Number(op.resultado_neto || 0);
    porMes[mes].ops++;
    if (Number(op.resultado_neto) > 0) porMes[mes].ganadoras++;
    else if (Number(op.resultado_neto) < 0) porMes[mes].perdedoras++;
  }
  const mesesOrdenados = Object.keys(porMes).sort();

  let acumulado = 0;
  const datosAcumulado = mesesOrdenados.map((m) => {
    acumulado += porMes[m].beneficio;
    return { mes: m, beneficio: porMes[m].beneficio, acumulado };
  });

  const maxBeneficio = Math.max(...datosAcumulado.map((d) => Math.abs(d.acumulado)), 1);

  const totalBeneficio = filtradas.reduce((a, o) => a + Number(o.resultado_neto || 0), 0);
  const totalOps = filtradas.length;
  const ganadoras = filtradas.filter((o) => Number(o.resultado_neto) > 0).length;
  const perdedoras = filtradas.filter((o) => Number(o.resultado_neto) < 0).length;

  const aniosDisponibles = [...new Set((cerradas || []).map((o) => (o.fecha_venta || '').slice(0, 4)).filter(Boolean))].sort().reverse();

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 8px', color: '#f5f5f5' }}>Histórico</h1>
      <p style={{ color: '#a0a0a0', fontSize: '13px', margin: '0 0 24px' }}>Resultados completos de la estrategia EL 3%.</p>

      {/* Filtros */}
      <div style={{ ...cardStyle, marginBottom: '24px' }}>
        <div style={seccionTitle}>Filtros</div>
        <form method="GET" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'end' }}>
          <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
            Empresa
            <select name="empresa" defaultValue={filtroEmpresa} style={{ display: 'block', marginTop: '4px', padding: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }}>
              <option value="">Todas</option>
              {(empresas || []).sort((a, b) => a.nombre.localeCompare(b.nombre)).map((e) => (
                <option key={e.ticker} value={e.ticker}>{e.nombre}</option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
            Año
            <select name="anio" defaultValue={filtroAnio} style={{ display: 'block', marginTop: '4px', padding: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }}>
              <option value="">Todos</option>
              {aniosDisponibles.map((a) => (<option key={a} value={a}>{a}</option>))}
            </select>
          </label>
          <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
            Mes
            <select name="mes" defaultValue={filtroMes} style={{ display: 'block', marginTop: '4px', padding: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }}>
              <option value="">Todos</option>
              <option value="01">Ene</option><option value="02">Feb</option><option value="03">Mar</option>
              <option value="04">Abr</option><option value="05">May</option><option value="06">Jun</option>
              <option value="07">Jul</option><option value="08">Ago</option><option value="09">Sep</option>
              <option value="10">Oct</option><option value="11">Nov</option><option value="12">Dic</option>
            </select>
          </label>
          <label style={{ fontSize: '12px', color: '#a0a0a0' }}>
            Resultado
            <select name="resultado" defaultValue={filtroResultado} style={{ display: 'block', marginTop: '4px', padding: '6px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '4px', color: '#f5f5f5' }}>
              <option value="">Todos</option>
              <option value="ganadoras">Ganadoras</option>
              <option value="perdedoras">Perdedoras</option>
            </select>
          </label>
          <button type="submit" style={{ padding: '8px 16px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>Filtrar</button>
          <Link href="/historico" style={{ padding: '8px 12px', color: '#a0a0a0', fontSize: '12px', textDecoration: 'none' }}>Limpiar</Link>
        </form>
      </div>

      {/* Totales */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px', marginBottom: '24px' }}>
        <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase' }}>Operaciones</div><div style={{ fontSize: '22px', fontWeight: 800 }}>{totalOps}</div></div>
        <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase' }}>Ganadoras</div><div style={{ fontSize: '22px', fontWeight: 800, color: '#22c55e' }}>{ganadoras}</div></div>
        <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase' }}>Perdedoras</div><div style={{ fontSize: '22px', fontWeight: 800, color: '#ef4444' }}>{perdedoras}</div></div>
        <div style={cardStyle}><div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase' }}>Beneficio neto</div><div style={{ fontSize: '22px', fontWeight: 800, color: totalBeneficio >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(totalBeneficio)}</div></div>
      </div>

      {/* Gráfico de acumulado con barras CSS */}
      <section style={{ marginBottom: '24px' }}>
        <div style={seccionTitle}>Beneficio neto acumulado</div>
        <div style={{ ...cardStyle, overflowX: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', minHeight: '160px', paddingBottom: '24px', position: 'relative' }}>
            {datosAcumulado.map((d, i) => {
              const h = (Math.abs(d.acumulado) / maxBeneficio) * 140;
              const color = d.acumulado >= 0 ? '#22c55e' : '#ef4444';
              return (
                <div key={d.mes} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, minWidth: '40px', position: 'relative' }}>
                  <div style={{ width: '100%', height: `${Math.max(h, 2)}px`, background: color, borderRadius: '2px 2px 0 0', marginTop: 'auto' }} title={`${d.mes}: ${formatoPrecio(d.acumulado)}`} />
                  <div style={{ fontSize: '9px', color: '#707070', marginTop: '4px', whiteSpace: 'nowrap' }}>{d.mes.slice(2)}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Beneficio mensual */}
      <section style={{ marginBottom: '24px' }}>
        <div style={seccionTitle}>Beneficio neto por mes</div>
        <div style={{ ...cardStyle, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontSize: '11px', textTransform: 'uppercase' }}>Mes</th>
                <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontSize: '11px', textTransform: 'uppercase' }}>Operaciones</th>
                <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontSize: '11px', textTransform: 'uppercase' }}>Ganadoras</th>
                <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontSize: '11px', textTransform: 'uppercase' }}>Perdedoras</th>
                <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontSize: '11px', textTransform: 'uppercase' }}>Beneficio</th>
              </tr>
            </thead>
            <tbody>
              {mesesOrdenados.slice().reverse().map((m) => (
                <tr key={m}>
                  <td style={{ padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px' }}>{m}</td>
                  <td style={{ padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px' }}>{porMes[m].ops}</td>
                  <td style={{ padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#22c55e' }}>{porMes[m].ganadoras}</td>
                  <td style={{ padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#ef4444' }}>{porMes[m].perdedoras}</td>
                  <td style={{ padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: porMes[m].beneficio >= 0 ? '#22c55e' : '#ef4444', fontWeight: 600 }}>{formatoPrecio(porMes[m].beneficio)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div style={{ marginTop: '24px' }}>
        <Link href="/" style={{ color: '#a0a0a0', fontSize: '12px' }}>← Volver a la portada</Link>
      </div>
    </div>
  );
}
