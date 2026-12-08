export default function validateParcel(request, response, next) {
  const { destinationCity, weightKg, serviceType, originHubId } = request.body;
  const parsedWeight = Number(weightKg);

  if (typeof originHubId !== 'string' || !originHubId.trim()) {
    return response.status(400).json({ success: false, message: 'A valid origin hub is required.' });
  }
  if (typeof destinationCity !== 'string' || destinationCity.trim().length < 2) {
    return response.status(400).json({ success: false, message: 'Destination city must contain at least two characters.' });
  }
  if (!Number.isFinite(parsedWeight) || parsedWeight < 0.1 || parsedWeight > 30) {
    return response.status(400).json({ success: false, message: 'Weight must be between 0.1 and 30 kg.' });
  }
  if (!['standard', 'express'].includes(serviceType)) {
    return response.status(400).json({ success: false, message: 'Service type must be standard or express.' });
  }

  request.body.weightKg = parsedWeight;
  request.body.destinationCity = destinationCity.trim();
  next();
}
