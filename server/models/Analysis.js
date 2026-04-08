const mongoose = require('mongoose');

const AnalysisSchema = new mongoose.Schema({
  user:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  filename:     { type: String },
  originalName: { type: String },
  mediaType:    { type: String, enum: ['image', 'video', 'text', 'document'], default: 'image' },
  filePath:     { type: String },

  analysisType: {
    type: String,
    enum: ['deepfake_image', 'deepfake_video', 'fake_news',
           'hate_speech', 'fake_job', 'document_forgery', 'video_summary'],
    required: true
  },

  inputText: { type: String },

  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending'
  },

  result: {
    // ── Universal ────────────────────────────────────────────────────────────
    verdict:            { type: String },
    confidence_score:   { type: Number },
    explanation:        { type: String },
    ai_explanation:     { type: String },

    // ── Deepfake ─────────────────────────────────────────────────────────────
    facial_score:       { type: Number },
    temporal_score:     { type: Number },
    heatmap_path:       { type: String },
    artifacts:          [{ region: String, severity: String, x: Number, y: Number }],
    indicators:         [String],
    frame_scores:       [Number],
    model_used:         { type: String },
    raw_probs:          { type: mongoose.Schema.Types.Mixed },

    // ── Text analysis ─────────────────────────────────────────────────────────
    red_flags:          [String],
    categories:         [String],
    severity:           { type: String },
    risk_level:         { type: String },
    recommended_action: { type: String },
    target_group:       { type: String },
    specific_phrases:   [String],
    shield_signal:      { type: String },
    source:             { type: String },

    // ── Fake news ─────────────────────────────────────────────────────────────
    credibility_score:  { type: Number },
    claims_to_verify:   [String],
    category:           { type: String },
    source_type:        { type: String },
    extracted_text:     { type: String },
    transcript:         { type: String },
    frames_analyzed:    { type: Number },

    // ── Fake job ──────────────────────────────────────────────────────────────
    scam_type:          { type: String },
    missing_info:       [String],

    // ── Document forgery ──────────────────────────────────────────────────────
    document_type:               { type: String },
    tampering_indicators:        [String],
    missing_security_features:   [String],

    // ── Video summary ─────────────────────────────────────────────────────────
    title:            { type: String },
    summary:          { type: String },   // ← was missing — caused blank output
    key_points:       [String],
    topics:           [String],
    sentiment:        { type: String },
    content_type:     { type: String },
    duration:         { type: Number },
    contains_sensitive_content: { type: Boolean },
    language:         { type: String },

    // ── Catch-all for any extra fields ────────────────────────────────────────
    raw: { type: mongoose.Schema.Types.Mixed }
  },

  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Analysis', AnalysisSchema);