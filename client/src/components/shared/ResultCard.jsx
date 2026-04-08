import { useEffect, useState } from 'react';
import api from '../../api/axios';
import './ResultCard.css';

const VERDICT_META = {
  fake:      { label: 'FAKE',      color: '#ff4e6a', bg: 'rgba(255,78,106,0.08)',  border: 'rgba(255,78,106,0.2)'  },
  real:      { label: 'REAL',      color: '#3de8a0', bg: 'rgba(61,232,160,0.06)',  border: 'rgba(61,232,160,0.2)'  },
  uncertain: { label: 'UNCERTAIN', color: '#ffaa5f', bg: 'rgba(255,170,95,0.07)',  border: 'rgba(255,170,95,0.2)'  },
  harmful:   { label: 'HARMFUL',   color: '#ff4e6a', bg: 'rgba(255,78,106,0.08)',  border: 'rgba(255,78,106,0.2)'  },
  safe:      { label: 'SAFE',      color: '#3de8a0', bg: 'rgba(61,232,160,0.06)',  border: 'rgba(61,232,160,0.2)'  },
  borderline:{ label: 'BORDERLINE',color: '#ffaa5f', bg: 'rgba(255,170,95,0.07)',  border: 'rgba(255,170,95,0.2)'  },
  suspicious:{ label: 'SUSPICIOUS',color: '#ffaa5f', bg: 'rgba(255,170,95,0.07)',  border: 'rgba(255,170,95,0.2)'  },
  forged:    { label: 'FORGED',    color: '#ff4e6a', bg: 'rgba(255,78,106,0.08)',  border: 'rgba(255,78,106,0.2)'  },
  authentic: { label: 'AUTHENTIC', color: '#3de8a0', bg: 'rgba(61,232,160,0.06)',  border: 'rgba(61,232,160,0.2)'  },
  unclear:   { label: 'UNCLEAR',   color: '#ffaa5f', bg: 'rgba(255,170,95,0.07)',  border: 'rgba(255,170,95,0.2)'  },
};

const TYPE_LABELS = {
  deepfake_image:   'Image deepfake',
  deepfake_video:   'Video deepfake',
  fake_news:        'Fake news',
  hate_speech:      'Hate speech',
  fake_job:         'Fake job',
  document_forgery: 'Document forgery',
  video_summary:    'Video summary',
};

