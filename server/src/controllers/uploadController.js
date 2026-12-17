import { unprocessable } from '../utils/errors.js';
import { sendSuccess } from '../utils/apiResponse.js';

export function uploadItemImage(req, res) {
  if (!req.file) {
    throw unprocessable('Choose an image file to upload');
  }
  sendSuccess(res, { url: `/uploads/${req.file.filename}` }, 201);
}