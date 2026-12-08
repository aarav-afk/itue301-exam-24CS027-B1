export function notFoundHandler(request, response) {
  response.status(404).json({ success: false, message: `Route not found: ${request.method} ${request.originalUrl}` });
}

export function errorHandler(error, _request, response, _next) {
  if (response.headersSent) return;

  if (error.name === 'ValidationError') {
    return response.status(400).json({ success: false, message: error.message });
  }
  if (error.name === 'CastError' || error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({ success: false, message: 'Invalid request data.' });
  }
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue || {})[0] || 'value';
    return response.status(409).json({ success: false, message: `${field} already exists.` });
  }

  console.error(`[ERROR] ${error.message}`);
  return response.status(500).json({ success: false, message: 'An unexpected server error occurred.' });
}
