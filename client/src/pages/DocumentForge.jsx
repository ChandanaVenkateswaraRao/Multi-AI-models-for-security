import { useState, useRef } from 'react';
import api from '../api/axios';
import ResultCard from '../components/shared/ResultCard';
import '../pages/Home.css';
import './DocumentForge.css';

const DOC_TYPES = ['auto', 'certificate', 'id_card', 'passport', 'degree', 'license', 'bank_statement'];

export default function DocumentForge() {
  const [file, setFile]         = useState(null);
  const [preview, setPreview]   = useState(null);
  const [docType, setDocType]   = useState('auto');
  const [uploading, setUploading] = useState(false);
  const [analysisId, setId]     = useState(null);
  const [error, setError]       = useState('');
  const inputRef = useRef();

  const handleFile = (f) => {
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setId(null);
    setError('');
  };

  const handleSubmit = async () => {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('doc_type', docType);
      const { data } = await api.post('/analyze/document', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setId(data.analysisId);
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="df-page">
      <div className="ta-bg-grid" aria-hidden="true" />
      <div className="df-content">
        <div className="ta-header">
          <div className="ta-icon-wrap" style={{ '--ic': '#3de8a0' }}>
            <span className="ta-icon">🪪</span>
          </div>
          <h1 className="ta-title">Document forgery detector</h1>
          <p className="ta-subtitle">Upload certificates, ID cards, degrees, or any official document to detect tampering</p>
        </div>

        <div className="ta-layout">
          <div className="ta-input-col">
            <div
              className={`df-dropzone ${preview ? 'has-preview' : ''}`}
              onClick={() => inputRef.current.click()}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); }}
            >
              <input ref={inputRef} type="file" hidden accept="image/*,.pdf"
                onChange={e => handleFile(e.target.files[0])} />
              {preview ? (
                <img src={preview} alt="preview" className="df-preview" />
              ) : (
                <div className="df-idle">
                  <span className="df-up-icon">↑</span>
                  <p className="df-up-title">Drop document image here</p>
                  <p className="df-up-hint">JPG, PNG, PDF — certificates, IDs, degrees</p>
                </div>
              )}
            </div>

            <div className="df-type-row">
              <label className="df-type-label">Document type</label>
              <select className="df-type-select" value={docType}
                onChange={e => setDocType(e.target.value)}>
                {DOC_TYPES.map(t => (
                  <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>

            {error && (
              <div className="ta-error">
                <span className="ta-error-dot" />
                {error}
              </div>
            )}

            <button
              className="df-submit-btn"
              onClick={handleSubmit}
              disabled={!file || uploading}
            >
              {uploading ? <><span className="ta-spinner" /> Analyzing...</> : <>Analyze document →</>}
            </button>
          </div>

          <div className="ta-result-col">
            {analysisId ? (
              <ResultCard analysisId={analysisId} />
            ) : (
              <div className="ta-placeholder">
                <div className="ta-ph-icon" style={{ color: '#3de8a0' }}>🪪</div>
                <p className="ta-ph-text">Forgery analysis will appear here</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}