import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Login() {
  const [form, setForm]       = useState({ email: '', password: '' });
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const { login }  = useAuth();
  const navigate   = useNavigate();

  const handleChange = (e) =>
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed — check your credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-grid-bg" aria-hidden="true" />
      <div className="auth-orb auth-orb-left"  aria-hidden="true" />
      <div className="auth-orb auth-orb-right" aria-hidden="true" />

      <div className="auth-card">

        {/* Top bar */}
        <div className="auth-topbar">
          <div className="auth-logo-row">
            <div className="auth-logo-box">◈</div>
            <span className="auth-logo-name">TruthShield AI</span>
          </div>
          <span className="auth-secure-badge">SECURE</span>
        </div>

        {/* Heading */}
        <h1 className="auth-heading">Welcome back</h1>
        <p className="auth-subheading">
          Sign in to continue protecting digital truth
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
              autoFocus
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              className="field-input"
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? (
              <span className="btn-loading">
                <span className="spinner" />
                Signing in...
              </span>
            ) : (
              <>Sign in <span className="btn-arrow">→</span></>
            )}
          </button>
        </form>

        {/* Footer */}
        <p className="auth-footer">
          No account?{' '}
          <Link to="/register" className="auth-link">Create one free</Link>
        </p>

        {/* Feature pills */}
        <div className="auth-pills">
          <span className="auth-pill">◈ Deepfake detection</span>
          <span className="auth-pill">📰 Fake news</span>
          <span className="auth-pill">💼 Job fraud</span>
          <span className="auth-pill">🛡 Hate speech</span>
          <span className="auth-pill">📄 Doc forgery</span>
        </div>
      </div>
    </div>
  );
}