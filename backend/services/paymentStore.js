// backend/services/paymentStore.js
const payments = new Map(); // solo para dev; reemplazar por DB real

function savePayment(mpPayment) {
  if (!mpPayment || !mpPayment.id) return false;
  payments.set(mpPayment.id, {
    id: mpPayment.id,
    status: mpPayment.status,
    detail: mpPayment.status_detail,
    payer: mpPayment.payer?.email || null,
    amount: mpPayment.transaction_amount || null,
    raw: mpPayment
  });
  return true;
}

function getPayment(id) {
  return payments.get(id) || null;
}

module.exports = { savePayment, getPayment };