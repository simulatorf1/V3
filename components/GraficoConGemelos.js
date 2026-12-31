// components/GraficoConGemelos.js
'use client';

import { useEffect, useRef } from 'react';

function limpiarVelas(velas) {
  return (velas || [])
    .filter((v) => v && v.date && Number.isFinite(Number(v.open)) && Number.isFinite(Number(v.high)) && Number.isFinite(Number(v.low)) && Number.isFinite(Number(v.close)))
    .map((v) => ({ time: v.date, open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close) }));
}

function limpiarPuntos(puntos) {
  return (puntos || []).filter((p) => p && p.time && p.value !== null && p.value !== undefined && Number.isFinite(Number(p.value)));
}

const ALTURA_PRECIO = 300;
const ALTURA_SMI = 140;

export default function GraficoConGemelos({ velas, smis, nombreEmpresa }) {
  const precioRef = useRef(null);
  const smiRef = useRef(null);

  useEffect(() => {
    if (!precioRef.current || !smiRef.current || !velas || velas.length === 0) return;
    let cancelado = false;
    let chartPrecio = null;
    let chartSmi = null;
    let observer = null;

    async function init() {
      const { createChart, LineStyle, CrosshairMode, CandlestickSeries, LineSeries } = await import('lightweight-charts');
      if (cancelado) return;

      const velasLimpias = limpiarVelas(velas);
      if (velasLimpias.length === 0) return;

      const ancho = precioRef.current.clientWidth;
      if (ancho <= 0) return;

      const opcionesBase = {
        width: ancho,
        layout: { background: { color: '#1a1a1a' }, textColor: '#a0a0a0', fontSize: 10 },
        grid: { vertLines: { color: '#222' }, horzLines: { color: '#222' } },
        timeScale: { borderColor: '#3a3a3a', rightOffset: 2, barSpacing: 6, visible: false, lockVisibleTimeRangeOnResize: true },
        rightPriceScale: { borderColor: '#3a3a3a', scaleMargins: { top: 0.1, bottom: 0.1 } },
        crosshair: { mode: CrosshairMode.Normal },
        handleScale: { axisPressedMouseMove: false, mouseWheel: true, pinch: true },
        handleScroll: { mouseWheel: true, pressedMouseMove: true }
      };

      chartPrecio = createChart(precioRef.current, { ...opcionesBase, height: ALTURA_PRECIO });
      const velasSeries = chartPrecio.addCandlestickSeries({
        upColor: '#22c55e', downColor: '#ef4444',
        borderUpColor: '#22c55e', borderDownColor: '#ef4444',
        wickUpColor: '#22c55e', wickDownColor: '#ef4444'
      });
      velasSeries.setData(velasLimpias);

      chartSmi = createChart(smiRef.current, {
        ...opcionesBase,
        height: ALTURA_SMI,
        timeScale: { ...opcionesBase.timeScale, visible: true }
      });
      const smiSeries = chartSmi.addLineSeries({
        color: '#a855f7', lineWidth: 2, title: 'SMI',
        priceLineVisible: false, lastValueVisible: false
      });
      const smiData = [];
      for (let i = 0; i < smis.length; i++) {
        if (smis[i] === null || smis[i] === undefined) continue;
        if (!velas[i] || !velas[i].date) continue;
        smiData.push({ time: velas[i].date, value: Number(smis[i]) });
      }
      smiSeries.setData(limpiarPuntos(smiData));
      smiSeries.createPriceLine({ price: 40, color: '#22c55e', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: '40' });
      smiSeries.createPriceLine({ price: -40, color: '#ef4444', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: '-40' });
      smiSeries.applyOptions({ autoscaleInfoProvider: () => ({ priceRange: { minValue: -100, maxValue: 100 } }) });

      chartPrecio.timeScale().subscribeVisibleLogicalRangeChange((rango) => {
        if (rango) {
          try { chartSmi.timeScale().setVisibleLogicalRange(rango); } catch (e) {}
        }
      });
      chartSmi.timeScale().subscribeVisibleLogicalRangeChange((rango) => {
        if (rango) {
          try { chartPrecio.timeScale().setVisibleLogicalRange(rango); } catch (e) {}
        }
      });

      chartPrecio.subscribeCrosshairMove((param) => {
        if (param.time) {
          try { chartSmi.setCrosshairPosition(0, param.time, smiSeries); } catch (e) {}
        } else {
          try { chartSmi.clearCrosshairPosition(); } catch (e) {}
        }
      });
      chartSmi.subscribeCrosshairMove((param) => {
        if (param.time) {
          try { chartPrecio.setCrosshairPosition(0, param.time, velasSeries); } catch (e) {}
        } else {
          try { chartPrecio.clearCrosshairPosition(); } catch (e) {}
        }
      });

      // Ajustar el rango visible del SMI al del precio
      chartPrecio.timeScale().fitContent();
      const rangoPrecio = chartPrecio.timeScale().getVisibleLogicalRange();
      if (rangoPrecio) {
        try { chartSmi.timeScale().setVisibleLogicalRange(rangoPrecio); } catch (e) {}
      }

      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => {
          if (precioRef.current && smiRef.current && chartPrecio && chartSmi) {
            const w = precioRef.current.clientWidth;
            if (w > 0) {
              chartPrecio.applyOptions({ width: w });
              chartSmi.applyOptions({ width: w });
            }
          }
        });
        observer.observe(precioRef.current);
      }
    }

    init().catch((e) => console.error('Error gráfico:', e));

    return () => {
      cancelado = true;
      if (observer) observer.disconnect();
      if (chartPrecio) { try { chartPrecio.remove(); } catch {} }
      if (chartSmi) { try { chartSmi.remove(); } catch {} }
    };
  }, [velas, smis]);

  return (
    <div style={{ position: 'relative', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8, padding: 4, overflow: 'hidden' }}>
      <div ref={precioRef} style={{ width: '100%', height: ALTURA_PRECIO }} />
      <div ref={smiRef} style={{ width: '100%', height: ALTURA_SMI, borderTop: '1px solid #2a2a2a' }} />
      {nombreEmpresa && (
        <div style={{ position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)', fontSize: '12px', color: 'rgba(160, 160, 160, 0.5)', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', pointerEvents: 'none', userSelect: 'none', zIndex: 1 }}>
          {nombreEmpresa}
        </div>
      )}
    </div>
  );
}
