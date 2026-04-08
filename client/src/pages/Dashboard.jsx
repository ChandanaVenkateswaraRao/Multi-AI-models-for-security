import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import './Dashboard.css';

const VERDICT_META = {
  fake:       { label: 'FAKE',       color: '#ff4e6a', bg: 'rgba(255,78,106,0.1)',  border: 'rgba(255,78,106,0.2)'  },
  harmful:    { label: 'HARMFUL',    color: '#ff4e6a', bg: 'rgba(255,78,106,0.1)',  border: 'rgba(255,78,106,0.2)'  },
  suspicious: { label: 'SUSPICIOUS', color: '#ffaa5f', bg: 'rgba(255,170,95,0.1)',  border: 'rgba(255,170,95,0.2)'  },
  forged:     { label: 'FORGED',     color: '#ff4e6a', bg: 'rgba(255,78,106,0.1)',  border: 'rgba(255,78,106,0.2)'  },
  real:       { label: 'REAL',       color: '#3de8a0', bg: 'rgba(61,232,160,0.08)', border: 'rgba(61,232,160,0.18)' },
  authentic:  { label: 'AUTHENTIC',  color: '#3de8a0', bg: 'rgba(61,232,160,0.08)', border: 'rgba(61,232,160,0.18)' },
  safe:       { label: 'SAFE',       color: '#3de8a0', bg: 'rgba(61,232,160,0.08)', border: 'rgba(61,232,160,0.18)' },
  uncertain:  { label: 'UNCERTAIN',  color: '#ffaa5f', bg: 'rgba(255,170,95,0.08)', border: 'rgba(255,170,95,0.18)' },
  borderline: { label: 'BORDERLINE', color: '#ffaa5f', bg: 'rgba(255,170,95,0.08)', border: 'rgba(255,170,95,0.18)' },
};

const TYPE_ICON = {
  video:    '▶',
  image:    '◻',
  text:     '✦',
  document: '◈',
};

const TYPE_LABELS = {
  deepfake_image:   'Deepfake · image',
  deepfake_video:   'Deepfake · video',
  fake_news:        'Fake news',
  hate_speech:      'Hate speech',
  fake_job:         'Fake job',
  document_forgery: 'Doc forgery',
  video_summary:    'Video summary',
};

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  if (diff < 60000)    return 'just now';
  if (diff < 3600000)  return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

