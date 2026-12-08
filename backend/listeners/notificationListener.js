import parcelEvents from '../events/parcelEvents.js';

let isRegistered = false;

export function registerNotificationListener() {
  if (isRegistered) return;
  isRegistered = true;

  parcelEvents.on('parcel-booked', (booking) => {
    const timestamp = () => new Date().toISOString();
    console.log(`[NOTIFY] start ${timestamp()} ${booking.trackingId}`);

    setTimeout(() => {
      try {
        // This delay stands in for an SMS provider call in the practical demo.
        console.log(`[NOTIFY] done ${timestamp()} ${booking.trackingId}`);
      } catch (error) {
        console.error(`[NOTIFY] error ${timestamp()} ${error.message}`);
      }
    }, 2000);
  });
}
