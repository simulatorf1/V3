// app/aviso-legal/page.js

import Link from 'next/link';

export const metadata = {
  title: 'Aviso legal · Equaty',
  description: 'Información legal sobre Equaty: cartera modelo privada, no es recomendación de inversión, no supervisada por la CNMV.'
};

export default function AvisoLegalPage() {
  return (
    <div style={{ maxWidth: '760px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 8px', color: '#f5f5f5' }}>Aviso legal</h1>
      <p style={{ color: '#a0a0a0', fontSize: '13px', margin: '0 0 24px' }}>
        Información legal sobre esta plataforma.
      </p>

      <article style={{ color: '#ccc', fontSize: '14px', lineHeight: 1.7 }}>
        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Qué es Equaty</h2>
        <p>
          Equaty es una plataforma privada de documentación de operaciones bursátiles. Registra de forma transparente las operaciones de una estrategia propia llamada <strong>EL 3%</strong>, basada en el indicador técnico SMI (Stochastic Momentum Index).
        </p>
        <p>
          La plataforma no es una empresa de servicios de inversión ni está supervisada por la Comisión Nacional del Mercado de Valores (CNMV). No opera con dinero de terceros, no gestiona carteras ajenas y no presta asesoramiento financiero personalizado.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>No es una recomendación de inversión</h2>
        <p>
          El contenido de esta web tiene <strong>finalidad exclusivamente informativa y de transparencia</strong>. No constituye asesoramiento financiero, recomendación de inversión, análisis financiero regulado, oferta ni solicitud de compra o venta de instrumentos financieros.
        </p>
        <p>
          Las operaciones mostradas son <strong>registros automáticos de una cartera modelo privada</strong>. No son instrucciones para que otros las ejecuten. Cualquier persona que decida invertir debe hacerlo por su cuenta, con su propio dinero, y bajo su propia responsabilidad, preferiblemente después de consultar a un asesor financiero debidamente autorizado.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Riesgos</h2>
        <p>
          Invertir en bolsa conlleva riesgos. La evolución pasada no garantiza resultados futuros. Es posible perder parte o la totalidad del capital invertido. La estrategia EL 3% es una estrategia sistemática que puede fallar en determinados entornos de mercado.
        </p>
        <p>
          Los resultados mostrados son resultados históricos de una cartera modelo, no resultados reales de una cuenta de bróker. Las comisiones aplicadas son estimaciones (6 € fijos más 0,01% variable por operación).
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Comisiones</h2>
        <p>
          Las operaciones mostradas aplican una comisión de 6 € fijos por operación (compra y venta) más un 0,01% en concepto de canon de bolsa. Para una operación de 10.000 €, la comisión total de ida y vuelta es de aproximadamente 14 €.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Metodología</h2>
        <p>
          La estrategia EL 3% se basa en el indicador SMI. Se registra una entrada cuando el SMI ha estado por debajo de -40 y gira al alza sobre datos diarios cerrados. La operación se cierra automáticamente cuando el precio alcanza el nivel que produce una rentabilidad neta del 3% después de comisiones. El precio de venta se ejecuta al cierre de la vela en que se alcanza, por lo que el resultado neto puede variar ligeramente respecto al 3% teórico.
        </p>
        <p>
          Más información en la página de <Link href="/metodologia" style={{ color: '#60a5fa' }}>Metodología</Link>.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Sobre los datos</h2>
        <p>
          Los datos de precios y volúmenes se obtienen de fuentes públicas (Yahoo Finance) y pueden contener errores o retrasos. La plataforma no garantiza la exactitud de los datos.
        </p>

        <h2 style={{ fontSize: '18px', color: '#f5f5f5', marginTop: '24px' }}>Contacto</h2>
        <p>
          Para cualquier consulta sobre esta plataforma, puedes escribir a través de la página de <Link href="/contacto" style={{ color: '#60a5fa' }}>Contacto</Link>.
        </p>
      </article>

      <div style={{ marginTop: '32px', padding: '16px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px' }}>
        <p style={{ fontSize: '12px', color: '#707070', margin: 0 }}>
          <Link href="/" style={{ color: '#a0a0a0' }}>← Volver a la portada</Link>
          {' · '}
          <Link href="/metodologia" style={{ color: '#a0a0a0' }}>Metodología</Link>
        </p>
      </div>
    </div>
  );
}