export default function ResultCard({ analysisId, onComplete }) {
  const [data, setData]   = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!analysisId) return;
    let interval;
    const poll = async () => {
      try {
        const res = await api.get(`/analysis/${analysisId}`);
        setData(res.data);
        if (['completed', 'failed'].includes(res.data.status)) {
          clearInterval(interval);
          if (onComplete) onComplete(res.data);
        }
      } catch { setError('Could not fetch result'); clearInterval(interval); }
    };
    poll();
    interval = setInterval(poll, 2500);
    return () => clearInterval(interval);
  }, [analysisId]);

  if (error) return <div className="rc-error">{error}</div>;
  if (!data)  return null;

  const { status, result, analysisType, originalName, inputText } = data;
  const vm        = result ? VERDICT_META[result.verdict] : null;
  const typeLabel = TYPE_LABELS[analysisType] || analysisType;

  return (
    <div className="rc-wrap">
      <div className="rc-header">
        <div>
          <span className="rc-type">{typeLabel}</span>
          <p className="rc-name">{originalName || (inputText ? inputText.substring(0, 50) + '...' : 'Analysis')}</p>
          {result?.model_used && (
            <p style={{
              fontFamily: 'Space Mono, monospace', fontSize: 9,
              color: 'rgba(255,255,255,0.3)', marginTop: 2, letterSpacing: '.05em'
            }}>
              {result.model_used === 'custom_trained'
                ? '⚙ Custom ResNet50+LSTM'
                : '◈ HuggingFace API'}
            </p>
          )}
        </div>
        <span className={`rc-status s-${status}`}>{status}</span>
      </div>

      {(status === 'pending' || status === 'processing') && (
        <div className="rc-processing">
          <div className="rc-scan">
            <div className="rc-scan-line" />
          </div>
          <p className="rc-processing-text">Analyzing with AI...</p>
        </div>
      )}

      {status === 'completed' && result && (
        <div className="rc-body">

          {/* Video summary — different layout */}
          {analysisType === 'video_summary' ? (
            <VideoSummaryResult result={result} />
          ) : (
            <>
              {/* Verdict banner */}
              {vm && (
                <div className="rc-verdict" style={{ background: vm.bg, border: `1px solid ${vm.border}` }}>
                  <span className="rc-dot" style={{ background: vm.color }} />
                  <span className="rc-verdict-label" style={{ color: vm.color }}>{vm.label}</span>
                  {result.confidence_score != null && (
                    <span className="rc-score">{result.confidence_score.toFixed(1)}% confidence</span>
                  )}
                  {result.risk_level && (
                    <span className="rc-risk" style={{ color: vm.color }}>
                      Risk: {result.risk_level}
                    </span>
                  )}
                </div>
              )}

              {/* Confidence bar */}
              {result.confidence_score != null && (
                <div className="rc-bar-wrap">
                  <div className="rc-bar-track">
                    <div className="rc-bar-fill"
                      style={{ width: `${result.confidence_score}%`, background: vm?.color || '#7c6aff' }} />
                  </div>
                </div>
              )}

              {/* Metrics row */}
              <div className="rc-metrics">
                {result.facial_score      != null && <Metric label="Facial score"  value={`${result.facial_score.toFixed(1)}%`} />}
                {result.temporal_score    != null && <Metric label="Temporal"       value={`${result.temporal_score.toFixed(1)}%`} />}
                {result.credibility_score != null && <Metric label="Credibility"    value={`${result.credibility_score}%`} />}
                {result.severity          != null && <Metric label="Severity"       value={result.severity} />}
                {result.document_type     != null && <Metric label="Document type"  value={result.document_type} />}
                {result.scam_type         != null && <Metric label="Scam type"      value={result.scam_type?.replace(/_/g, ' ')} />}
              </div>

              {/* Explanation */}
              {result.explanation && (
                <div className="rc-section">
                  <p className="rc-section-title">Explanation</p>
                  <p className="rc-explanation">{result.explanation}</p>
                </div>
              )}

              {/* Red flags */}
              {result.red_flags?.length > 0 && (
                <div className="rc-section">
                  <p className="rc-section-title">Red flags</p>
                  <div className="rc-flags">
                    {result.red_flags.map((f, i) => (
                      <div key={i} className="rc-flag-item">
                        <span className="rc-flag-dot" />
                        <span>{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Claims to verify */}
              {result.claims_to_verify?.length > 0 && (
                <div className="rc-section">
                  <p className="rc-section-title">Claims to verify</p>
                  <div className="rc-flags">
                    {result.claims_to_verify.map((c, i) => (
                      <div key={i} className="rc-flag-item">
                        <span className="rc-flag-dot" style={{ background: '#ffaa5f' }} />
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tampering indicators */}
              {result.tampering_indicators?.length > 0 && (
                <div className="rc-section">
                  <p className="rc-section-title">Tampering indicators</p>
                  <div className="rc-flags">
                    {result.tampering_indicators.map((t, i) => (
                      <div key={i} className="rc-flag-item">
                        <span className="rc-flag-dot" style={{ background: '#ff4e6a' }} />
                        <span>{t}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Artifacts (deepfake) */}
              {result.artifacts?.length > 0 && (
                <div className="rc-section">
                  <p className="rc-section-title">Suspicious regions</p>
                  {result.artifacts.map((a, i) => (
                    <div key={i} className="rc-artifact">
                      <span className={`rc-severity sev-${a.severity}`}>{a.severity}</span>
                      <span>{a.region}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Recommended action */}
              {result.recommended_action && (
                <div className="rc-action">
                  <span className="rc-action-label">Recommended action</span>
                  <span className={`rc-action-value action-${result.recommended_action}`}>
                    {result.recommended_action.toUpperCase()}
                  </span>
                </div>
              )}

              {/* GradCAM heatmap — base64 (custom model) or URL (HF model) */}
              {result.heatmap_path && (
                <div className="rc-section">
                  <p className="rc-section-title">
                    {result.model_used === 'custom_trained'
                      ? '🔥 GradCAM heatmap (custom model)'
                      : 'Heatmap overlay'}
                  </p>
                  <img
                    src={result.heatmap_path.startsWith('data:')
                      ? result.heatmap_path
                      : `http://localhost:5000/${result.heatmap_path}`
                    }
                    alt="GradCAM detection heatmap"
                    style={{ width: '100%', borderRadius: 8, marginTop: 6 }}
                  />
                  {result.model_used === 'custom_trained' && (
                    <p style={{
                      fontSize: 11, color: 'rgba(255,255,255,0.3)',
                      marginTop: 6, fontFamily: 'Space Mono, monospace'
                    }}>
                      Red/yellow regions = areas that most influenced the prediction
                    </p>
                  )}
                </div>
              )}

              {/* Frame scores (video) */}
              {result.frame_scores?.length > 0 && (
                <div className="rc-section">
                  <p className="rc-section-title">Frame-by-frame scores</p>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                    {result.frame_scores.map((s, i) => (
                      <div key={i} style={{
                        background: s > 55 ? 'rgba(255,78,106,0.12)' : 'rgba(61,232,160,0.08)',
                        border: `1px solid ${s > 55 ? 'rgba(255,78,106,0.3)' : 'rgba(61,232,160,0.2)'}`,
                        borderRadius: 6, padding: '3px 8px',
                        fontFamily: 'Space Mono, monospace', fontSize: 10,
                        color: s > 55 ? '#ff4e6a' : '#3de8a0',
                      }}>
                        F{i + 1}: {s}%
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {status === 'failed' && (
        <div className="rc-failed">Analysis failed. Please try again.</div>
      )}
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="metric">
      <span className="metric-label">{label}</span>
      <span className="metric-value">{value}</span>
    </div>
  );
}

function VideoSummaryResult({ result }) {
  return (
    <div className="vs-wrap">
      {result.title && <h3 className="vs-title">{result.title}</h3>}

      <div className="vs-meta">
        {result.content_type && <span className="vs-tag">{result.content_type}</span>}
        {result.sentiment     && <span className="vs-tag">{result.sentiment}</span>}
        {result.language      && <span className="vs-tag">{result.language}</span>}
        {result.contains_sensitive_content && (
          <span className="vs-tag vs-tag-warn">Sensitive content</span>
        )}
      </div>

      {result.summary && (
        <div className="rc-section">
          <p className="rc-section-title">Summary</p>
          <p className="rc-explanation">{result.summary}</p>
        </div>
      )}

      {result.key_points?.length > 0 && (
        <div className="rc-section">
          <p className="rc-section-title">Key points</p>
          {result.key_points.map((p, i) => (
            <div key={i} className="rc-flag-item">
              <span className="rc-flag-dot" style={{ background: '#7c6aff' }} />
              <span>{p}</span>
            </div>
          ))}
        </div>
      )}

      {result.topics?.length > 0 && (
        <div className="rc-section">
          <p className="rc-section-title">Topics</p>
          <div className="vs-meta">
            {result.topics.map((t, i) => <span key={i} className="vs-tag">{t}</span>)}
          </div>
        </div>
      )}

      {result.transcript && (
        <div className="rc-section">
          <p className="rc-section-title">Transcript (Whisper)</p>
          <p className="rc-explanation" style={{ fontSize: 12, opacity: 0.6 }}>{result.transcript}</p>
        </div>
      )}
    </div>
  );
}