// app/posiciones/page.js

import Link from 'next/link';
import { supabaseAdmin } from '../../lib/supabaseAdmin';

export const revalidate = 600;

function formatoPrecio(n) {
  if (n === null || n === undefined) return '—';
  return Number(n).toFixed(2) + ' €';
}

function formatoPct(n) {
  if (n === null || n === undefined) return '—';
  const signo = n >= 0 ? '+' : '';
  return `${signo}${Number(n).toFixed(2)}%`;
}

function gananciaMaxPosterior(op) {
  if (!op.maximo_posterior || !op.acciones || !op.precio_entrada) return null;
  const importeCompra = Number(op.acciones) * Number(op.precio_entrada);
  const importeVentaMax = Number(op.acciones) * Number(op.maximo_posterior);
  const comisiones = Number(op.comision_compra || 0) + Number(op.comision_venta || 0);
  return importeVentaMax - importeCompra - comisiones;
}

const cardStyle = { padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' };
const thStyle = { textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', background: '#1a1a1a' };
const tdStyle = { padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#f5f5f5' };
const seccionTitle = { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#a0a0a0', marginBottom: '8px' };

export default async function PosicionesPage() {
  const { data: cerradas } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('estado', 'cerrada')
    .order('fecha_venta', { ascending: false });

  const { data: abiertas } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('estado', 'abierta')
    .order('fecha_entrada', { ascending: false });

  const { data: empresas } = await supabaseAdmin.from('empresas').select('ticker, nombre');
  const mapaEmpresas = {};
  for (const e of empresas || []) mapaEmpresas[e.ticker] = e.nombre;

  const mesActual = new Date().toISOString().slice(0, 7);
  const abiertasMesActual = (abiertas || []).filter((op) => (op.fecha_entrada || '').startsWith(mesActual));
  const abiertasMesesAnteriores = (abiertas || []).filter((op) => !(op.fecha_entrada || '').startsWith(mesActual));

  const porMes = {};
  for (const op of cerradas || []) {
    if (!op.fecha_venta) continue;
    const mes = op.fecha_venta.slice(0, 7);
    if (!porMes[mes]) porMes[mes] = [];
    porMes[mes].push(op);
  }
  const meses = Object.keys(porMes).sort().reverse();

  function resumenMes(ops) {
    const ganadoras = ops.filter((o) => Number(o.resultado_neto) > 0).length;
    const perdedoras = ops.filter((o) => Number(o.resultado_neto) < 0).length;
    const beneficioNeto = ops.reduce((a, o) => a + Number(o.resultado_neto || 0), 0);
    const beneficioMax = ops.reduce((a, o) => a + (gananciaMaxPosterior(o) || 0), 0);
    const capital = ops.reduce((a, o) => a + Number(o.capital || 0), 0);
    const rentabilidad = capital > 0 ? (beneficioNeto / capital) * 100 : 0;
    return { cerradas: ops.length, ganadoras, perdedoras, beneficioNeto, beneficioMax, rentabilidad };
  }

  const totalCerradas = (cerradas || []).length;
  const totalGanadoras = (cerradas || []).filter((o) => Number(o.resultado_neto) > 0).length;
  const totalBeneficio = (cerradas || []).reduce((a, o) => a + Number(o.resultado_neto || 0), 0);
  const totalBeneficioMax = (cerradas || []).reduce((a, o) => a + (gananciaMaxPosterior(o) || 0), 0);
  const totalCapital = (cerradas || []).reduce((a, o) => a + Number(o.capital || 0), 0);
  const totalRentabilidad = totalCapital > 0 ? (totalBeneficio / totalCapital) * 100 : 0;
  const porcentajeAcierto = totalCerradas > 0 ? (totalGanadoras / totalCerradas) * 100 : 0;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <h1 style={{ fontSize: '22px', fontWeight: 800, margin: '0 0 4px', color: '#f5f5f5' }}>Histórico de operaciones</h1>
      <p style={{ color: '#a0a0a0', fontSize: '13px', margin: '0 0 24px' }}>
        Registro completo de las operaciones de la estrategia EL 3%.
      </p>

      <section style={{ marginBottom: '32px' }}>
        <div style={seccionTitle}>Totales históricos</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
          <div style={cardStyle}>
            <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Operaciones</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#f5f5f5' }}>{totalCerradas}</div>
          </div>
          <div style={cardStyle}>
            <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>% Acierto</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#f5f5f5' }}>{porcentajeAcierto.toFixed(1)}%</div>
          </div>
          <div style={cardStyle}>
            <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Ganancia 3%</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: totalBeneficio >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(totalBeneficio)}</div>
          </div>
          <div style={cardStyle}>
            <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Ganancia máx. posible</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#eab308' }}>{formatoPrecio(totalBeneficioMax)}</div>
          </div>
          <div style={cardStyle}>
            <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Rentabilidad</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: totalRentabilidad >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPct(totalRentabilidad)}</div>
          </div>
        </div>
      </section>

      {abiertasMesesAnteriores.length > 0 && (
        <section style={{ marginBottom: '32px' }}>
          <div style={seccionTitle}>Operaciones abiertas de meses anteriores ({abiertasMesesAnteriores.length})</div>
          <div style={{ ...cardStyle, padding: 0, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Empresa</th>
                  <th style={thStyle}>Entrada</th>
                  <th style={thStyle}>Precio</th>
                  <th style={thStyle}>Acciones</th>
                  <th style={thStyle}>Máximo</th>
                  <th style={thStyle}>Rent. máx.</th>
                </tr>
              </thead>
              <tbody>
                {abiertasMesesAnteriores.map((op) => (
                  <tr key={op.id}>
                    <td style={tdStyle}>
                      <Link href={`/analisis/${op.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', fontWeight: 600 }}>
                        {mapaEmpresas[op.ticker] || op.ticker}
                      </Link>
                      <div style={{ fontSize: '10px', color: '#707070' }}>{op.ticker}</div>
                    </td>
                    <td style={tdStyle}>{op.fecha_entrada}</td>
                    <td style={tdStyle}>{formatoPrecio(op.precio_entrada)}</td>
                    <td style={tdStyle}>{op.acciones}</td>
                    <td style={tdStyle}>{formatoPrecio(op.maximo_alcanzado)}</td>
                    <td style={{ ...tdStyle, color: Number(op.maximo_rentabilidad) >= 0 ? '#22c55e' : '#ef4444' }}>
                      {formatoPct(op.maximo_rentabilidad)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {abiertasMesActual.length > 0 && (
        <section style={{ marginBottom: '32px' }}>
          <div style={seccionTitle}>Operaciones abiertas del mes ({abiertasMesActual.length})</div>
          <div style={{ ...cardStyle, padding: 0, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Empresa</th>
                  <th style={thStyle}>Entrada</th>
                  <th style={thStyle}>Precio</th>
                  <th style={thStyle}>Acciones</th>
                  <th style={thStyle}>Máximo</th>
                  <th style={thStyle}>Rent. máx.</th>
                </tr>
              </thead>
              <tbody>
                {abiertasMesActual.map((op) => (
                  <tr key={op.id}>
                    <td style={tdStyle}>
                      <Link href={`/analisis/${op.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', fontWeight: 600 }}>
                        {mapaEmpresas[op.ticker] || op.ticker}
                      </Link>
                      <div style={{ fontSize: '10px', color: '#707070' }}>{op.ticker}</div>
                    </td>
                    <td style={tdStyle}>{op.fecha_entrada}</td>
                    <td style={tdStyle}>{formatoPrecio(op.precio_entrada)}</td>
                    <td style={tdStyle}>{op.acciones}</td>
                    <td style={tdStyle}>{formatoPrecio(op.maximo_alcanzado)}</td>
                    <td style={{ ...tdStyle, color: Number(op.maximo_rentabilidad) >= 0 ? '#22c55e' : '#ef4444' }}>
                      {formatoPct(op.maximo_rentabilidad)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {meses.map((mes) => {
        const ops = porMes[mes];
        const r = resumenMes(ops);
        return (
          <section key={mes} style={{ marginBottom: '32px' }}>
            <div style={seccionTitle}>{mes}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '8px', marginBottom: '8px' }}>
              <div style={cardStyle}>
                <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', marginBottom: '4px' }}>Cerradas</div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#f5f5f5' }}>{r.cerradas}</div>
              </div>
              <div style={cardStyle}>
                <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', marginBottom: '4px' }}>Ganadoras</div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#22c55e' }}>{r.ganadoras}</div>
              </div>
              <div style={cardStyle}>
                <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', marginBottom: '4px' }}>Perdedoras</div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#ef4444' }}>{r.perdedoras}</div>
              </div>
              <div style={cardStyle}>
                <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', marginBottom: '4px' }}>Ganancia 3%</div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: r.beneficioNeto >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPrecio(r.beneficioNeto)}</div>
              </div>
              <div style={cardStyle}>
                <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', marginBottom: '4px' }}>Ganancia máx.</div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#eab308' }}>{formatoPrecio(r.beneficioMax)}</div>
              </div>
              <div style={cardStyle}>
                <div style={{ fontSize: '10px', color: '#707070', textTransform: 'uppercase', marginBottom: '4px' }}>Rentabilidad</div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: r.rentabilidad >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPct(r.rentabilidad)}</div>
              </div>
            </div>
            <div style={{ ...cardStyle, padding: 0, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Empresa</th>
                    <th style={thStyle}>Compra</th>
                    <th style={thStyle}>Venta 3%</th>
                    <th style={thStyle}>Ganancia 3%</th>
                    <th style={thStyle}>Máx. posterior</th>
                    <th style={thStyle}>Ganancia máx.</th>
                    <th style={thStyle}>Diferencia</th>
                  </tr>
                </thead>
                <tbody>
                  {ops.map((op) => {
                    const ganMax = gananciaMaxPosterior(op);
                    const dif = ganMax !== null ? ganMax - Number(op.resultado_neto || 0) : null;
                    return (
                      <tr key={op.id}>
                        <td style={tdStyle}>
                          <Link href={`/analisis/${op.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', fontWeight: 600 }}>
                            {mapaEmpresas[op.ticker] || op.ticker}
                          </Link>
                          <div style={{ fontSize: '10px', color: '#707070' }}>{op.ticker}</div>
                        </td>
                        <td style={tdStyle}>{op.fecha_entrada} · {formatoPrecio(op.precio_entrada)}</td>
                        <td style={tdStyle}>{op.fecha_venta} · {formatoPrecio(op.precio_venta)}</td>
                        <td style={{ ...tdStyle, color: Number(op.resultado_neto) >= 0 ? '#22c55e' : '#ef4444', fontWeight: 600 }}>
                          {formatoPrecio(op.resultado_neto)}
                          <div style={{ fontSize: '10px', color: '#707070', fontWeight: 400 }}>{formatoPct(op.rentabilidad_neta)}</div>
                        </td>
                        <td style={tdStyle}>{op.maximo_posterior ? formatoPrecio(op.maximo_posterior) : '—'}</td>
                        <td style={{ ...tdStyle, color: ganMax !== null ? (ganMax >= 0 ? '#eab308' : '#ef4444') : '#707070' }}>
                          {ganMax !== null ? formatoPrecio(ganMax) : '—'}
                          {op.rentabilidad_max_posterior !== null && op.rentabilidad_max_posterior !== undefined && (
                            <div style={{ fontSize: '10px', color: '#707070' }}>{formatoPct(op.rentabilidad_max_posterior)}</div>
                          )}
                        </td>
                        <td style={{ ...tdStyle, color: dif !== null && dif > 0 ? '#eab308' : '#707070' }}>
                          {dif !== null ? formatoPrecio(dif) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: '11px', color: '#707070', marginTop: '8px', lineHeight: 1.5 }}>
              <strong style={{ color: '#a0a0a0' }}>Ganancia 3%:</strong> resultado neto real de la operación (venta al 3% menos comisiones).{' '}
              <strong style={{ color: '#a0a0a0' }}>Ganancia máx.:</strong> lo que habríamos ganado si hubiéramos aguantado hasta el máximo posterior al cierre. Es un dato retrospectivo: refleja lo que habríamos ganado, pero no un precio que pudiéramos haber anticipado.{' '}
              <strong style={{ color: '#a0a0a0' }}>Diferencia:</strong> cuánto dejamos en la mesa por vender al 3%.
            </p>
          </section>
        );
      })}

      {meses.length === 0 && (
        <div style={cardStyle}>
          <p style={{ fontSize: '13px', color: '#707070', margin: 0 }}>Todavía no hay operaciones cerradas.</p>
        </div>
      )}
    </div>
  );
}
