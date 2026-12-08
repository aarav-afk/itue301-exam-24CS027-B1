import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const followingStatus = { booked: 'in-transit', 'in-transit': 'out-for-delivery', 'out-for-delivery': 'delivered' };

export default function AgentPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [parcels, setParcels] = useState([]);
  const [hubs, setHubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const expireSession = useCallback(() => {
    logout();
    navigate('/', { replace: true });
  }, [logout, navigate]);

  const loadPanel = useCallback(async () => {
    setLoading(true);
    try {
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const [parcelResponse, hubResponse] = await Promise.all([api.get('/parcels', config), api.get('/hubs')]);
      setParcels(parcelResponse.data.data.parcels);
      setHubs(hubResponse.data.data.hubs);
      setError('');
    } catch (requestError) {
      if (requestError.response?.status === 401) { expireSession(); return; }
      setError(requestError.response?.data?.message || 'Unable to load the agent desk.');
    } finally {
      setLoading(false);
    }
  }, [token, expireSession]);

  useEffect(() => { loadPanel(); }, [loadPanel]);

  async function advanceParcel(parcel) {
    const status = followingStatus[parcel.status];
    if (!status) return;
    setBusyId(parcel._id);
    setError('');
    try {
      const response = await api.patch(`/parcels/${parcel._id}/status`, { status }, { headers: { Authorization: `Bearer ${token}` } });
      const updated = response.data.data.parcel;
      setParcels((current) => current.map((item) => item._id === updated._id ? { ...item, ...updated } : item));
    } catch (requestError) {
      if (requestError.response?.status === 401) { expireSession(); return; }
      setError(requestError.response?.data?.message || 'Unable to update parcel status.');
    } finally {
      setBusyId('');
    }
  }

  async function toggleHub(hub) {
    setBusyId(hub._id);
    setError('');
    try {
      const response = await api.patch(`/hubs/${hub._id}`, {}, { headers: { Authorization: `Bearer ${token}` } });
      const updated = response.data.data.hub;
      setHubs((current) => current.map((item) => item._id === updated._id ? updated : item));
    } catch (requestError) {
      if (requestError.response?.status === 401) { expireSession(); return; }
      setError(requestError.response?.data?.message || 'Unable to update this hub.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <main className="page-shell agent-shell">
      <section className="page-heading"><div><span className="eyebrow">OPERATIONS CONSOLE</span><h1>Agent desk</h1><p>Keep deliveries moving and your hubs ready.</p></div><button className="button button-secondary" onClick={loadPanel} disabled={loading}>↻ Refresh</button></section>
      {error && <p className="form-message error-message" role="alert">{error}</p>}
      <section className="agent-summary"><div className="summary-tile"><span className="eyebrow">ALL PARCELS</span><strong>{parcels.length}</strong><span className="muted">Across the network</span></div><div className="summary-tile"><span className="eyebrow">IN TRANSIT</span><strong>{parcels.filter((parcel) => ['in-transit', 'out-for-delivery'].includes(parcel.status)).length}</strong><span className="muted">Moving to customers</span></div><div className="summary-tile"><span className="eyebrow">ACTIVE HUBS</span><strong>{hubs.filter((hub) => hub.isOperational).length}<small> / {hubs.length}</small></strong><span className="muted">Operational locations</span></div></section>
      <div className="agent-columns">
        <section className="panel operations-panel"><div className="section-title"><div><span className="eyebrow">SHIPMENT QUEUE</span><h2>Parcel operations</h2></div><span className="quiet-count">{parcels.length} records</span></div>
          {loading ? <div className="empty-state"><span className="spinner" />Loading agent tools…</div> : parcels.length === 0 ? <div className="empty-state compact-empty">No parcels are waiting in the network.</div> : <div className="operation-list">{parcels.map((parcel) => <article className="operation-row" key={parcel._id}><div className="operation-main"><span className={`status-dot status-dot-${parcel.status}`} /><div><strong>{parcel.trackingId}</strong><span>{parcel.destinationCity} · {parcel.customerId?.name || 'Customer'}</span></div></div><div className="operation-action"><span className={`status-badge status-${parcel.status}`}>{parcel.status.replaceAll('-', ' ')}</span>{followingStatus[parcel.status] && <button className="button button-small button-primary" disabled={busyId === parcel._id} onClick={() => advanceParcel(parcel)}>{busyId === parcel._id ? 'Saving…' : `Mark ${followingStatus[parcel.status].replaceAll('-', ' ')}`}</button>}</div></article>)}</div>}
        </section>
        <section className="panel hub-panel"><div className="section-title"><div><span className="eyebrow">NETWORK LOCATIONS</span><h2>Hub operations</h2></div></div>{hubs.length === 0 && !loading && <p className="muted">No hubs are available.</p>}<div className="hub-list">{hubs.map((hub) => <article className="hub-row" key={hub._id}><div><strong>{hub.name}</strong><span>{hub.city} · {hub.pincode}</span><span className={`hub-state ${hub.isOperational ? 'hub-open' : 'hub-closed'}`}><i />{hub.isOperational ? 'Operational' : 'Temporarily closed'}</span></div><button className={`button button-small ${hub.isOperational ? 'button-quiet' : 'button-primary'}`} disabled={busyId === hub._id} onClick={() => toggleHub(hub)}>{busyId === hub._id ? 'Saving…' : hub.isOperational ? 'Close hub' : 'Reopen hub'}</button></article>)}</div></section>
      </div>
    </main>
  );
}
