import { useEffect, useMemo, useState } from 'react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const [hubs, setHubs] = useState([]);
  const [form, setForm] = useState({ originHubId: '', destinationCity: '', weightKg: '1', serviceType: 'standard' });
  const [loadingHubs, setLoadingHubs] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    api.get('/hubs').then((response) => {
      const availableHubs = response.data.data.hubs.filter((hub) => hub.isOperational);
      setHubs(availableHubs);
      setForm((current) => ({ ...current, originHubId: current.originHubId || availableHubs[0]?._id || '' }));
    }).catch((requestError) => {
      if (requestError.response?.status === 401) { logout(); window.location.assign('/'); return; }
      setError('Unable to load hubs. Please try again.');
    }).finally(() => setLoadingHubs(false));
  }, [logout]);

  const estimatedCharge = useMemo(() => {
    const weight = Number(form.weightKg);
    if (!Number.isFinite(weight) || weight <= 0) return 0;
    const base = 50 + 20 * weight;
    return Math.round(form.serviceType === 'express' ? base * 1.5 : base);
  }, [form.weightKg, form.serviceType]);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setBooking(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setBooking(null);
    try {
      const response = await api.post('/parcels', form, { headers: { Authorization: `Bearer ${token}` } });
      setBooking(response.data.data.parcel);
    } catch (requestError) {
      if (requestError.response?.status === 401) { logout(); window.location.assign('/'); return; }
      setError(requestError.response?.data?.message || 'Unable to book this parcel. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="page-heading"><div><span className="eyebrow">SHIP SOMETHING</span><h1>Book a parcel</h1><p>Tell us where it’s going. We’ll take it from here.</p></div><div className="heading-icon">↗</div></section>
      <div className="booking-layout">
        <form className="panel booking-form" onSubmit={handleSubmit}>
          <div className="panel-heading"><span className="step-number">01</span><div><h2>Delivery details</h2><p>Choose a hub and tell us about your parcel.</p></div></div>
          <div className="form-stack">
            <label>Origin hub<select name="originHubId" value={form.originHubId} onChange={update} required disabled={loadingHubs || hubs.length === 0}><option value="">{loadingHubs ? 'Loading hubs…' : 'Select an operational hub'}</option>{hubs.map((hub) => <option value={hub._id} key={hub._id}>{hub.name} · {hub.city}</option>)}</select></label>
            <label>Destination city<input name="destinationCity" value={form.destinationCity} onChange={update} required minLength="2" placeholder="Where should we deliver?" /></label>
            <div className="form-row">
              <label>Parcel weight<input name="weightKg" type="number" value={form.weightKg} onChange={update} required min="0.1" max="30" step="0.1" /><span className="field-hint">Between 0.1 kg and 30 kg</span></label>
              <label>Service type<select name="serviceType" value={form.serviceType} onChange={update}><option value="standard">Standard</option><option value="express">Express · 1.5× faster</option></select></label>
            </div>
            {error && <p className="form-message error-message" role="alert">{error}</p>}
            {booking && <div className="form-message success-message" role="status">Parcel booked. Tracking ID: <strong>{booking.trackingId}</strong></div>}
            <button className="button button-primary button-wide" disabled={saving || loadingHubs || hubs.length === 0}>{saving ? 'Booking parcel…' : 'Confirm booking'} <span aria-hidden="true">→</span></button>
          </div>
        </form>
        <aside className="panel estimate-panel">
          <span className="eyebrow">YOUR ESTIMATE</span>
          <div className="estimate-price">₹{estimatedCharge}<span>INR</span></div>
          <p>Final charge is calculated by the server when your parcel is booked.</p>
          <div className="estimate-rule" />
          <div className="estimate-line"><span>Base rate</span><strong>₹50 + ₹20/kg</strong></div>
          <div className="estimate-line"><span>Service</span><strong>{form.serviceType === 'express' ? 'Express · 1.5×' : 'Standard'}</strong></div>
          <div className="estimate-note"><span>✓</span> No hidden fees. The estimate is rounded to the nearest rupee.</div>
        </aside>
      </div>
    </main>
  );
}