export default function Dashboard() {
  const [history,  setHistory]  = useState([]);
  const [page,     setPage]     = useState(1);
  const [pages,    setPages]    = useState(1);
  const [total,    setTotal]    = useState(0);
  const [loading,  setLoading]  = useState(true);
  const [deleting, setDeleting] = useState(null);
  const navigate = useNavigate();

  const load = async (p = 1) => {
    setLoading(true);
    try {
      const { data } = await api.get(`/analysis/history?page=${p}&limit=10`);
      setHistory(data.data || []);
      setPages(data.pages  || 1);
      setTotal(data.total  || 0);
      setPage(p);
    } catch {
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const del = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Delete this analysis?')) return;
    setDeleting(id);
    try {
      await api.delete(`/analysis/${id}`);
      load(page);
    } finally {
      setDeleting(null);
    }
  };

  const fakeCount    = history.filter(h => ['fake','harmful','suspicious','forged'].includes(h.result?.verdict)).length;
  const realCount    = history.filter(h => ['real','authentic','safe'].includes(h.result?.verdict)).length;
  const uncertainCount = history.filter(h => ['uncertain','borderline'].includes(h.result?.verdict)).length;

  return (
    <div className="dash-page">
      <div className="dash-bg-grid" aria-hidden="true" />

      <div className="dash-content">

        {/* ── Header ── */}
        <div className="dash-header">
          <div>
            <p className="dash-tag">◈ TruthShield AI</p>
            <h1 className="dash-title">Analysis history</h1>
            <p className="dash-subtitle">
              {total} total analyses
              {history.length > 0 && ` · last scan ${timeAgo(history[0]?.createdAt)}`}
            </p>
          </div>
          <button className="dash-new-btn" onClick={() => navigate('/')}>
            ＋ New analysis
          </button>
        </div>

        {/* ── Stat cards ── */}
        <div className="dash-stats">
          {[
            { label: 'Total scans',      value: total,          color: '#9d8fff' },
            { label: 'Fakes detected',   value: fakeCount,      color: '#ff6b84' },
            { label: 'Verified real',    value: realCount,      color: '#3de8a0' },
            { label: 'Uncertain',        value: uncertainCount, color: '#ffaa5f' },
          ].map(s => (
            <div key={s.label} className="stat-card">
              <span className="stat-value" style={{ color: s.color }}>{s.value}</span>
              <span className="stat-label">{s.label}</span>
            </div>
          ))}
        </div>

        {/* ── Table ── */}
        <div className="dash-table-wrap">
          {loading ? (
            <div className="dash-loading">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="skeleton-row" style={{ animationDelay: `${i * 0.07}s` }} />
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="dash-empty">
              <span className="empty-icon">◈</span>
              <p>No analyses yet.</p>
              <p>Upload media or paste text to get started.</p>
              <button className="dash-new-btn" style={{ marginTop: 8 }} onClick={() => navigate('/')}>
                Analyze now
              </button>
            </div>
          ) : (
            <table className="dash-table">
              <thead>
                <tr>
                  <th>File / Content</th>
                  <th>Feature</th>
                  <th>Status</th>
                  <th>Verdict</th>
                  <th>Confidence</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {history.map(item => {
                  const verdict = item.result?.verdict?.toLowerCase();
                  const vm      = verdict ? VERDICT_META[verdict] : null;
                  const icon    = TYPE_ICON[item.mediaType] || '◈';
                  const name    = item.originalName
                    || (item.inputText ? item.inputText.substring(0, 40) + '…' : item.filename || '—');

                  return (
                    <tr
                      key={item._id}
                      className="dash-row"
                      onClick={() => navigate(`/result/${item._id}`)}
                      title="Click to view full result"
                    >
                      {/* File / Content */}
                      <td>
                        <div className="td-filename">
                          <span className="file-icon">{icon}</span>
                          {name}
                        </div>
                      </td>

                      {/* Feature / type */}
                      <td>
                        <span className="type-badge">
                          {TYPE_LABELS[item.analysisType] || item.mediaType || '—'}
                        </span>
                      </td>

                      {/* Status */}
                      <td>
                        <span className={`status-badge s-${item.status}`}>
                          {item.status}
                        </span>
                      </td>

                      {/* Verdict */}
                      <td>
                        {vm ? (
                          <span
                            className="verdict-badge"
                            style={{ color: vm.color, background: vm.bg, borderColor: vm.border }}
                          >
                            {vm.label}
                          </span>
                        ) : (
                          <span className="td-muted">—</span>
                        )}
                      </td>

                      {/* Confidence */}
                      <td>
                        {item.result?.confidence_score != null ? (
                          <div className="conf-wrap">
                            <div className="conf-bar-track">
                              <div
                                className="conf-bar-fill"
                                style={{
                                  width: `${Math.min(100, item.result.confidence_score)}%`,
                                  background: vm?.color || '#7c6aff',
                                }}
                              />
                            </div>
                            <span className="conf-pct">
                              {Number(item.result.confidence_score).toFixed(1)}%
                            </span>
                          </div>
                        ) : (
                          <span className="td-muted">—</span>
                        )}
                      </td>

                      {/* Date */}
                      <td className="td-date">
                        {new Date(item.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit', month: 'short', year: 'numeric',
                        })}
                        <br />
                        <span className="td-time">
                          {new Date(item.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </span>
                      </td>

                      {/* Delete */}
                      <td>
                        <button
                          className="del-btn"
                          onClick={e => del(e, item._id)}
                          disabled={deleting === item._id}
                          title="Delete analysis"
                        >
                          {deleting === item._id ? '…' : '✕'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Pagination ── */}
        {pages > 1 && (
          <div className="dash-pagination">
            <button className="pg-btn" onClick={() => load(page - 1)} disabled={page === 1}>←</button>
            {Array.from({ length: pages }, (_, i) => i + 1).map(p => (
              <button
                key={p}
                className={`pg-btn ${p === page ? 'pg-active' : ''}`}
                onClick={() => load(p)}
              >
                {p}
              </button>
            ))}
            <button className="pg-btn" onClick={() => load(page + 1)} disabled={page === pages}>→</button>
          </div>
        )}

      </div>
    </div>
  );
}