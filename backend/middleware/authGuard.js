import jwt from 'jsonwebtoken';

export default function authGuard(request, response, next) {
  const authorization = request.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return response.status(401).json({ success: false, message: 'Authentication required.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    request.user = { id: payload.id, role: payload.role };
    return next();
  } catch {
    return response.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
}
