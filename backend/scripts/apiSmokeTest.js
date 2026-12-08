import assert from 'node:assert/strict';
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectToDatabase } from '../config/database.js';
import hubCache from '../config/hubCache.js';
import Customer from '../models/Customer.js';
import Parcel from '../models/Parcel.js';
import Hub from '../models/Hub.js';

const baseUrl = process.env.API_BASE_URL || 'http://localhost:5000/api/v1';
const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const password = `Smoke-${suffix}-Pass!`;
const emails = [`customer-${suffix}@example.test`, `other-${suffix}@example.test`, `agent-${suffix}@example.test`];
const createdParcelIds = [];
const passed = [];
let toggledHubId;
let originalHubOperational;

async function call(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  return { response, data };
}

function check(condition, label) {
  assert.ok(condition, label);
  passed.push(label);
}

function expectStatus(result, status, label) {
  assert.equal(result.response.status, status, `${label}: got ${result.response.status} ${JSON.stringify(result.data)}`);
  passed.push(label);
}

async function register(email, role = 'customer') {
  const result = await call('/auth/register', {
    method: 'POST',
    body: { name: 'Smoke Test User', email, password, role },
  });
  expectStatus(result, 201, `register ${role} candidate`);
  return result.data.data.customer;
}

async function login(email) {
  const result = await call('/auth/login', { method: 'POST', body: { email, password } });
  expectStatus(result, 200, `login ${email.split('@')[0]}`);
  return result.data.data.token;
}

