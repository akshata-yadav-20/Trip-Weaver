export class AppError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message, details) {
  return new AppError(400, 'BAD_REQUEST', message, details);
}

export function unauthorized(message = 'Please sign in to continue.') {
  return new AppError(401, 'AUTH_REQUIRED', message);
}

export function forbidden(message = 'You do not have access to this resource.') {
  return new AppError(403, 'FORBIDDEN', message);
}

export function notFoundError(message = 'The requested resource was not found.') {
  return new AppError(404, 'NOT_FOUND', message);
}

export function serviceUnavailable(message, code = 'SERVICE_UNAVAILABLE') {
  return new AppError(503, code, message);
}
