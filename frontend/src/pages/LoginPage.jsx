import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { token, role, login } = useAuth();
  const navigate = useNavigate();
  const [isRegistering, setIsRegistering] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (token && role === 'customer') return <Navigate to="/book" replace />;
  if (token && role === 'agent') return <Navigate to="/agent" replace />;

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const path = isRegistering ? '/auth/register' : '/auth/login';
      if (isRegistering) {
        await api.post(path, { name: form.name, email: form.email, phone: form.phone, password: form.password });
      }
      const response = await api.post('/auth/login', { email: form.email, password: form.password });
      const { customer, token: accessToken } = response.data.data;
      login(customer, accessToken);
      if (customer.role === 'admin') {
        setError('Admin accounts do not use the customer or agent workspace.');
        return;
      }
      navigate(customer.role === 'agent' ? '/agent' : '/book', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to connect. Check that the API is running.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="story-label"><span className="live-dot" /> YOUR PARCEL, IN MOTION</div>
        <h1>Every delivery<br />has a <em>destination.</em></h1>
        <p>Book, follow and manage your deliveries from one simple place.</p>
        <div className="story-route"><span className="route-point" /><span className="route-line" /><span className="route-point route-point-end" /><span className="route-city route-city-start">Bengaluru</span><span className="route-city route-city-end">Your destination</span></div>
        <span className="story-index">SWIFTPARCEL NETWORK · INDIA</span>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <span className="eyebrow">{isRegistering ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</span>
          <h2>{isRegistering ? 'Get started' : 'Sign in to SwiftParcel'}</h2>
          <p className="muted">{isRegistering ? 'Create an account to book and track deliveries.' : 'Your deliveries are right where you left them.'}</p>
          <form onSubmit={handleSubmit} className="form-stack">
            {isRegistering && <label>Full name<input name="name" value={form.name} onChange={update} required minLength="2" autoComplete="name" placeholder="Your name" /></label>}
            <label>Email address<input name="email" type="email" value={form.email} onChange={update} required autoComplete="email" placeholder="you@example.com" /></label>
            {isRegistering && <label>Phone number <span className="optional">Optional</span><input name="phone" type="tel" value={form.phone} onChange={update} autoComplete="tel" placeholder="+91 98765 43210" /></label>}
            <label>Password<input name="password" type="password" value={form.password} onChange={update} required minLength={isRegistering ? 8 : undefined} autoComplete={isRegistering ? 'new-password' : 'current-password'} placeholder={isRegistering ? 'At least 8 characters' : 'Enter your password'} /></label>
            {error && <p className="form-message error-message" role="alert">{error}</p>}
            <button className="button button-primary button-wide" disabled={loading}>{loading ? 'Please wait…' : isRegistering ? 'Create customer account' : 'Sign in'} <span aria-hidden="true">→</span></button>
          </form>
          <p className="auth-switch">{isRegistering ? 'Already have an account?' : 'New to SwiftParcel?'} <button className="text-button" onClick={() => { setIsRegistering(!isRegistering); setError(''); }}>{isRegistering ? 'Sign in' : 'Create an account'}</button></p>
          <div className="auth-footnote">Secure sign-in · Passwords are encrypted</div>
        </div>
      </section>
    </main>
  );
}
