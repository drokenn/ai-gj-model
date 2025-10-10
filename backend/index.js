// backend/index.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const favicon = require('serve-favicon');
const path = require('path');

// servicios y middlewares propios
const { uploadToCloudinary, cloudinary } = require('./services/cloudinary');
const userStore = require('./services/userStore');
const auth = require('./middleware/auth');

// routers (declarar antes de montarlos abajo)
const paymentsRouter = require('./routes/payments'); // router para create_preference, etc.
const webhookRouter = require('./routes/webhook');   // router.post('/webhook') — espera raw body

const app = express();

// seguridad, logs y límites
app.use(helmet());
app.use(morgan('dev'));
app.set('trust proxy', true);
app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false
}));

// static / favicon (asegurate que public/favicon.ico exista o comenta la línea)
try {
  app.use(favicon(path.join(__dirname, 'public', 'favicon.ico')));
} catch (e) {
  // si no existe, no rompas el servidor
  console.warn('Favicon no encontrado, continuar sin favicon');
}

// CORS (ajusta orígenes según necesites)
app.use(cors({ origin: ['http://localhost:3000', 'http://127.0.0.1:3000'] }));

// IMPORTANT: Exponer raw solo para la ruta pública /api/payments/webhook
// Esto debe ir ANTES de app.use(express.json()), para que el middleware raw capture el body tal cual.
app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }));

// Montar routers UNA vez bajo /api/payments
// monta primero el paymentsRouter (APIs normales) y luego el webhookRouter
app.use('/api/payments', paymentsRouter); // rutas JSON normal dentro de paymentsRouter
app.use('/api/payments', webhookRouter);  // webhookRouter tiene router.post('/webhook') y recibirá raw

// Parsers globales para el resto de rutas
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Multer (si lo necesitas para uploads en endpoints que usan upload.single)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Rutas públicas simples
app.get('/', (req, res) => res.status(200).send('Backend funcionando'));
app.get('/health', (req, res) => res.status(200).json({ ok: true, env: process.env.NODE_ENV || 'development' }));

// Upload por URL
app.post('/upload', express.json(), async (req, res) => {
  try {
    const { imageUrl } = req.body;
    if (!imageUrl) return res.status(400).json({ error: 'Falta imageUrl' });
    const result = await cloudinary.uploader.upload(imageUrl, { folder: 'ai-fit-model' });
    return res.json({ url: result.secure_url });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Upload por formulario (file)
app.post('/upload-file', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file' });
    const result = await uploadToCloudinary(req.file.buffer, 'ai-fit-model/originals');
    return res.json({ uploadedUrl: result.secure_url });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Generación protegida (ejemplo)
app.post('/generate', auth, upload.single('image'), async (req, res) => {
  try {
    const uid = req.user.uid;
    userStore.createUser(uid, req.user.email);

    let originalUrl = req.body.imageUrl;
    if (!originalUrl && req.file) {
      const up = await uploadToCloudinary(req.file.buffer, 'ai-fit-model/originals');
      originalUrl = up.secure_url;
    }
    if (!originalUrl) return res.status(400).json({ error: 'No image provided' });

    const usedCredit = userStore.consumeCredit(uid);
    const generatedUrl = originalUrl; // TODO: integrar IA
    let finalUrl = generatedUrl;
    if (!usedCredit) {
      finalUrl = cloudinary.url(generatedUrl, {
        transformation: [
          { width: 1000, crop: 'limit' },
          {
            overlay: { text: 'AI FIT MODEL', font_family: 'Arial', font_size: 48, color: '#ffffff' },
            gravity: 'south_east',
            x: 20,
            y: 20,
            opacity: 60
          }
        ]
      });
    }

    return res.json({ generatedUrl: finalUrl, usedCredit });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Handler global de errores
app.use((err, req, res, next) => {
  console.error('Unexpected error', err && (err.stack || err));
  if (!res.headersSent) {
    res.status(500).json({ error: 'internal_server_error' });
  }
});

// Graceful shutdown
function shutdown() {
  console.log('Shutting down server...');
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => console.log(`🚀 Backend en puerto ${PORT}`));