import * as reviewService from '../services/reviewService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function create(req, res) {
  const review = await reviewService.createReview(req.user._id, req.body.loanId, {
    rating: req.body.rating,
    comment: req.body.comment,
  });
  sendSuccess(res, review, 201);
}