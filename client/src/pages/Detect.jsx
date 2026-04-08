import { useState, useRef, useEffect } from 'react';
import api from '../api/axios';
import ResultCard from '../components/shared/ResultCard';
import './Detect.css';

// ── Mode config ───────────────────────────────────────────────────────────────
const MODES = [
  {
    id:       'api',
    label:    'HuggingFace API',
    icon:     '◈',
    badge:    'ViT Model',
    desc:     'prithivMLmods Vision Transformer — general deepfake detection, no GPU required',
    color:    '#378ADD',
    colorBg:  'rgba(55,138,221,0.08)',
    colorBdr: 'rgba(55,138,221,0.25)',
  },
  {
    id:       'custom',
    label:    'My Trained Model',
    icon:     '⚙',
    badge:    'ResNet50 + LSTM',
    desc:     'Your deepfake_video_model.pth — trained on FaceForensics++ with GradCAM heatmap',
    color:    '#7C6AFF',
    colorBg:  'rgba(124,106,255,0.08)',
    colorBdr: 'rgba(124,106,255,0.25)',
  },
];

export default function Detect() {
  const [mode, setMode]         = useState('api');
  const [file, setFile]         = useState(null);
  const [preview, setPreview]   = useState(null);
  const [isVideo, setIsVideo]   = useState(false);
  const [loading, setLoading]   = useState(false);
  const [analysisId, setId]     = useState(null);
  const [error, setError]       = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();

  // Reset result when mode changes
  useEffect(() => { setId(null); setError(''); }, [mode]);

  const handleFile = (f) => {
    if (!f) return;
    const videoTypes = ['video/mp4', 'video/quicktime', 'video/avi', 'video/webm', 'video/x-matroska'];
    const isVid = videoTypes.some(t => f.type.startsWith(t)) ||
                  /\.(mp4|mov|avi|webm|mkv)$/i.test(f.name);
    setFile(f);
    setIsVideo(isVid);
    setPreview(isVid ? null : URL.createObjectURL(f));
    setId(null);
    setError('');
  };

  const handleSubmit = async () => {
    if (!file) { setError('Please select an image or video file'); return; }
    setError(''); setId(null); setLoading(true);

    try {
      const form = new FormData();
      form.append('file', file);
      form.append('mode', mode);   // ← tells backend which model to use

      const res = await api.post('/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setId(res.data.analysisId);
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed. Is the server running?');
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    setFile(null); setPreview(null); setIsVideo(false);
    setId(null); setError('');
  };

  const activeMode = MODES.find(m => m.id === mode);

  return (
    <div className="detect-page">
      <div className="detect-bg" aria-hidden="true" />
      <div className="detect-content">

        {/* ── Header ── */}
        <div className="detect-header">
          <div className="detect-icon-wrap">🎭</div>
          <h1 className="detect-title">Deepfake detector</h1>
          <p className="detect-subtitle">Upload an image or video — choose your detection model below</p>
        </div>

        {/* ── Model toggle ── */}
        <div className="detect-mode-row">
          {MODES.map(m => (
            <button
              key={m.id}
              className={`detect-mode-card ${mode === m.id ? 'active' : ''}`}
              style={mode === m.id ? {
                borderColor: m.colorBdr,
                background:  m.colorBg,
              } : {}}
              onClick={() => setMode(m.id)}
            >
              <div className="detect-mode-top">
                <span className="detect-mode-icon" style={{ color: m.color }}>{m.icon}</span>
                <span className="detect-mode-label">{m.label}</span>
                <span className="detect-mode-badge" style={{ color: m.color, background: m.colorBg, border: `1px solid ${m.colorBdr}` }}>
                  {m.badge}
                </span>
                {mode === m.id && (
                  <span className="detect-mode-active-dot" style={{ background: m.color }} />
                )}
              </div>
              <p className="detect-mode-desc">{m.desc}</p>
            </button>
          ))}
        </div>

        {/* Custom model note */}
        {/* {mode === 'custom' && (
          <div className="detect-custom-note">
            <span className="detect-note-icon">◎</span>
            <span>
              Ensure <code>deepfake_video_model.pth</code> is in your <code>python_service/</code> folder.
              Results include a <strong>GradCAM heatmap</strong> showing which regions triggered detection.
            </span>
          </div>
        )} */}

        {/* ── Main layout ── */}
        <div className="detect-layout">

          {/* Left — upload */}
          <div className="detect-left">

            {/* Drop zone */}
            <div
              className={`detect-drop ${dragOver ? 'drag-over' : ''} ${file ? 'has-file' : ''}`}
              style={file ? { borderColor: activeMode.colorBdr } : {}}
              onClick={() => fileRef.current.click()}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
            >
              <input
                ref={fileRef}
                type="file"
                hidden
                accept="image/*,video/*,.mp4,.mov,.avi,.webm"
                onChange={e => handleFile(e.target.files[0])}
              />

              {!file && (
                <div className="detect-drop-idle">
                  <span className="detect-drop-arrow">↑</span>
                  <p className="detect-drop-title">Drop image or video here</p>
                  <p className="detect-drop-hint">JPG, PNG, MP4, MOV, AVI — up to 100 MB</p>
                </div>
              )}

              {file && !isVideo && preview && (
                <img src={preview} alt="preview" className="detect-preview-img" />
              )}

              {file && isVideo && (
                <div className="detect-video-info">
                  <span className="detect-video-icon" style={{ color: activeMode.color }}>▶</span>
                  <div>
                    <p className="detect-file-name">{file.name}</p>
                    <p className="detect-file-size">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
                    {mode === 'custom' && (
                      <p className="detect-file-note" style={{ color: activeMode.color }}>
                        ResNet50+LSTM · {8} frames · GradCAM output
                      </p>
                    )}
                    {mode === 'api' && (
                      <p className="detect-file-note" style={{ color: activeMode.color }}>
                        ViT · 6 frames · frame-by-frame analysis
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            {error && (
              <div className="detect-error">
                <span className="detect-error-dot" />
                {error}
              </div>
            )}

            <div className="detect-actions">
              {file && (
                <button className="detect-clear" onClick={clear}>
                  Clear
                </button>
              )}
              <button
                className="detect-submit"
                style={{ background: activeMode.color }}
                onClick={handleSubmit}
                disabled={loading || !file}
              >
                {loading
                  ? <><span className="detect-spinner" /> Analyzing...</>
                  : <>{activeMode.icon} Analyze with {activeMode.label} →</>
                }
              </button>
            </div>

            {/* Mode info box */}
            <div className="detect-info-box" style={{ borderColor: activeMode.colorBdr, background: activeMode.colorBg }}>
              <p className="detect-info-title" style={{ color: activeMode.color }}>
                {activeMode.icon}  {activeMode.label}
              </p>
              <p className="detect-info-desc">{activeMode.desc}</p>
              {mode === 'custom' && (
                <div className="detect-info-features">
                  <span>✓ GradCAM heatmap overlay</span>
                  <span>✓ Per-frame confidence scores</span>
                  <span>✓ LSTM temporal analysis</span>
                  <span>✓ Trained on FaceForensics++</span>
                </div>
              )}
              {mode === 'api' && (
                <div className="detect-info-features">
                  <span>✓ No GPU required</span>
                  <span>✓ ~92% accuracy on standard deepfakes</span>
                  <span>✓ General-purpose ViT classifier</span>
                  <span>✓ Downloads once, runs locally</span>
                </div>
              )}
            </div>
          </div>

          {/* Right — results */}
          <div className="detect-right">
            {analysisId
              ? <ResultCard analysisId={analysisId} />
              : (
                <div className="detect-placeholder">
                  <span style={{ fontSize: 32, opacity: 0.2 }}>🎭</span>
                  <p>Detection results appear here</p>
                  <p className="detect-placeholder-sub">
                    Using: {activeMode.label}
                  </p>
                </div>
              )
            }
          </div>
        </div>
      </div>
    </div>
  );
}