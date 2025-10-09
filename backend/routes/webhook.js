// routes/webhook.js
const express = require('express');
const router = express.Router();

// Normalizar import de MercadoPago para distintas versiones del SDK
let mercadopago = require('mercadopago');
if (mercadopago && mercadopago.default) mercadopago = mercadopago.default;

if (typeof mercadopago.configure === 'function') {
  mercadopago.configure({ access_token: process.env.MERCADOPAGO_ACCESS_TOKEN });
} else if (mercadopago && typeof mercadopago.MercadoPago === 'function') {
  const mp = new mercadopago.MercadoPago({ access_token: process.env.MERCADOPAGO_ACCESS_TOKEN });
  mercadopago = mp;
} else {
  console.error('MercadoPago SDK no expone configure ni MercadoPago. Revisá la versión instalada.');
}

router.post('/webhook', express.json(), async (req, res) => {
  try {
    const body = req.body;

    // Extraer id de pago según el payload que reciba MercadoPago
    const paymentId = body.id || (body.data && body.data.id) || null;
    if (!paymentId) {
      console.warn('Webhook recibido sin payment id', body);
      return res.status(400).send('missing id');
    }

    // Consultar a MercadoPago para validar el pago
    const mpResponse = await mercadopago.payment.findById(paymentId);
    const payment = mpResponse.body || mpResponse;

    const externalReference = payment.external_reference || null;
    const status = payment.status || payment.status_detail || null;

    // Log para debugging y auditoría
    console.log('MP webhook received', { paymentId, externalReference, status, raw: payment });

    // TODO: aquí actualizar la orden en tu BD de forma idempotente
    // Ejemplo esquemático:
    // const order = await db.findOrderById(externalReference);
    // if (!order) { console.warn('Order not found', externalReference); }
    // if (order && order.status !== status) {
    //   await db.updateOrderStatus(externalReference, status, { paymentId, raw: payment });
    // }

    return res.status(200).send('ok');
  } catch (err) {
    console.error('Error processing MP webhook', err);
    return res.status(500).send('error');
  }
});

module.exports = router;