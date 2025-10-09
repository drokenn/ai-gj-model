// routes/payments.js
const express = require('express');
const router = express.Router();
const axios = require('axios');

const MP_TOKEN = process.env.MERCADOPAGO_ACCESS_TOKEN || '';

router.post('/create_preference', async (req, res) => {
  try {
    if (!MP_TOKEN) {
      return res.status(500).json({ error: 'MERCADOPAGO_ACCESS_TOKEN no definido en entorno' });
    }

    const { items, payer, external_reference } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Items faltantes o inválidos' });
    }

    const preference = {
      items,
      payer,
      external_reference,
      back_urls: {
        success: process.env.FRONTEND_SUCCESS_URL || 'https://example.com/success',
        failure: process.env.FRONTEND_FAILURE_URL || 'https://example.com/failure',
        pending: process.env.FRONTEND_PENDING_URL || 'https://example.com/pending'
      },
      auto_return: 'approved'
    };

    const mpResp = await axios.post(
      'https://api.mercadopago.com/checkout/preferences',
      preference,
      {
        headers: {
          Authorization: `Bearer ${MP_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 15000
      }
    );

    return res.status(200).json(mpResp.data);
  } catch (err) {
    console.error('create_preference error', err && (err.response ? err.response.data : err.stack || err.message));
    const detail = err.response && err.response.data ? err.response.data : (err.message || 'error interno');
    return res.status(500).json({ error: 'Error al crear preferencia', detail });
  }
});

module.exports = router;