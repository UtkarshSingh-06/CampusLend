/**
 * Application error with HTTP status code.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, code = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
  }
}

export const notFound = (message = 'Resource not found') => new AppError(message, 404);
export const unauthorized = (message = 'Unauthorized') => new AppError(message, 401);
export const forbidden = (message = 'Forbidden') => new AppError(message, 403);
export const conflict = (message = 'Conflict') => new AppError(message, 409);
export const unprocessable = (message = 'Unprocessable') => new AppError(message, 422);