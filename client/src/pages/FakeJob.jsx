import { useState, useRef } from 'react';
import api from '../api/axios';
import ResultCard from '../components/shared/ResultCard';
import './MultiInputPage.css';

const TABS = [
  { id: 'text',  label: 'Text',  icon: '✏', hint: 'Paste the job posting text' },
  { id: 'image', label: 'Image', icon: '◻', hint: 'Upload job poster or screenshot' },
];

export default function FakeJob() {
  const [tab, setTab]         = useState('text');
  const [text, setText]       = useState('');
  const [file, setFile]       = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [analysisId, setId]   = useState(null);
  const [error, setError]     = useState('');
  const inputRef = useRef();

  const handleFile = (f) => {
    if (!f) return;
    setFile(f); setPreview(URL.createObjectURL(f));
    setId(null); setError('');
  };

  const handleSubmit = async () => {
    setError(''); setId(null); setLoading(true);
    try {
      let res;
      if (tab === 'text') {
        if (text.trim().length < 20) { setError('Please enter at least 20 characters'); return; }
        res = await api.post('/analyze/text', { text, analysisType: 'fake_job' });
      } else {
        if (!file) { setError('Please select an image'); return; }
        const form = new FormData();
        form.append('file', file);
        res = await api.post('/analyze/fake-job/image', form, { headers: { 'Content-Type': 'multipart/form-data' } });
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
          <div className="mip-icon-wrap" style={{ '--c': '#ffaa5f' }}>💼</div>
          <h1 className="mip-title">Fake job detector</h1>
          <p className="mip-subtitle">Identify employment fraud, scam postings, and phishing job ads</p>
        </div>

        <div className="mip-tabs">
          {TABS.map(t => (
            <button key={t.id} className={`mip-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => { setTab(t.id); setFile(null); setPreview(null); setId(null); setError(''); }}>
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
                  placeholder="Paste the full job posting here — title, description, salary, contact details..." />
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
                <input ref={inputRef} type="file" hidden accept="image/*"
                  onChange={e => handleFile(e.target.files[0])} />
                {file && preview
                  ? <img src={preview} alt="preview" className="mip-preview-img" />
                  : <div className="mip-idle">
                      <span className="mip-up-arrow">↑</span>
                      <p className="mip-up-title">Drop job poster or screenshot</p>
                      <p className="mip-up-hint">JPG, PNG — WhatsApp forwards, posters, screenshots</p>
                    </div>}
              </div>
            )}

            {error && <div className="mip-error"><span /> {error}</div>}

            <button className="mip-submit" onClick={handleSubmit} disabled={loading}
              style={{ '--bc': '#ffaa5f' }}>
              {loading ? <><span className="mip-spinner" /> Analyzing...</> : <>Detect fake job →</>}
            </button>

            <div className="mip-examples">
              <p className="mip-examples-label">Try an example:</p>
              {[
                'URGENT HIRING! Earn ₹50,000/week from home. No experience needed. Send your Aadhaar and bank account details to apply. WhatsApp: 9999999999. Limited slots!',
                'Software Engineer at Infosys, Bangalore. 3+ years React/Node experience required. Competitive salary. Apply at careers.infosys.com.'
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
                  <span style={{ fontSize: 32, opacity: .3 }}>💼</span>
                  <p>Job fraud analysis will appear here</p>
                </div>}
          </div>
        </div>
      </div>
    </div>
  );
}