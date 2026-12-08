import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ParcelCard from '../components/ParcelCard.jsx';

const filters = ['all', 'booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];

export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [parcels, setParcels] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const expireSession = useCallback(() => {
    logout();
    navigate('/', { replace: true });
  }, [logout, navigate]);

  useEffect(() => {
    let isMounted = true;
    api.get('/parcels/my', { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => { if (isMounted) setParcels(response.data.data.parcels); })
      .catch((requestError) => {
        if (requestError.response?.status === 401) { expireSession(); return; }
        if (isMounted) setError('Unable to load your parcels. Please try again.');
      })
      .finally(() => { if (isMounted) setLoading(false); });
    return () => { isMounted = false; };
  }, [token, expireSession]);

  const visibleParcels = useMemo(
    () => filter === 'all' ? parcels : parcels.filter((parcel) => parcel.status === filter),
    [filter, parcels],
  );

  async function cancelParcel(trackingId) {
    const parcel = parcels.find((item) => item.trackingId === trackingId);
    if (!parcel) return;
    setActionError('');
    try {
      const response = await api.patch(`/parcels/${parcel._id}/cancel`, {}, { headers: { Authorization: `Bearer ${token}` } });
      const updatedParcel = response.data.data.parcel;
      setParcels((current) => current.map((item) => item._id === updatedParcel._id ? { ...item, ...updatedParcel } : item));
    } catch (requestError) {
      if (requestError.response?.status === 401) { expireSession(); return; }
      setActionError(requestError.response?.data?.message || 'Unable to cancel this parcel. Please try again.');
    }
  }

  return (
    <main className="page-shell">
      <section className="page-heading"><div><span className="eyebrow">YOUR DELIVERY ACTIVITY</span><h1>My parcels</h1><p>Every shipment, with its latest status.</p></div><div className="parcel-count"><strong>{parcels.length.toString().padStart(2, '0')}</strong><span>TOTAL SHIPMENTS</span></div></section>
      <section className="list-toolbar"><div className="filter-label"><span className="eyebrow">FILTER BY STATUS</span><select aria-label="Filter parcels by status" value={filter} onChange={(event) => setFilter(event.target.value)}>{filters.map((value) => <option key={value} value={value}>{value === 'all' ? 'All statuses' : value.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())}</option>)}</select></div><span className="muted">Showing {visibleParcels.length} of {parcels.length}</span></section>
      {actionError && <p className="form-message error-message" role="alert">{actionError}</p>}
      {loading && <div className="empty-state"><span className="spinner" />Loading your parcels…</div>}
      {!loading && error && <div className="empty-state error-empty"><span className="empty-symbol">!</span><h2>We couldn’t load your parcels</h2><p>{error}</p></div>}
      {!loading && !error && visibleParcels.length > 0 && <div className="parcel-grid">{visibleParcels.map((parcel) => <ParcelCard key={parcel._id} {...parcel} onCancel={cancelParcel} />)}</div>}
      {!loading && !error && parcels.length > 0 && visibleParcels.length === 0 && <div className="empty-state"><span className="empty-symbol">⌕</span><h2>No parcels in this status</h2><p>Choose a different filter to see more shipments.</p></div>}
      {!loading && !error && parcels.length === 0 && <div className="empty-state"><span className="empty-symbol">↗</span><h2>Your deliveries start here</h2><p>You haven’t booked any parcels yet.</p><a className="button button-primary" href="/book">Book your first parcel <span>→</span></a></div>}
    </main>
  );
}
