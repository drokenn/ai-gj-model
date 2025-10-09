require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');

const { uploadToCloudinary, cloudinary } = require('./services/cloudinary');
const userStore = require('./services/userStore');
const auth = require('./middleware/auth');

const app = express();
app.use(cors({ origin: ['http://localhost:3000', 'http://127.0.0.1:3000'] }));
app.use(express.json());

app.get('/', (req, res) => res.status(200).send('Backend funcionando'));

app.post('/upload', async (req, res) => {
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

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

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

    // TODO: integrar llamada real a IA (Replicate u otro). Aquí devolvemos temporalmente la misma imagen.
    const generatedUrl = originalUrl;

    let finalUrl = generatedUrl;
    if (!usedCredit) {
      // Transformación simple con texto overlay (puede necesitar ajuste según public_id)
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

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => console.log(`🚀 Backend en puerto ${PORT}`));

const paymentsRouter = require('./routes/payments');
const webhookRouter = require('./routes/webhook');

app.use('/api/payments', paymentsRouter);
app.use('/api/payments', webhookRouter);