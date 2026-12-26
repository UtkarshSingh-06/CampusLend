import { IdempotencyKey } from '../models/IdempotencyKey.js';

export function idempotency(req, res, next) {
  const key = req.headers['idempotency-key'];
  if (!key || !req.user) return next();

  IdempotencyKey.findOne({
    key,
    user: req.user._id,
    method: req.method,
    path: req.originalUrl,
  })
    .then((existing) => {
      if (existing) {
        return res.status(existing.statusCode).json(existing.body);
      }

      const originalJson = res.json.bind(res);
      res.json = (body) => {
        IdempotencyKey.create({
          key,
          user: req.user._id,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode || 200,
          body,
        }).catch(() => {});
        return originalJson(body);
      };
      next();
    })
    .catch(next);
}
