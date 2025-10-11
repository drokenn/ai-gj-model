// backend/routes/payments.js
const express = require('express');
const axios = require('axios');
const router = express.Router();
const paymentStore = require('../services/paymentStore');

/**
 * POST /api/payments/create_preference
 * Body esperado: { items: [...], payer: {...}, external_reference?: string }
 * Devuelve el JSON que retorna MercadoPago (incluye sandbox_init_point)
 */
router.post('/create_preference', async (req, res) => {
  try {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN || '';
    if (!token) {
      console.error('[CREATE_PREF] MERCADOPAGO_ACCESS_TOKEN missing');
      return res.status(500).json({ error: 'server misconfigured' });
    }

    // Normalizar body entrante
    const incoming = req.body && typeof req.body === 'object' ? req.body : {};
    const items = Array.isArray(incoming.items) ? incoming.items : [];
    const normalizedItems = items.map(it => ({
      id: it.id || 'item-unknown',
      title: it.title || 'Item sin título',
      description: it.description || undefined,
      picture_url: it.picture_url || undefined,
      category_id: it.category_id || 'others',
      quantity: typeof it.quantity === 'number' ? it.quantity : Number(it.quantity) || 1,
      currency_id: it.currency_id || 'ARS',
      unit_price: typeof it.unit_price === 'number' ? it.unit_price : Number(it.unit_price) || 0
    }));

    const body = {
      items: normalizedItems,
      payer: incoming.payer && typeof incoming.payer === 'object' ? incoming.payer : {},
      external_reference: incoming.external_reference ? String(incoming.external_reference) : undefined,
      back_urls: incoming.back_urls,
      auto_return: incoming.auto_return
    };

    console.log('[CREATE_PREF] body -> MP:', JSON.stringify(body));

    const mpUrl = 'https://api.mercadopago.com/checkout/preferences';
    const mpResp = await axios.post(mpUrl, body, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      timeout: 15000
    });

    console.log('[CREATE_PREF] MP response id=', mpResp.data && mpResp.data.id);

    // Opcional: guardar la preferencia mínima en el store para trazabilidad (no obligatorio)
    try {
      if (mpResp?.data?.id) {
        paymentStore.savePayment({
          id: mpResp.data.id,
          status: 'preference_created',
          external_reference: mpResp.data.external_reference || body.external_reference || null,
          raw_payload: mpResp.data
        });
      }
    } catch (saveErr) {
      console.warn('[CREATE_PREF] warning al guardar preferencia en store', saveErr && (saveErr.message || saveErr));
    }

    return res.status(200).json(mpResp.data);
  } catch (err) {
    if (err.response) {
      console.error('[CREATE_PREF] MercadoPago API error', err.response.status, err.response.data);
      return res.status(502).json({ error: 'mp error', details: err.response.data });
    }
    console.error('[CREATE_PREF] unexpected error', err && (err.stack || err));
    return res.status(500).json({ error: 'internal' });
  }
});

/**
 * GET /api/payments/status/:id
 * Devuelve el pago guardado en el store por id
 */
router.get('/status/:id', (req, res) => {
  const { id } = req.params;
  if (!id) return res.status(400).json({ error: 'Missing payment id' });
  const payment = paymentStore.getPayment(id);
  if (!payment) return res.status(404).json({ error: 'Pago no encontrado' });
  return res.json(payment);
});

module.exports = router;
