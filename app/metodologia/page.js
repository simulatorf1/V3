// app/metodologia/page.js

import Link from 'next/link';

export const metadata = {
  title: 'Metodología · Equaty',
  description: 'Explicación de la estrategia EL 3%: regla del SMI, condiciones de entrada, venta automática al 3% neto y gestión de comisiones.'
};

export default function MetodologiaPage() {
  return (
    <div style={{ maxWidth: '760px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 8px', color: '#f5f5f5' }}>
        Metodología de EL 3%
      </h1>
      <p style={{ color: '#a0a0a0', fontSize: '13px', margin: '0 0 24px' }}>
        Explicación de la estrategia que sigue esta plataforma.
      </p>

      <article style={{ color: '#ccc', fontSize: '14px', lineHeight: 1.7 }}>
        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Qué es EL 3%</h2>
        <p>
          EL 3% es una estrategia de trading sistemático que opera sobre empresas cotizadas en el mercado español. El objetivo de cada operación es alcanzar una rentabilidad neta mínima del 3% sobre el capital comprometido, después de comisiones.
        </p>
        <p>
          La plataforma documenta de forma transparente cada señal, cada entrada y cada salida. No se publican recomendaciones de inversión ni se ejecutan órdenes reales: es una cartera modelo que registra automáticamente las operaciones según las reglas de la estrategia.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>El indicador SMI</h2>
        <p>
          El indicador utilizado es el <strong>SMI (Stochastic Momentum Index)</strong>, un oscilador técnico desarrollado por William Blau. Mide la distancia del precio de cierre al punto medio de su rango reciente y la suaviza con medias móviles exponenciales.
        </p>
        <p>
          Parámetros utilizados:
        </p>
        <ul>
          <li><strong>Ventana de máximos y mínimos:</strong> 10 periodos.</li>
          <li><strong>Suavizado de las distancias:</strong> EMA de 3 periodos.</li>
          <li><strong>Suavizado final del SMI:</strong> media móvil simple de 5 periodos.</li>
        </ul>
        <p>
          El SMI se normaliza entre -100 y +100. Los valores cercanos a -100 indican sobreventa extrema; los cercanos a +100, sobrecompra extrema.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Condición de entrada</h2>
        <p>
          Se registra una entrada cuando se cumplen las tres condiciones siguientes sobre datos diarios cerrados:
        </p>
        <ol>
          <li>El SMI de la vela anterior estaba <strong>por debajo de -40</strong> (sobreventa extrema).</li>
          <li>El SMI actual <strong>gira al alza</strong> (es mayor que el anterior).</li>
          <li>El SMI previo al anterior venía bajando o plano (confirma un giro real).</li>
        </ol>
        <p>
          El precio de entrada registrado es el <strong>cierre de la vela que confirma la señal</strong>. No se utiliza un precio anterior al cierre: la señal se evalúa con datos cerrados y se registra al precio de cierre de esa sesión.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Capital y comisiones</h2>
        <ul>
          <li><strong>Capital por operación:</strong> 10.000 €.</li>
          <li><strong>Acciones:</strong> las que caben en el capital (redondeo hacia abajo, sin fracciones).</li>
          <li><strong>Comisión de compra:</strong> 5 €.</li>
          <li><strong>Comisión de venta:</strong> 5 €.</li>
        </ul>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Condición de salida</h2>
        <p>
          La operación se cierra automáticamente cuando el precio alcanza el nivel que produce una <strong>rentabilidad neta del 3%</strong> después de comisiones. El precio de venta se calcula para que el resultado neto sea exactamente el 3% sobre el capital comprometido.
        </p>
        <p>
          El sistema calcula este precio de venta a partir del precio de entrada, las acciones y las comisiones:
        </p>
        <p>
          <code style={{ background: '#1a1a1a', padding: '2px 6px', borderRadius: '3px', color: '#f5f5f5' }}>
            P_venta = (0.03 × (acciones × P_entrada + com_compra) + acciones × P_entrada + com_compra + com_venta) / acciones
          </code>
        </p>
        <p>
          Cuando el precio máximo de una vela alcanza ese nivel, la operación se cierra a ese precio en la fecha de esa vela.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Actualización</h2>
        <p>
          La plataforma se actualiza automáticamente cada día. Un proceso recorre todas las empresas registradas, descarga las velas diarias cerradas, calcula el SMI y detecta las señales que cumplan la condición de entrada. También comprueba si las operaciones abiertas alcanzan el objetivo del 3% y las cierra en ese caso.
        </p>
        <p>
          Los datos mostrados en la web son el resultado de ese proceso. No se recalculan al visitar las páginas.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Aviso</h2>
        <p>
          Esta plataforma es una cartera modelo con fines informativos y de transparencia. No constituye asesoramiento financiero ni recomendación de inversión. La evolución pasada no garantiza resultados futuros.
        </p>
      </article>

      <div style={{ marginTop: '32px', padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
        <p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>
          <Link href="/" style={{ color: '#a0a0a0' }}>← Volver a la portada</Link>
          {' · '}
          <Link href="/posiciones" style={{ color: '#a0a0a0' }}>Ver histórico</Link>
        </p>
      </div>
    </div>
  );
}
