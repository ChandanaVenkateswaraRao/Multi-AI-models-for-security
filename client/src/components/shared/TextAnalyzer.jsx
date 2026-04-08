import { useState } from 'react';
import api from '../../api/axios';
import ResultCard from './ResultCard';
import './TextAnalyzer.css';

const CONFIG = {
  fake_news: {
    title:       'Fake news detector',
    subtitle:    'Paste a news article, headline, or claim to check its credibility',
    placeholder: 'Paste news article, headline, or any claim here...',
    icon:        '📰',
    color:       '#7c6aff',
    minLength:   50,
  },
  hate_speech: {
    title:       'Hate speech detector',
    subtitle:    'Analyze text, comments, or captions for harmful content',
    placeholder: 'Paste text, comment, caption, or post content here...',
    icon:        '🛡',
    color:       '#ff4e6a',
    minLength:   10,
  },
  fake_job: {
    title:       'Fake job detector',
    subtitle:    'Paste a job posting to check for scam or fraud signals',
    placeholder: 'Paste the full job posting here...',
    icon:        '💼',
    color:       '#ffaa5f',
    minLength:   30,
  },
};

export default function TextAnalyzer({ analysisType }) {
  const [text, setText]         = useState('');
  const [loading, setLoading]   = useState(false);
  const [analysisId, setId]     = useState(null);
  const [error, setError]       = useState('');
  const cfg = CONFIG[analysisType];

  const handleSubmit = async () => {
    if (text.trim().length < cfg.minLength) {
      setError(`Please enter at least ${cfg.minLength} characters`);
      return;
    }
    setError('');
    setLoading(true);
    setId(null);
    try {
      const { data } = await api.post('/analyze/text', { text, analysisType });
      setId(data.analysisId);
    } catch (err) {
      setError(err.response?.data?.message || 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => { setText(''); setId(null); setError(''); };

  return (
    <div className="ta-page">
      <div className="ta-bg-grid" aria-hidden="true" />
      <div className="ta-content">

        <div className="ta-header">
          <div className="ta-icon-wrap" style={{ '--ic': cfg.color }}>
            <span className="ta-icon">{cfg.icon}</span>
          </div>
          <h1 className="ta-title">{cfg.title}</h1>
          <p className="ta-subtitle">{cfg.subtitle}</p>
        </div>

        <div className="ta-layout">
          <div className="ta-input-col">
            <div className="ta-input-wrap">
              <textarea
                className="ta-textarea"
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder={cfg.placeholder}
                rows={10}
              />
              <div className="ta-input-footer">
                <span className="ta-char-count">{text.length} chars</span>
                <div className="ta-btns">
                  {text && (
                    <button className="ta-btn-clear" onClick={handleClear}>Clear</button>
                  )}
                  <button
                    className="ta-btn-submit"
                    style={{ '--bc': cfg.color }}
                    onClick={handleSubmit}
                    disabled={loading || text.trim().length < cfg.minLength}
                  >
                    {loading ? (
                      <span className="ta-spinner" />
                    ) : (
                      <>Analyze <span className="ta-arrow">→</span></>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <div className="ta-error">
                <span className="ta-error-dot" />
                {error}
              </div>
            )}

            <div className="ta-examples">
              <p className="ta-examples-label">Try an example:</p>
              {getExamples(analysisType).map((ex, i) => (
                <button key={i} className="ta-example-btn"
                  onClick={() => { setText(ex); setId(null); }}>
                  {ex.substring(0, 60)}...
                </button>
              ))}
            </div>
          </div>

          <div className="ta-result-col">
            {analysisId ? (
              <ResultCard analysisId={analysisId} />
            ) : (
              <div className="ta-placeholder">
                <div className="ta-ph-icon" style={{ color: cfg.color }}>{cfg.icon}</div>
                <p className="ta-ph-text">Results will appear here</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function getExamples(type) {
  const examples = {
    fake_news: [
      'Scientists confirm that drinking lemon water every morning completely cures cancer within 30 days, big pharma is hiding this secret.',
      'Breaking: Government announces free electricity for all households starting next month due to new solar technology breakthrough.',
    ],
    hate_speech: [
      'I completely disagree with this government policy and think the minister should resign.',
      'This group of people should be removed from our country. They are dangerous criminals who do not belong here.',
    ],
    fake_job: [
      'URGENT HIRING! Work from home and earn $5000/week. No experience needed. Send your bank account details and Aadhaar to apply immediately. Limited slots!',
      'Software Engineer at Google. 5+ years experience in React and Node.js. Competitive salary. Apply at careers.google.com.',
    ],
  };
  return examples[type] || [];
}