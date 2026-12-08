const statusLabels = {
  booked: 'Booked',
  'in-transit': 'In transit',
  'out-for-delivery': 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
  originHubId,
  createdAt,
}) {
  return (
    <article className="parcel-card">
      <div className="parcel-card-top">
        <div>
          <span className="eyebrow">TRACKING NUMBER</span>
          <strong className="tracking-number">{trackingId}</strong>
        </div>
        <span className={`status-badge status-${status}`}>{statusLabels[status] || status}</span>
      </div>
      <div className="parcel-route">
        <div><span className="eyebrow">FROM</span><strong>{originHubId?.city || 'Origin hub'}</strong><span className="muted">{originHubId?.name || 'Hub details unavailable'}</span></div>
        <span className="route-arrow" aria-hidden="true">→</span>
        <div><span className="eyebrow">DESTINATION</span><strong>{destinationCity}</strong></div>
      </div>
      <div className="parcel-details">
        <div><span className="eyebrow">WEIGHT</span><strong>{Number(weightKg).toFixed(1)} kg</strong></div>
        <div><span className="eyebrow">SERVICE</span><strong className="service-value">{serviceType}{serviceType === 'express' && <span className="express-tag">EXPRESS</span>}</strong></div>
        <div><span className="eyebrow">CHARGE</span><strong>₹{charge}</strong></div>
      </div>
      <div className="parcel-card-bottom">
        <span className="muted">{createdAt ? new Date(createdAt).toLocaleDateString() : 'Recently booked'}</span>
        {status === 'booked' && <button className="button button-danger button-small" onClick={() => onCancel?.(trackingId)}>Cancel booking</button>}
      </div>
    </article>
  );
}
