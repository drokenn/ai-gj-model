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
  mercadopago = require('mercadopago');
  if (mercadopago && mercadopago.default) mercadopago = mercadopago.default;
  if (typeof mercadopago.configure === 'function') {
    mercadopago.configure({ access_token: process.env.MERCADOPAGO_ACCESS_TOKEN || '' });
  } else if (mercadopago && typeof mercadopago.MercadoPago === 'function') {
    mercadopago = new mercadopago.MercadoPago(process.env.MERCADOPAGO_ACCESS_TOKEN || '');
  }
} catch (e) {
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
         parsed.payment_id ||
         (parsed.data && parsed.data.payment_id) ||
         null;
}

function isPaymentEvent(parsed) {
  if (!parsed) return false;
  const evt = parsed.type || parsed.topic || parsed.event || parsed.action || '';
  return typeof evt === 'string' && evt.toLowerCase().includes('payment');
}

/* Lookup seguro en MercadoPago (SDK o HTTP fallback) */
async function lookupPayment(paymentId) {
  if (!paymentId) return null;
  // Intentar con SDK
  if (mercadopago) {
    try {
      if (mercadopago.payment && typeof mercadopago.payment.findById === 'function') {
        const resp = await mercadopago.payment.findById(paymentId);
        return resp && (resp.body || resp);
      } else if (mercadopago.payments && typeof mercadopago.payments.get === 'function') {
        const resp = await mercadopago.payments.get(paymentId);
        return resp && (resp.body || resp);
      } else if (typeof mercadopago.get === 'function') {
        const resp = await mercadopago.get(`/v1/payments/${encodeURIComponent(paymentId)}`);
        return resp && resp.data;
      }
    } catch (sdkErr) {
      console.warn('[WEBHOOK] SDK lookup falló, intentando HTTP fallback', sdkErr && (sdkErr.message || sdkErr));
    }
  }

  // Fallback HTTP con axios
  try {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN || '';
    const resp = await axios.get(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 10000
    });
    return resp && resp.data;
  } catch (httpErr) {
    console.error('[WEBHOOK] lookup HTTP a MercadoPago falló', httpErr && (httpErr.response ? httpErr.response.data : httpErr.message || httpErr));
    return null;
  }
}

/* POST /webhook */
router.post('/webhook', (req, res) => {
  try {
    const parsed = safeParseBody(req.body);

    // ACK inmediato para evitar reintentos del gateway
    res.status(200).send('ok');

    // Procesamiento en background
    (async () => {
      try {
        if (!isPaymentEvent(parsed)) {
          console.log('[WEBHOOK] evento no relacionado con payment, ignorado', parsed && (parsed.type || parsed.topic || parsed.event));
          return;
        }

        const paymentId = extractPaymentId(parsed);
        if (!paymentId) {
          console.warn('[WEBHOOK] no se pudo extraer payment id del payload', parsed);
          return;
        }

        if (processedPayments.has(paymentId)) {
          console.log('[WEBHOOK] pago ya procesado (idempotencia):', paymentId);
          return;
        }

        const mpPayment = await lookupPayment(paymentId);
        if (!mpPayment || !mpPayment.id) {
          console.warn('[WEBHOOK] lookup no devolvió pago válido', paymentId, mpPayment && (mpPayment.status || mpPayment.status_detail));
          return;
        }

        // Marca en memoria/idempotencia
        processedPayments.add(mpPayment.id);
        console.log('[WEBHOOK] pago validado y procesado', { id: mpPayment.id, status: mpPayment.status || mpPayment.status_detail });

        // Persistir en store (puede ser memoria, sqlite, postgres, etc.)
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

      } catch (bgErr) {
        console.error('[WEBHOOK] error en procesamiento background', bgErr && (bgErr.stack || bgErr));
      }
    })();
  } catch (err) {
    console.error('[WEBHOOK] handler fatal', err && (err.stack || err));
    try { res.status(200).send('ok'); } catch (e) { /* noop */ }
  }
});

module.exports = router;