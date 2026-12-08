import { randomBytes } from 'node:crypto';
import Customer from '../models/Customer.js';
import Hub from '../models/Hub.js';
import Parcel from '../models/Parcel.js';
import parcelEvents from '../events/parcelEvents.js';

function calculateCharge(weightKg, serviceType) {
  const base = 50 + 20 * weightKg;
  return Math.round(serviceType === 'express' ? base * 1.5 : base);
}

function createTrackingId() {
  return `SP${Date.now().toString(36).toUpperCase()}${randomBytes(3).toString('hex').toUpperCase()}`;
}

export async function createParcel(request, response) {
  const hub = await Hub.findById(request.body.originHubId);
  if (!hub) return response.status(404).json({ success: false, message: 'Origin hub not found.' });
  if (!hub.isOperational) return response.status(400).json({ success: false, message: 'The selected origin hub is not operational.' });

  const customer = await Customer.findById(request.user.id).select('email');
  if (!customer) return response.status(401).json({ success: false, message: 'Customer account was not found.' });

  let parcel;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      parcel = await Parcel.create({
        trackingId: createTrackingId(),
        customerId: customer._id,
        originHubId: hub._id,
        destinationCity: request.body.destinationCity,
        weightKg: request.body.weightKg,
        serviceType: request.body.serviceType,
        charge: calculateCharge(request.body.weightKg, request.body.serviceType),
      });
      break;
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.trackingId && attempt < 2) continue;
      throw error;
    }
  }

  const populatedParcel = await parcel.populate('originHubId', 'name city');
  // Emit after persistence without awaiting the independent notification task.
  try {
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      email: customer.email,
    });
  } catch (error) {
    console.error(`[NOTIFY] dispatch error ${new Date().toISOString()} ${error.message}`);
  }

  return response.status(201).json({ success: true, data: { parcel: populatedParcel } });
}

export async function getMyParcels(request, response) {
  const parcels = await Parcel.find({ customerId: request.user.id })
    .populate('originHubId', 'name city')
    .sort({ createdAt: -1 });
  return response.status(200).json({ success: true, data: { parcels } });
}

export async function getAllParcels(_request, response) {
  const parcels = await Parcel.find()
    .populate('originHubId', 'name city')
    .populate('customerId', 'name email')
    .sort({ createdAt: -1 });
  return response.status(200).json({ success: true, data: { parcels } });
}

export async function cancelParcel(request, response) {
  const parcel = await Parcel.findById(request.params.id);
  if (!parcel) return response.status(404).json({ success: false, message: 'Parcel not found.' });
  if (parcel.customerId.toString() !== request.user.id) {
    return response.status(403).json({ success: false, message: 'You can only cancel your own parcels.' });
  }
  if (parcel.status !== 'booked') {
    return response.status(400).json({ success: false, message: 'Only booked parcels can be cancelled.' });
  }

  parcel.status = 'cancelled';
  await parcel.save();
  await parcel.populate('originHubId', 'name city');
  return response.status(200).json({ success: true, data: { parcel } });
}

const nextStatus = new Map([
  ['booked', 'in-transit'],
  ['in-transit', 'out-for-delivery'],
  ['out-for-delivery', 'delivered'],
]);

export async function updateParcelStatus(request, response) {
  const { status } = request.body;
  if (!['in-transit', 'out-for-delivery', 'delivered'].includes(status)) {
    return response.status(400).json({ success: false, message: 'Invalid parcel status.' });
  }

  const parcel = await Parcel.findById(request.params.id);
  if (!parcel) return response.status(404).json({ success: false, message: 'Parcel not found.' });
  if (nextStatus.get(parcel.status) !== status) {
    return response.status(400).json({ success: false, message: 'Status must advance one step at a time.' });
  }

  parcel.status = status;
  await parcel.save();
  return response.status(200).json({ success: true, data: { parcel } });
}
