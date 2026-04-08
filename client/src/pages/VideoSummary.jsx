import { useState, useRef } from 'react';
import api from '../api/axios';
import ResultCard from '../components/shared/ResultCard';
import './DocumentForge.css';
import './VideoSummary.css';

export default function VideoSummary() {
  const [file, setFile]           = useState(null);
  const [uploading, setUploading] = useState(false);
  const [analysisId, setId]       = useState(null);
  const [error, setError]         = useState('');
  const inputRef = useRef();

  const handleFile = (f) => {
    if (!f) return;
    setFile(f);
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
      const { data } = await api.post('/analyze/video-summary', form, {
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
          <div className="ta-icon-wrap" style={{ '--ic': '#378ADD' }}>
            <span className="ta-icon">▦</span>
          </div>
          <h1 className="ta-title">Video summarizer</h1>
          <p className="ta-subtitle">Upload any video — get a structured AI-generated summary with key points and topics</p>
        </div>

        <div className="ta-layout">
          <div className="ta-input-col">
            <div
              className={`df-dropzone vs-dropzone ${file ? 'has-preview' : ''}`}
              onClick={() => inputRef.current.click()}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); }}
            >
              <input ref={inputRef} type="file" hidden accept="video/*"
                onChange={e => handleFile(e.target.files[0])} />

              {file ? (
                <div className="vs-file-info">
                  <span className="vs-file-icon">▶</span>
                  <div>
                    <p className="vs-file-name">{file.name}</p>
                    <p className="vs-file-size">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
                  </div>
                </div>
              ) : (
                <div className="df-idle">
                  <span className="df-up-icon">▶</span>
                  <p className="df-up-title">Drop video here</p>
                  <p className="df-up-hint">MP4, MOV, AVI, WEBM — up to 100 MB</p>
                </div>
              )}
            </div>

            {error && (
              <div className="ta-error">
                <span className="ta-error-dot" />
                {error}
              </div>
            )}

            <button
              className="vs-submit-btn"
              onClick={handleSubmit}
              disabled={!file || uploading}
            >
              {uploading
                ? <><span className="ta-spinner" /> Analyzing video...</>
                : <>Generate summary →</>}
            </button>

            <div className="vs-note">
              <span className="vs-note-icon">◎</span>
              <span>Extracts 5 key frames and analyzes them with Gemma 3 multimodal AI</span>
            </div>
          </div>

          <div className="ta-result-col">
            {analysisId ? (
              <ResultCard analysisId={analysisId} />
            ) : (
              <div className="ta-placeholder">
                <div className="ta-ph-icon" style={{ color: '#378ADD' }}>▦</div>
                <p className="ta-ph-text">Video summary will appear here</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}