// backend/routes/payments.js
const express = require('express');
const axios = require('axios');
const router = express.Router();

/**
 * POST /api/payments/create_preference
 * Body esperado: { items: [...], payer: {...} }
 * Responde con el JSON que devuelve MercadoPago (incluye sandbox_init_point)
 */
router.post('/create_preference', async (req, res) => {
  try {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN || '';
    if (!token) {
      console.error('[CREATE_PREF] MERCADOPAGO_ACCESS_TOKEN missing');
      return res.status(500).json({ error: 'server misconfigured' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    // Asegurar estructura mínima
    body.items = Array.isArray(body.items) ? body.items : [];
    body.payer = body.payer && typeof body.payer === 'object' ? body.payer : {};

    // Añadir external_reference si querés ligar con tu pedido
    if (!body.external_reference && req.body?.external_reference) {
      body.external_reference = String(req.body.external_reference);
    }

    const mpUrl = 'https://api.mercadopago.com/checkout/preferences';
    const mpResp = await axios.post(mpUrl, body, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      timeout: 15000
    });

    console.log('[CREATE_PREF] preference created id=', mpResp.data && mpResp.data.id);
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

module.exports = router;