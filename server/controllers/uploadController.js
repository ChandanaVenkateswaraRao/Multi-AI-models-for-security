const Analysis = require('../models/Analysis');
const axios    = require('axios');
const FormData = require('form-data');
const fs       = require('fs');
const path     = require('path');

const PYTHON_URL = process.env.PYTHON_SERVICE_URL || 'http://localhost:8000';
const VIDEO_EXTS = ['.mp4', '.avi', '.mov', '.webm'];

exports.uploadMedia = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const ext          = path.extname(req.file.originalname).toLowerCase();
    const mediaType    = VIDEO_EXTS.includes(ext) ? 'video' : 'image';
    const analysisType = mediaType === 'video' ? 'deepfake_video' : 'deepfake_image';

    // mode: 'api' (HuggingFace ViT) | 'custom' (trained ResNet+LSTM)
    const mode = req.body.mode === 'custom' ? 'custom' : 'api';

    const analysis = await Analysis.create({
      user:         req.user._id,
      filename:     req.file.filename,
      originalName: req.file.originalname,
      mediaType,
      analysisType,
      filePath:     req.file.path,
      status:       'pending'
    });

    res.status(202).json({ analysisId: analysis._id, mode });

    processAsync(analysis._id, req.file.path, mediaType, mode);

  } catch (err) {
    console.error('[uploadController]', err.message);
    res.status(500).json({ message: err.message });
  }
};

async function processAsync(id, filePath, mediaType, mode = 'api') {
  try {
    await Analysis.findByIdAndUpdate(id, { status: 'processing' });

    try {
      await axios.get(`${PYTHON_URL}/health`, { timeout: 5000 });
    } catch {
      console.error('[uploadController] Python service unreachable at', PYTHON_URL);
      await Analysis.findByIdAndUpdate(id, { status: 'failed' });
      return;
    }

    const form = new FormData();
    form.append('file',       fs.createReadStream(filePath));
    form.append('media_type', mediaType);

    // Route to either HuggingFace ViT or custom trained model
    const endpoint = mode === 'custom' ? '/detect/custom' : '/detect';
    console.log(`[uploadController] mode=${mode} → ${endpoint}`);

    const { data } = await axios.post(
      `${PYTHON_URL}${endpoint}`,
      form,
      { headers: form.getHeaders(), timeout: 180000 }
    );

    await Analysis.findByIdAndUpdate(id, {
      status: 'completed',
      result: {
        verdict:          data.verdict,
        confidence_score: data.confidence_score,
        facial_score:     data.facial_score,
        temporal_score:   data.temporal_score,
        heatmap_path:     data.heatmap_path,   // base64 inline for custom model
        artifacts:        data.artifacts || [],
        explanation:      data.explanation || '',
        indicators:       data.indicators || [],
        model_used:       data.model_used || (mode === 'custom' ? 'custom_trained' : 'hf_vit'),
        frame_scores:     data.frame_scores || [],
        raw_probs:        data.raw_probs || null,
      }
    });

    console.log(`[uploadController] ✓ ${id} → ${data.verdict} (${data.confidence_score}%) [${mode}]`);

  } catch (err) {
    console.error('[uploadController] async failed:', err.message);
    try {
      await Analysis.findByIdAndUpdate(id, { status: 'failed' });
    } catch (e) {
      console.error('[uploadController] could not mark failed:', e.message);
    }
  }
}