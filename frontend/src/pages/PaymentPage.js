import React, { useState } from 'react';
import Checkout from '../components/Checkout';
import ErrorBoundary from '../components/Checkout/ErrorBoundary';

export default function PaymentPage() {
  const [message, setMessage] = useState('');

  return (
    <div style={{ padding: 20 }}>
      <h1>Página de pago</h1>

      <p>Usá una tarjeta de prueba en modo Sandbox (ej.: 4509 9535 6623 3704).</p>

      <ErrorBoundary onError={(err) => setMessage('Error en el checkout, chequeá la consola')}>
        <Checkout onSuccess={() => setMessage('Pago completado (sandbox)')} onInfo={(m) => setMessage(m)} />
      </ErrorBoundary>

      {message && <div style={{ marginTop: 12, color: '#333' }}>{message}</div>}
    </div>
  );
}