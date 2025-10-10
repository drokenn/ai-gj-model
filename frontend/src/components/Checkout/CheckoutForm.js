import React, { useState } from 'react';

export default function CheckoutForm({ MercadoPago, onCreatePreference, validBin, onSuccess, onInfo }) {
  const [cardNumber, setCardNumber] = useState('');
  const [name, setName] = useState('');
  const [exp, setExp] = useState('');
  const [cvv, setCvv] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const getBin = (num) => {
    const digits = (num || '').replace(/\D/g, '');
    return digits.length >= 6 ? digits.slice(0, 6) : null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const bin = getBin(cardNumber);
    if (!bin || !validBin(bin)) {
      alert('Número de tarjeta incompleto o inválido (se requieren 6 dígitos iniciales)');
      return;
    }

    setSubmitting(true);
    onInfo && onInfo('Validando tarjeta...');

    // Si querés usar el SDK para tokenizar, hacerlo aquí.
    // Por simplicidad en sandbox abrimos checkout backend
    try {
      await onCreatePreference({
        items: [{ title: 'Compra sandbox', unit_price: 100, quantity: 1, currency_id: 'ARS' }],
        payer: { email: 'test_user_123456@testuser.com' }
      });
      onSuccess && onSuccess();
    } catch (err) {
      console.error(err);
      onInfo && onInfo('Error creando preferencia');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 420 }}>
      <div style={{ marginBottom: 8 }}>
        <label>Número de tarjeta</label>
        <input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} placeholder="4509 9535 6623 3704" />
      </div>

      <div style={{ marginBottom: 8 }}>
        <label>Nombre del titular</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="TEST" />
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <div>
          <label>Fecha venc.</label>
          <input value={exp} onChange={(e) => setExp(e.target.value)} placeholder="12/29" />
        </div>
        <div>
          <label>CVV</label>
          <input value={cvv} onChange={(e) => setCvv(e.target.value)} placeholder="123" />
        </div>
      </div>

      <button type="submit" disabled={submitting}>{submitting ? 'Procesando...' : 'Pagar (sandbox)'}</button>
    </form>
  );
}