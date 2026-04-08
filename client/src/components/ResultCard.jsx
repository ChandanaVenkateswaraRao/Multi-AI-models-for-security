import { useEffect, useState } from 'react';
import api from '../api/axios';

const VERDICT_COLOR = {
  fake:      { bg: 'var(--color-background-danger)', text: 'var(--color-text-danger)' },
  real:      { bg: 'var(--color-background-success)', text: 'var(--color-text-success)' },
  uncertain: { bg: 'var(--color-background-warning)', text: 'var(--color-text-warning)' }
};

export default function ResultCard({ analysisId }) {
  const [data, setData]   = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!analysisId) return;
    let interval;
    const poll = async () => {
      try {
        const res = await api.get(`/analysis/${analysisId}`);
        setData(res.data);
        if (['completed', 'failed'].includes(res.data.status))
          clearInterval(interval);
      } catch {
        setError('Could not fetch result');
        clearInterval(interval);
      }
    };
    poll();
    interval = setInterval(poll, 2500);
    return () => clearInterval(interval);
  }, [analysisId]);

  if (error) return <p style={{ color: 'var(--color-text-danger)' }}>{error}</p>;
  if (!data)  return null;

  const { status, result, originalName, mediaType } = data;
  const color = result ? VERDICT_COLOR[result.verdict] : null;

  return (
    <div style={{ background: 'var(--color-background-primary)', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 'var(--border-radius-lg)', padding: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <p style={{ margin: 0, fontWeight: 500 }}>{originalName}</p>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-tertiary)', textTransform: 'capitalize' }}>{mediaType}</p>
        </div>
        <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 500, background: color?.bg || 'var(--color-background-secondary)', color: color?.text || 'var(--color-text-secondary)' }}>
          {status === 'completed' ? result?.verdict?.toUpperCase() : status.toUpperCase()}
        </span>
      </div>

      {status === 'processing' || status === 'pending' ? (
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>Analyzing media, please wait...</p>
      ) : status === 'completed' && result ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: 16 }}>
            {[
              { label: 'Confidence', value: `${result.confidenceScore?.toFixed(1)}%` },
              { label: 'Facial score', value: result.facialScore != null ? `${result.facialScore?.toFixed(1)}%` : 'N/A' },
              { label: 'Temporal', value: result.temporalScore != null ? `${result.temporalScore?.toFixed(1)}%` : 'N/A' }
            ].map(m => (
              <div key={m.label} style={{ background: 'var(--color-background-secondary)', borderRadius: 'var(--border-radius-md)', padding: '10px 12px' }}>
                <p style={{ margin: '0 0 4px', fontSize: 11, color: 'var(--color-text-tertiary)' }}>{m.label}</p>
                <p style={{ margin: 0, fontSize: 20, fontWeight: 500 }}>{m.value}</p>
              </div>
            ))}
          </div>

          {result.heatmapPath && (
            <div>
              <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', margin: '0 0 6px' }}>Heatmap overlay</p>
              <img
                src={`http://localhost:5000/${result.heatmapPath}`}
                alt="heatmap"
                style={{ width: '100%', borderRadius: 'var(--border-radius-md)', border: '0.5px solid var(--color-border-tertiary)' }}
              />
            </div>
          )}
        </>
      ) : (
        <p style={{ color: 'var(--color-text-danger)', fontSize: 13 }}>Analysis failed. Please try again.</p>
      )}
    </div>
  );
}