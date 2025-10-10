// backend/routes/webhook.js
const express = require('express');
const axios = require('axios');
const router = express.Router();
const paymentStore = require('../services/paymentStore');

/**
 * Webhook handler robusto para MercadoPago
 * - Diseñado para recibir req.body como Buffer (express.raw en index.js)
 * - Responde 200 rápido y procesa en background
 * - Hace parsing seguro del body y extrae payment id de varios formatos
 * - Fallback a axios si no hay SDK o falla el SDK
 */

let mercadopago = null;
try {
  // Intentar cargar SDK de MercadoPago si está instalado
  mercadopago = require('mercadopago');
  if (mercadopago && mercadopago.default) mercadopago = mercadopago.default;
  // Algunos wrappers usan configure / MercadoPago class
  if (typeof mercadopago.configure === 'function') {
    mercadopago.configure({ access_token: process.env.MERCADOPAGO_ACCESS_TOKEN || '' });
  } else if (mercadopago && typeof mercadopago.MercadoPago === 'function') {
    mercadopago = new mercadopago.MercadoPago(process.env.MERCADOPAGO_ACCESS_TOKEN || '');
  }
} catch (e) {
  // No es crítico: se usará axios como fallback
  mercadopago = null;
  console.warn('[WEBHOOK] MercadoPago SDK no disponible, usando fallback HTTP');
}

const processedPayments = new Set(); // idempotencia en memoria (solo dev)

/* Helpers seguros */
function safeParseBody(body) {
  if (!body) return null;
  if (Buffer.isBuffer(body)) {
    try { return JSON.parse(body.toString('utf8')); } catch (e) { return null; }
  }
  if (typeof body === 'string') {
    try { return JSON.parse(body); } catch (e) { return null; }
  }
  return body;
}

function extractPaymentId(parsed) {
  if (!parsed) return null;
  return parsed.id ||
         (parsed.data && parsed.data.id) ||
         (parsed.resource && parsed.resource.id) ||
         (parsed.payment_id) ||
         (parsed.data && parsed.data.payment_id) ||
         null;
}

function isPaymentEvent(parsed) {
  if (!parsed) return false;
  const evt = parsed.type || parsed.topic || parsed.event || parsed.action || '';
  // admitir payment, payment.updated, payment.created y variantes
  return typeof evt === 'string' && evt.toLowerCase().includes('payment');
}

/* POST /webhook */
router.post('/webhook', (req, res) => {
  try {
    // 1) Parseo seguro del body
    const parsed = safeParseBody(req.body);

    // 2) ACK inmediato siempre que la ruta exista (evita reintentos del gateway)
    // Responder 200 rápido y procesar en background
    res.status(200).send('ok');

    // 3) Procesamiento en background (no debe tirar excepciones no capturadas)
    (async () => {
      try {
        const saved = paymentStore.savePayment(mpPayment);
        if (saved) {
          console.log('[WEBHOOK] pago guardado en store:', mpPayment.id);
        } else {
          console.warn('[WEBHOOK] fallo al guardar pago en store:', mpPayment.id);
        }
      } catch (saveErr) {
        console.error('[WEBHOOK] error guardando pago en store', saveErr && (saveErr.stack || saveErr));
      }
    })();
  } catch (err) {
    // Si algo fatal sucede antes del ACK (no debería ocurrir), intentar responder 200 para no provocar reintentos
    console.error('[WEBHOOK] handler fatal', err && (err.stack || err));
    try { res.status(200).send('ok'); } catch (e) { /* noop */ }
  }
});

module.exports = router;