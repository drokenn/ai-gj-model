const express = require('express');
const router = express.Router();

// Normalizar import de MercadoPago para distintas versiones del SDK
let mercadopago = require('mercadopago');
if (mercadopago && mercadopago.default) mercadopago = mercadopago.default;

if (typeof mercadopago.configure === 'function') {
  mercadopago.configure({ access_token: process.env.MERCADOPAGO_ACCESS_TOKEN });
} else if (mercadopago && typeof mercadopago.MercadoPago === 'function') {
  // versión del SDK que exporta una clase MercadoPago
  const mp = new mercadopago.MercadoPago({ access_token: process.env.MERCADOPAGO_ACCESS_TOKEN });
  mercadopago = mp;
} else {
  console.error('MercadoPago SDK no expone configure ni MercadoPago. Revisá la versión instalada.');
}

// body: { items: [{title, unit_price, quantity}], payer: {email}, external_reference }
router.post('/create_preference', express.json(), async (req, res) => {
  try {
    const { items, payer, external_reference } = req.body;
    const preference = {
      items,
      payer,
      external_reference,
      back_urls: {
        success: `${process.env.FRONTEND_URL || 'https://tu-frontend.com'}/payment-success`,
        failure: `${process.env.FRONTEND_URL || 'https://tu-frontend.com'}/payment-failure`,
        pending: `${process.env.FRONTEND_URL || 'https://tu-frontend.com'}/payment-pending`
      },
      auto_return: 'approved'
    };
    const response = await mercadopago.preferences.create(preference);
    return res.json({ preferenceId: response.body.id, init_point: response.body.init_point });
  } catch (err) {
    console.error('create_preference error', err);
    res.status(500).json({ error: 'Could not create preference' });
  }
});

module.exports = router;