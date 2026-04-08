import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

function getStrength(p) {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 6)  s++;
  if (p.length >= 10) s++;
  if (/[A-Z]/.test(p) && /[0-9]/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

const STRENGTH_META = [
  { label: 'Too short', color: '#ff4e6a' },
  { label: 'Weak',      color: '#ff4e6a' },
  { label: 'Fair',      color: '#ffaa5f' },
  { label: 'Good',      color: '#3de8a0' },
  { label: 'Strong',    color: '#3de8a0' },
];

const SEGMENT_COLORS = [
  ['rgba(255,78,106,0.15)', 'rgba(255,78,106,0.15)', 'rgba(255,78,106,0.15)', 'rgba(255,78,106,0.15)'],
  ['#ff4e6a', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.07)'],
  ['#ffaa5f', '#ffaa5f', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.07)'],
  ['#3de8a0', '#3de8a0', '#3de8a0', 'rgba(255,255,255,0.07)'],
  ['#3de8a0', '#3de8a0', '#3de8a0', '#3de8a0'],
];

export default function Register() {
  const [form, setForm]       = useState({ name: '', email: '', password: '' });
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed]   = useState(false);
  const { register } = useAuth();
  const navigate     = useNavigate();

  const handleChange = (e) =>
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const strength = getStrength(form.password);
  const sMeta    = STRENGTH_META[strength];
  const sColors  = SEGMENT_COLORS[strength];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim())        { setError('Full name is required'); return; }
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (!agreed)                  { setError('Please accept the terms to continue'); return; }
    setLoading(true);
    try {
      await register(form.name.trim(), form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed — try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-grid-bg" aria-hidden="true" />
      <div className="auth-orb auth-orb-left"  aria-hidden="true" />
      <div className="auth-orb auth-orb-right" aria-hidden="true" />

      <div className="auth-card auth-card-wide">

        {/* Top bar */}
        <div className="auth-topbar">
          <div className="auth-logo-row">
            <div className="auth-logo-box">◈</div>
            <span className="auth-logo-name">TruthShield AI</span>
          </div>
          <span className="auth-secure-badge">FREE</span>
        </div>

        {/* Heading */}
        <h1 className="auth-heading">Create account</h1>
        <p className="auth-subheading">
          Join thousands protecting digital authenticity with AI
        </p>

        {/* Error */}
        {error && (
          <div className="auth-error" role="alert">
            <span className="error-dot" />
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="field-group">
            <label className="field-label" htmlFor="name">Full name</label>
            <input
              id="name"
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              className="field-input"
              placeholder="Your full name"
              autoComplete="name"
              required
              autoFocus
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              className="field-input"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="field-group">
            <div className="field-label-row">
              <label className="field-label" htmlFor="password">Password</label>
              {form.password && (
                <span className="strength-label" style={{ color: sMeta.color }}>
                  {sMeta.label}
                </span>
              )}
            </div>
            <input
              id="password"
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              className="field-input"
              placeholder="Min 6 characters"
              autoComplete="new-password"
              required
            />
            {form.password && (
              <div className="strength-bar">
                {sColors.map((c, i) => (
                  <div key={i} className="strength-segment" style={{ background: c }} />
                ))}
              </div>
            )}
          </div>

          <label className="auth-checkbox-row">
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
            />
            <span>
              I agree to the{' '}
              <Link to="/terms" className="auth-link">Terms of Service</Link>
              {' '}and{' '}
              <Link to="/privacy" className="auth-link">Privacy Policy</Link>
            </span>
          </label>

          <button
            type="submit"
            className="auth-btn"
            disabled={loading || !agreed}
          >
            {loading ? (
              <span className="btn-loading">
                <span className="spinner" />
                Creating account...
              </span>
            ) : (
              <>Create account <span className="btn-arrow">→</span></>
            )}
          </button>
        </form>

        {/* Footer */}
        <p className="auth-footer">
          Already have an account?{' '}
          <Link to="/login" className="auth-link">Sign in</Link>
        </p>

        {/* Feature pills */}
        <div className="auth-pills">
          <span className="auth-pill">◈ Deepfake detection</span>
          <span className="auth-pill">📰 Fake news</span>
          <span className="auth-pill">💼 Job fraud</span>
          <span className="auth-pill">🛡 Hate speech</span>
          <span className="auth-pill">📄 Doc forgery</span>
          <span className="auth-pill">▶ Video summary</span>
        </div>
      </div>
    </div>
  );
}