try {
  await connectToDatabase();
  const customer = await register(emails[0], 'agent');
  check(customer.role === 'customer', 'registration ignores role escalation');
  const duplicate = await call('/auth/register', {
    method: 'POST', body: { name: 'Duplicate', email: emails[0], password },
  });
  expectStatus(duplicate, 409, 'duplicate email returns 409');
  const invalidRegistration = await call('/auth/register', {
    method: 'POST', body: { name: 'x', email: 'not-an-email', password: 'short' },
  });
  expectStatus(invalidRegistration, 400, 'invalid registration returns 400');

  const customerToken = await login(emails[0]);
  const badLogin = await call('/auth/login', { method: 'POST', body: { email: emails[0], password: 'wrong' } });
  expectStatus(badLogin, 401, 'incorrect password returns 401');
  await register(emails[1]);
  const otherToken = await login(emails[1]);
  const agent = await register(emails[2]);
  await Customer.updateOne({ _id: agent.id }, { $set: { role: 'agent' } });
  const agentToken = await login(emails[2]);

  const unauthenticated = await call('/parcels/my');
  expectStatus(unauthenticated, 401, 'protected route requires a token');
  const customerHubPatch = await call('/hubs/000000000000000000000001', { method: 'PATCH', token: customerToken, body: {} });
  expectStatus(customerHubPatch, 403, 'customer is forbidden from hub management');
  const unauthenticatedHubPatch = await call('/hubs/000000000000000000000001', { method: 'PATCH', body: {} });
  expectStatus(unauthenticatedHubPatch, 401, 'hub management requires authentication');

  const cacheMiss = await call('/hubs');
  expectStatus(cacheMiss, 200, 'hub list returns 200');
  check(cacheMiss.response.headers.get('x-cache') === 'MISS', 'hub cache first request is MISS');
  const hubs = cacheMiss.data.data.hubs;
  check(hubs.length >= 3, 'seed provides at least three hubs');
  check(hubs.some((hub) => !hub.isOperational), 'seed includes a closed hub');
  const cacheHit = await call('/hubs');
  check(cacheHit.response.headers.get('x-cache') === 'HIT', 'hub cache next request is HIT');
  const origin = hubs.find((hub) => hub.isOperational);
  const closedHub = hubs.find((hub) => !hub.isOperational);
  toggledHubId = origin._id;
  originalHubOperational = origin.isOperational;

  const updatedHub = await call(`/hubs/${origin._id}`, { method: 'PATCH', token: agentToken, body: {} });
  expectStatus(updatedHub, 200, 'agent toggles hub operation');
  check(updatedHub.data.data.hub.isOperational === false, 'hub operational value toggled');
  const invalidated = await call('/hubs');
  check(invalidated.response.headers.get('x-cache') === 'MISS', 'hub update invalidates cache');
  await call(`/hubs/${origin._id}`, { method: 'PATCH', token: agentToken, body: {} });
  check((await call('/hubs')).response.headers.get('x-cache') === 'MISS', 'second hub update invalidates cache');

  const invalidWeight = await call('/parcels', {
    method: 'POST', token: customerToken,
    body: { originHubId: origin._id, destinationCity: 'Mumbai', weightKg: 31, serviceType: 'standard' },
  });
  expectStatus(invalidWeight, 400, 'weight above maximum returns 400');
  const invalidService = await call('/parcels', {
    method: 'POST', token: customerToken,
    body: { originHubId: origin._id, destinationCity: 'Mumbai', weightKg: 1, serviceType: 'overnight' },
  });
  expectStatus(invalidService, 400, 'invalid service type returns 400');
  const closedOrigin = await call('/parcels', {
    method: 'POST', token: customerToken,
    body: { originHubId: closedHub._id, destinationCity: 'Mumbai', weightKg: 1, serviceType: 'standard' },
  });
  expectStatus(closedOrigin, 400, 'closed origin hub cannot be booked');

  const bookingStart = performance.now();
  const booking = await call('/parcels', {
    method: 'POST', token: customerToken,
    body: { originHubId: origin._id, destinationCity: 'Mumbai', weightKg: 1.2, serviceType: 'express', charge: 1 },
  });
  const bookingMs = performance.now() - bookingStart;
  expectStatus(booking, 201, 'parcel booking returns 201');
  const firstParcel = booking.data.data.parcel;
  createdParcelIds.push(firstParcel._id);
  check(firstParcel.charge === 111, 'server ignores submitted charge and calculates express charge');
  check(Boolean(firstParcel.trackingId), 'booking returns generated tracking ID');
  check(firstParcel.originHubId.name === origin.name && firstParcel.originHubId.city === origin.city, 'booking populates origin hub');

  const myParcels = await call('/parcels/my', { token: customerToken });
  expectStatus(myParcels, 200, 'customer parcel history returns 200');
  check(myParcels.data.data.parcels[0].trackingId === firstParcel.trackingId, 'parcel history includes newest parcel');
  check(myParcels.data.data.parcels[0].originHubId.name === origin.name, 'parcel history populates hub name');
  const otherCancel = await call(`/parcels/${firstParcel._id}/cancel`, { method: 'PATCH', token: otherToken, body: {} });
  expectStatus(otherCancel, 403, 'non-owner cannot cancel parcel');
  const canceled = await call(`/parcels/${firstParcel._id}/cancel`, { method: 'PATCH', token: customerToken, body: {} });
  expectStatus(canceled, 200, 'owner cancels booked parcel');
  check(canceled.data.data.parcel.status === 'cancelled', 'cancel response carries updated parcel');
  const cancelAgain = await call(`/parcels/${firstParcel._id}/cancel`, { method: 'PATCH', token: customerToken, body: {} });
  expectStatus(cancelAgain, 400, 'non-booked parcel cannot be cancelled');

  const secondBooking = await call('/parcels', {
    method: 'POST', token: customerToken,
    body: { originHubId: origin._id, destinationCity: 'Pune', weightKg: 2, serviceType: 'standard' },
  });
  expectStatus(secondBooking, 201, 'second parcel booking returns 201');
  const secondParcel = secondBooking.data.data.parcel;
  createdParcelIds.push(secondParcel._id);
  check(secondParcel.charge === 90, 'standard charge uses server formula');
  const customerStatusUpdate = await call(`/parcels/${secondParcel._id}/status`, { method: 'PATCH', token: customerToken, body: { status: 'in-transit' } });
  expectStatus(customerStatusUpdate, 403, 'customer cannot update agent status');
  const skipped = await call(`/parcels/${secondParcel._id}/status`, { method: 'PATCH', token: agentToken, body: { status: 'out-for-delivery' } });
  expectStatus(skipped, 400, 'agent cannot skip a status');
  let transition = await call(`/parcels/${secondParcel._id}/status`, { method: 'PATCH', token: agentToken, body: { status: 'in-transit' } });
  expectStatus(transition, 200, 'agent moves parcel to in-transit');
  transition = await call(`/parcels/${secondParcel._id}/status`, { method: 'PATCH', token: agentToken, body: { status: 'booked' } });
  expectStatus(transition, 400, 'agent cannot move parcel backwards');
  for (const status of ['out-for-delivery', 'delivered']) {
    transition = await call(`/parcels/${secondParcel._id}/status`, { method: 'PATCH', token: agentToken, body: { status } });
    expectStatus(transition, 200, `agent advances parcel to ${status}`);
  }
  const agentParcels = await call('/parcels', { token: agentToken });
  expectStatus(agentParcels, 200, 'agent parcel queue returns 200');
  check(agentParcels.data.data.parcels.some((parcel) => parcel._id === secondParcel._id), 'agent queue contains shipment');
  const customerAgentQueue = await call('/parcels', { token: customerToken });
  expectStatus(customerAgentQueue, 403, 'customer cannot view agent queue');

  console.log(`[API SMOKE] ${passed.length} checks passed; booking response ${bookingMs.toFixed(0)} ms.`);
  for (const label of passed) console.log(`[PASS] ${label}`);
} catch (error) {
  console.error(`[API SMOKE] FAILED after ${passed.length} checks: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState === 1) {
    if (createdParcelIds.length) await Parcel.deleteMany({ _id: { $in: createdParcelIds } });
    await Customer.deleteMany({ email: { $in: emails } });
    if (toggledHubId) await Hub.updateOne({ _id: toggledHubId }, { $set: { isOperational: originalHubOperational } });
    hubCache.del('hubs:all');
    await mongoose.disconnect();
  }
}
