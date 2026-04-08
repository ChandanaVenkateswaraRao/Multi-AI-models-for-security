import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './HomeHub.css';

const FEATURES = [
  {
    id:       'deepfake',
    title:    'Deepfake detector',
    desc:     'Detect AI-manipulated faces in images and videos with confidence scores',
    icon:     '◎',
    color:    '#7c6aff',
    tag:      'Image · Video',
    route:    '/detect',
    api:      'SightEngine',
  },
  {
    id:       'fake-news',
    title:    'Fake news detector',
    desc:     'Analyze articles and claims for misinformation and credibility',
    icon:     '📰',
    color:    '#ff4e6a',
    tag:      'Text',
    route:    '/fake-news',
    api:      'Gemma 3',
  },
  {
    id:       'hate-speech',
    title:    'Hate speech detector',
    desc:     'Classify text and comments for harmful, threatening, or hateful content',
    icon:     '🛡',
    color:    '#ff7b54',
    tag:      'Text',
    route:    '/hate-speech',
    api:      'ShieldGemma',
  },
  {
    id:       'fake-job',
    title:    'Fake job detector',
    desc:     'Identify scam job postings, phishing attempts, and employment fraud',
    icon:     '💼',
    color:    '#ffaa5f',
    tag:      'Text',
    route:    '/fake-job',
    api:      'Gemma 3',
  },
  {
    id:       'document',
    title:    'Document forgery',
    desc:     'Detect tampered certificates, fake IDs, forged degrees and official documents',
    icon:     '🪪',
    color:    '#3de8a0',
    tag:      'Image',
    route:    '/document-forgery',
    api:      'Gemma 3 Vision',
  },
  {
    id:       'video-summary',
    title:    'Video summarizer',
    desc:     'Generate structured AI summaries with key points and topics from any video',
    icon:     '▦',
    color:    '#378ADD',
    tag:      'Video',
    route:    '/video-summary',
    api:      'Gemma 3 Vision',
  },
];

export default function Home() {
  const { user }   = useAuth();
  const navigate   = useNavigate();

  return (
    <div className="hub-page">
      <div className="hub-bg-grid" aria-hidden="true" />
      <div className="hub-glow-1" aria-hidden="true" />
      <div className="hub-glow-2" aria-hidden="true" />

      <div className="hub-content">
        <div className="hub-hero">
          <div className="hub-badge">TruthShield AI — Content Authenticity Platform</div>
          <h1 className="hub-title">
            Detect digital<br />
            <span className="hub-accent">deception at scale</span>
          </h1>
          <p className="hub-desc">
            AI-powered tools to verify media, text, and documents — deepfakes, fake news,
            hate speech, job fraud, and document forgery in one platform.
          </p>
          {user && (
            <p className="hub-greeting">
              Welcome back, <span style={{ color: '#9d8fff' }}>{user.name}</span>
            </p>
          )}
        </div>

        <div className="hub-grid">
          {FEATURES.map((f) => (
            <div
              key={f.id}
              className="hub-card"
              onClick={() => navigate(f.route)}
              style={{ '--fc': f.color }}
            >
              <div className="hub-card-top">
                <div className="hub-card-icon">{f.icon}</div>
                <div className="hub-card-meta">
                  <span className="hub-card-tag">{f.tag}</span>
                  <span className="hub-card-api">{f.api}</span>
                </div>
              </div>
              <h3 className="hub-card-title">{f.title}</h3>
              <p className="hub-card-desc">{f.desc}</p>
              <div className="hub-card-cta">
                Analyze now <span className="hub-cta-arrow">→</span>
              </div>
            </div>
          ))}
        </div>

        <div className="hub-stats">
          {[
            { value: '7',    label: 'Detection types' },
            { value: '3',    label: 'AI models' },
            { value: '99%',  label: 'Fake news accuracy' },
            { value: '<3s',  label: 'Avg response time' },
          ].map(s => (
            <div key={s.label} className="hub-stat">
              <span className="hub-stat-value">{s.value}</span>
              <span className="hub-stat-label">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}