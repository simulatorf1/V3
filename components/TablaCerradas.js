// components/TablaCerradas.js
'use client';

import { useState } from 'react';
import Link from 'next/link';

function formatoPrecio(n) { if (n === null || n === undefined) return '—'; return Number(n).toFixed(2) + ' €'; }
function formatoPct(n) { if (n === null || n === undefined) return '—'; const s = n >= 0 ? '+' : ''; return `${s}${Number(n).toFixed(2)}%`; }

const cardStyle = { padding: '12px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' };
const thStyle = { textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', color: '#a0a0a0', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', background: '#1a1a1a', whiteSpace: 'nowrap' };
const tdStyle = { padding: '8px 10px', borderBottom: '1px solid #2a2a2a', fontSize: '13px', color: '#f5f5f5' };

export default function TablaCerradas({ cerradas, mapaEmpresas }) {
  const [filtro, setFiltro] = useState('');
  const filtradas = cerradas.filter((op) => {
    const nombre = (mapaEmpresas[op.ticker] || op.ticker).toLowerCase();
    return nombre.includes(filtro.toLowerCase()) || op.ticker.toLowerCase().includes(filtro.toLowerCase());
  });

  return (
    <div>
      <div style={{ marginBottom: '8px' }}>
        <input
          type="text"
          placeholder="Filtrar por empresa…"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          style={{ width: '100%', padding: '8px 12px', background: '#0a0a0a', border: '1px solid #3a3a3a', borderRadius: '6px', color: '#f5f5f5', fontSize: '13px', boxSizing: 'border-box' }}
        />
      </div>
      <div style={{ ...cardStyle, overflowX: 'auto', overflowY: 'auto', padding: 0, maxHeight: '400px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
            <tr>
              <th style={thStyle}>Empresa</th>
              <th style={thStyle}>Fecha compra</th>
              <th style={thStyle}>Precio compra</th>
              <th style={thStyle}>Fecha venta</th>
              <th style={thStyle}>Precio venta</th>
              <th style={thStyle}>Comisiones</th>
              <th style={thStyle}>Resultado</th>
              <th style={thStyle}>Rentabilidad neta</th>
            </tr>
          </thead>
          <tbody>
            {filtradas.map((op) => (
              <tr key={op.id}>
                <td style={tdStyle}>
                  <Link href={`/analisis/${op.ticker.toLowerCase()}`} style={{ color: '#f5f5f5', fontWeight: 600 }}>{mapaEmpresas[op.ticker] || op.ticker}</Link>
                  <div style={{ fontSize: '10px', color: '#707070' }}>{op.ticker}</div>
                </td>
                <td style={tdStyle}>{op.fecha_entrada}</td>
                <td style={tdStyle}>{formatoPrecio(op.precio_entrada)}</td>
                <td style={tdStyle}>{op.fecha_venta}</td>
                <td style={tdStyle}>{formatoPrecio(op.precio_venta)}</td>
                <td style={tdStyle}>{formatoPrecio(Number(op.comision_compra) + Number(op.comision_venta))}</td>
                <td style={{ ...tdStyle, color: Number(op.resultado_neto) >= 0 ? '#22c55e' : '#ef4444', fontWeight: 600 }}>{formatoPrecio(op.resultado_neto)}</td>
                <td style={{ ...tdStyle, color: Number(op.rentabilidad_neta) >= 0 ? '#22c55e' : '#ef4444' }}>{formatoPct(op.rentabilidad_neta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
