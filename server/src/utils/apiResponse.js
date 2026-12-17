/**
 * Standard success JSON shape.
 */
export function sendSuccess(res, data = null, statusCode = 200, meta = undefined) {
  const body = { success: true, data };
  if (meta !== undefined) body.meta = meta;
  return res.status(statusCode).json(body);
}