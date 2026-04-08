import { useState, useRef } from 'react';
import api from '../api/axios';
import ResultCard from '../components/shared/ResultCard';
import './MultiInputPage.css';

const TABS = [
  { id: 'text',  label: 'Text',  icon: '✏', hint: 'Paste comment, caption, or post' },
  { id: 'video', label: 'Video', icon: '▶', hint: 'Upload video — speech transcribed automatically' },
];

export default function HateSpeech() {
  const [tab, setTab]         = useState('text');
  const [text, setText]       = useState('');
  const [file, setFile]       = useState(null);
  const [loading, setLoading] = useState(false);
  const [analysisId, setId]   = useState(null);
  const [error, setError]     = useState('');
  const inputRef = useRef();

  const handleFile = (f) => {
    if (!f) return;
    setFile(f); setId(null); setError('');
  };

  const handleSubmit = async () => {
    setError(''); setId(null); setLoading(true);
    try {
      let res;
      if (tab === 'text') {
        if (text.trim().length < 5) { setError('Please enter some text'); return; }
        res = await api.post('/analyze/text', { text, analysisType: 'hate_speech' });
      } else {
        if (!file) { setError('Please select a video file'); return; }
        const form = new FormData();
        form.append('file', file);
        res = await api.post('/analyze/hate-speech/video', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      setId(res.data.analysisId);
    } catch (err) {
      setError(err.response?.data?.message || 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mip-page">
      <div className="mip-bg" aria-hidden="true" />
      <div className="mip-content">
        <div className="mip-header">
          <div className="mip-icon-wrap" style={{ '--c': '#ff7b54' }}>🛡</div>
          <h1 className="mip-title">Hate speech detector</h1>
          <p className="mip-subtitle">
            Detect harmful, threatening, or hateful content from text or video
          </p>
        </div>

        <div className="mip-tabs">
          {TABS.map(t => (
            <button key={t.id} className={`mip-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => { setTab(t.id); setFile(null); setId(null); setError(''); }}>
              <span className="mip-tab-icon">{t.icon}</span>{t.label}
            </button>
          ))}
        </div>

        <div className="mip-layout">
          <div className="mip-input-col">
            {tab === 'text' ? (
              <div className="mip-textarea-wrap">
                <textarea className="mip-textarea" value={text}
                  onChange={e => setText(e.target.value)} rows={9}
                  placeholder="Paste comment, social media post, message, caption, or any text content..." />
                <div className="mip-textarea-footer">
                  <span className="mip-char">{text.length} chars</span>
                  {text && <button className="mip-clear" onClick={() => setText('')}>Clear</button>}
                </div>
              </div>
            ) : (
              <div className={`mip-dropzone ${file ? 'has-file' : ''}`}
                onClick={() => inputRef.current.click()}
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); }}>
                <input ref={inputRef} type="file" hidden accept="video/*"
                  onChange={e => handleFile(e.target.files[0])} />
                {file
                  ? <div className="mip-file-info">
                      <span className="mip-file-icon">▶</span>
                      <div>
                        <p className="mip-file-name">{file.name}</p>
                        <p className="mip-file-size">{(file.size/1024/1024).toFixed(1)} MB</p>
                      </div>
                    </div>
                  : <div className="mip-idle">
                      <span className="mip-up-arrow">↑</span>
                      <p className="mip-up-title">Drop video file here</p>
                      <p className="mip-up-hint">MP4, MOV, AVI — audio transcribed via Whisper AI</p>
                    </div>}
              </div>
            )}

            {tab === 'video' && (
              <div className="mip-info-box">
                <span className="mip-info-icon">◎</span>
                <span>Audio is automatically transcribed using OpenAI Whisper, then analyzed for harmful content</span>
              </div>
            )}

            {error && <div className="mip-error"><span /> {error}</div>}

            <button className="mip-submit" onClick={handleSubmit} disabled={loading}
              style={{ '--bc': '#ff7b54' }}>
              {loading
                ? <><span className="mip-spinner" /> {tab === 'video' ? 'Transcribing & analyzing...' : 'Analyzing...'}</>
                : <>Analyze content →</>}
            </button>

            <div className="mip-examples">
              <p className="mip-examples-label">Try an example:</p>
              {[
                'I strongly disagree with this government policy and think it should be repealed immediately.',
                'These people from that community are dangerous criminals and should be removed from our country.'
              ].map((ex, i) => (
                <button key={i} className="mip-example-btn"
                  onClick={() => { setTab('text'); setText(ex); }}>
                  {ex.substring(0, 70)}...
                </button>
              ))}
            </div>
          </div>

          <div className="mip-result-col">
            {analysisId
              ? <ResultCard analysisId={analysisId} />
              : <div className="mip-placeholder">
                  <span style={{ fontSize: 32, opacity: .3 }}>🛡</span>
                  <p>Safety analysis will appear here</p>
                </div>}
          </div>
        </div>
      </div>
    </div>
  );
}