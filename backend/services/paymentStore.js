// backend/services/paymentStore.js
const payments = new Map();

function savePayment(mpPayment) {
  if (!mpPayment || !mpPayment.id) return false;
  payments.set(String(mpPayment.id), {
    id: String(mpPayment.id),
    status: mpPayment.status || null,
    status_detail: mpPayment.status_detail || null,
    payer_email: mpPayment.payer?.email || null,
    amount: mpPayment.transaction_amount || mpPayment.total_paid_amount || null,
    external_reference: mpPayment.external_reference || null,
    raw_payload: mpPayment,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  });
  return true;
}

function getPayment(id) {
  return payments.get(String(id)) || null;
}

module.exports = { savePayment, getPayment };