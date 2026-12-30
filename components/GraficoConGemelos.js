// components/GraficoConGemelos.js
'use client';

import { useEffect, useRef } from 'react';

function limpiarPuntos(puntos) {
  return (puntos || []).filter((p) => p && p.time && p.value !== null && p.value !== undefined && Number.isFinite(Number(p.value)));
}

function limpiarVelas(velas) {
  return (velas || [])
    .filter((v) => v && v.date && Number.isFinite(Number(v.open)) && Number.isFinite(Number(v.high)) && Number.isFinite(Number(v.low)) && Number.isFinite(Number(v.close)))
    .map((v) => ({ time: v.date, open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close) }));
}

const ALTURA_PRECIO = 300;
const ALTURA_SMI = 140;
const ALTURA_TOTAL = ALTURA_PRECIO + ALTURA_SMI;

export default function GraficoConGemelos({ velas, smis, nombreEmpresa }) {
  const graficoRef = useRef(null);

  useEffect(() => {
    if (!graficoRef.current || !velas || velas.length === 0) return;
    let cancelado = false;
    let chart = null;
    let resizeObserver = null;

    async function init() {
      const { createChart, LineStyle, CandlestickSeries, LineSeries } = await import('lightweight-charts');
      if (cancelado || !graficoRef.current) return;

      const velasLimpias = limpiarVelas(velas);
      if (velasLimpias.length === 0) return;

      const contenedor = graficoRef.current;
      const ancho = contenedor.clientWidth;
      if (ancho <= 0) return;

      chart = createChart(contenedor, {
        width: ancho,
        height: ALTURA_TOTAL,
        layout: {
          background: { color: '#1a1a1a' },
          textColor: '#a0a0a0',
          fontSize: 10,
          panes: { separatorColor: '#2a2a2a', separatorHoverColor: '#3a3a3a', enableResize: false }
        },
        grid: { vertLines: { color: '#222' }, horzLines: { color: '#222' } },
        timeScale: { borderColor: '#3a3a3a', rightOffset: 2, barSpacing: 4, visible: true },
        rightPriceScale: { borderColor: '#3a3a3a', scaleMargins: { top: 0.1, bottom: 0.1 } },
        handleScale: { axisPressedMouseMove: false, mouseWheel: true, pinch: true },
        handleScroll: { mouseWheel: true, pressedMouseMove: true }
      });

      // PANEL 0: PRECIO
      const velasSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#22c55e', downColor: '#ef4444',
        borderUpColor: '#22c55e', borderDownColor: '#ef4444',
        wickUpColor: '#22c55e', wickDownColor: '#ef4444'
      }, 0);
      velasSeries.setData(velasLimpias);

      // PANEL 1: SMI
      const smiData = [];
      for (let i = 0; i < smis.length; i++) {
        if (smis[i] === null || smis[i] === undefined) continue;
        if (!velas[i] || !velas[i].date) continue;
        smiData.push({ time: velas[i].date, value: Number(smis[i]) });
      }
      const smiSeries = chart.addSeries(LineSeries, {
        color: '#7b1fa2', lineWidth: 2, title: 'SMI',
        priceLineVisible: false, lastValueVisible: false
      }, 1);
      smiSeries.setData(limpiarPuntos(smiData));
      smiSeries.createPriceLine({ price: 40, color: '#22c55e', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: '40' });
      smiSeries.createPriceLine({ price: -40, color: '#ef4444', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: '-40' });
      smiSeries.priceScale().applyOptions({ autoScale: false, scaleMargins: { top: 0.1, bottom: 0.1 } });
      smiSeries.applyOptions({ autoscaleInfoProvider: () => ({ priceRange: { minValue: -100, maxValue: 100 } }) });

      // Alturas de los paneles
      const paneles = chart.panes();
      if (paneles[0]) paneles[0].setHeight(ALTURA_PRECIO);
      if (paneles[1]) paneles[1].setHeight(ALTURA_SMI);

      chart.timeScale().fitContent();

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          if (chart && graficoRef.current && graficoRef.current.clientWidth > 0) {
            chart.applyOptions({ width: graficoRef.current.clientWidth });
          }
        });
        resizeObserver.observe(contenedor);
      }
    }

    init().catch((e) => console.error('Error inicializando gráfico:', e));

    return () => {
      cancelado = true;
      if (resizeObserver) resizeObserver.disconnect();
      if (chart) { try { chart.remove(); } catch {} }
    };
  }, [velas, smis]);

  return (
    <div style={{ position: 'relative', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8, padding: 4, overflow: 'hidden' }}>
      <div ref={graficoRef} style={{ width: '100%', height: ALTURA_TOTAL }} />
      {nombreEmpresa && (
        <div style={{ position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)', fontSize: '12px', color: 'rgba(160, 160, 160, 0.5)', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', pointerEvents: 'none', userSelect: 'none', zIndex: 1 }}>
          {nombreEmpresa}
        </div>
      )}
    </div>
  );
}
