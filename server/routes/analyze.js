const router   = require('express').Router();
const protect  = require('../middleware/auth');
const upload   = require('../middleware/multer');
const axios    = require('axios');
const FormData = require('form-data');
const fs       = require('fs');
const Analysis = require('../models/Analysis');

const PYTHON_URL = process.env.PYTHON_SERVICE_URL || 'http://localhost:8000';

// ── POST /api/analyze/text  (fake news · hate speech · fake job — text) ───────
router.post('/text', protect, async (req, res) => {
  const { text, analysisType } = req.body;
  if (!text || text.trim().length < 10)
    return res.status(400).json({ message: 'Text too short' });

  const typeMap = {
    fake_news:   '/analyze/fake-news',
    hate_speech: '/analyze/hate-speech',
    fake_job:    '/analyze/fake-job',
  };
  const endpoint = typeMap[analysisType];
  if (!endpoint)
    return res.status(400).json({ message: `Invalid analysisType: ${analysisType}` });

  try {
    const analysis = await Analysis.create({
      user: req.user._id, analysisType, mediaType: 'text',
      inputText: text.substring(0, 2000), status: 'processing'
    });
    _processText(analysis._id, text, endpoint);
    res.status(202).json({ analysisId: analysis._id });
  } catch (err) {
    console.error('[analyze/text]', err.message);
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/analyze/fake-news/image ─────────────────────────────────────────
router.post('/fake-news/image', protect, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  try {
    const analysis = await Analysis.create({
      user: req.user._id, analysisType: 'fake_news', mediaType: 'image',
      filename: req.file.filename, originalName: req.file.originalname,
      filePath: req.file.path, status: 'processing'
    });
    _processFile(analysis._id, req.file.path, '/analyze/fake-news/image');
    res.status(202).json({ analysisId: analysis._id });
  } catch (err) {
    console.error('[analyze/fake-news/image]', err.message);
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/analyze/fake-news/video ─────────────────────────────────────────
router.post('/fake-news/video', protect, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  try {
    const analysis = await Analysis.create({
      user: req.user._id, analysisType: 'fake_news', mediaType: 'video',
      filename: req.file.filename, originalName: req.file.originalname,
      filePath: req.file.path, status: 'processing'
    });
    _processFile(analysis._id, req.file.path, '/analyze/fake-news/video');
    res.status(202).json({ analysisId: analysis._id });
  } catch (err) {
    console.error('[analyze/fake-news/video]', err.message);
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/analyze/fake-job/image ──────────────────────────────────────────
router.post('/fake-job/image', protect, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  try {
    const analysis = await Analysis.create({
      user: req.user._id, analysisType: 'fake_job', mediaType: 'image',
      filename: req.file.filename, originalName: req.file.originalname,
      filePath: req.file.path, status: 'processing'
    });
    _processFile(analysis._id, req.file.path, '/analyze/fake-job/image');
    res.status(202).json({ analysisId: analysis._id });
  } catch (err) {
    console.error('[analyze/fake-job/image]', err.message);
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/analyze/hate-speech/video ───────────────────────────────────────
router.post('/hate-speech/video', protect, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  try {
    const analysis = await Analysis.create({
      user: req.user._id, analysisType: 'hate_speech', mediaType: 'video',
      filename: req.file.filename, originalName: req.file.originalname,
      filePath: req.file.path, status: 'processing'
    });
    _processFile(analysis._id, req.file.path, '/analyze/hate-speech/video');
    res.status(202).json({ analysisId: analysis._id });
  } catch (err) {
    console.error('[analyze/hate-speech/video]', err.message);
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/analyze/document ────────────────────────────────────────────────
router.post('/document', protect, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  try {
    const analysis = await Analysis.create({
      user: req.user._id, analysisType: 'document_forgery', mediaType: 'document',
      filename: req.file.filename, originalName: req.file.originalname,
      filePath: req.file.path, status: 'processing'
    });
    _processFile(analysis._id, req.file.path, '/detect/document',
      { doc_type: req.body.doc_type || 'auto' });
    res.status(202).json({ analysisId: analysis._id });
  } catch (err) {
    console.error('[analyze/document]', err.message);
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/analyze/video-summary ───────────────────────────────────────────
router.post('/video-summary', protect, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  try {
    const analysis = await Analysis.create({
      user: req.user._id, analysisType: 'video_summary', mediaType: 'video',
      filename: req.file.filename, originalName: req.file.originalname,
      filePath: req.file.path, status: 'processing'
    });
    _processFile(analysis._id, req.file.path, '/analyze/video-summary');
    res.status(202).json({ analysisId: analysis._id });
  } catch (err) {
    console.error('[analyze/video-summary]', err.message);
    res.status(500).json({ message: err.message });
  }
});

// ── Helpers ───────────────────────────────────────────────────────────────────
async function _processText(id, text, endpoint) {
  try {
    const { data } = await axios.post(
      `${PYTHON_URL}${endpoint}`,
      { text },
      { headers: { 'Content-Type': 'application/json' }, timeout: 90000 }
    );
    await Analysis.findByIdAndUpdate(id, { status: 'completed', result: data });
    console.log(`[analyze] ✓ ${endpoint} → ${data.verdict} (${data.confidence_score}%)`);
  } catch (err) {
    console.error(`[_processText] ${endpoint}: ${err.message}`);
    await Analysis.findByIdAndUpdate(id, { status: 'failed' });
  }
}

async function _processFile(id, filePath, endpoint, extraFields = {}) {
  try {
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));
    for (const [k, v] of Object.entries(extraFields)) form.append(k, v);

    const timeout = endpoint === '/analyze/video-summary' ? 300000 : 120000;
    const { data } = await axios.post(
      `${PYTHON_URL}${endpoint}`,
      form,
      { headers: form.getHeaders(), timeout }
    );
    await Analysis.findByIdAndUpdate(id, { status: 'completed', result: data });
    console.log(`[analyze] ✓ ${endpoint} → ${data.verdict || data.title || 'done'}`);
  } catch (err) {
    console.error(`[_processFile] ${endpoint}: ${err.message}`);
    await Analysis.findByIdAndUpdate(id, { status: 'failed' });
  }
}

module.exports = router;