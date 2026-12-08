import Hub from '../models/Hub.js';
import hubCache from '../config/hubCache.js';

export async function listHubs(_request, response) {
  const cachedHubs = hubCache.get('hubs:all');
  if (cachedHubs) {
    response.set('X-Cache', 'HIT');
    return response.status(200).json({ success: true, data: { hubs: cachedHubs } });
  }

  const hubs = await Hub.find().sort({ city: 1, name: 1 }).lean();
  hubCache.set('hubs:all', hubs);
  response.set('X-Cache', 'MISS');
  return response.status(200).json({ success: true, data: { hubs } });
}

export async function toggleHubOperational(request, response) {
  const hub = await Hub.findById(request.params.id);
  if (!hub) {
    return response.status(404).json({ success: false, message: 'Hub not found.' });
  }

  hub.isOperational = !hub.isOperational;
  await hub.save();
  hubCache.del('hubs:all');
  return response.status(200).json({ success: true, data: { hub } });
}
