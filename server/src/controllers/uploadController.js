import { unprocessable } from '../utils/errors.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { storeLocalFile, deleteLocalFile } from '../services/storageService.js';

export async function uploadItemImage(req, res) {
  if (!req.file) {
    throw unprocessable('Choose an image file to upload');
  }
  try {
    const stored = await storeLocalFile(req.file);
    sendSuccess(res, { url: stored.url }, 201);
  } catch (err) {
    await deleteLocalFile(`/uploads/${req.file.filename}`);
    throw err;
  }
}