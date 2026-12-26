import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { notFound } from '../utils/errors.js';

export async function getPublicProfile(userId) {
  const user = await User.findById(userId).select('name emailVerified role createdAt');
  if (!user) throw notFound('User not found');
  const [agg, reviews] = await Promise.all([
    Review.aggregate([
      { $match: { reviewee: user._id } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
    Review.find({ reviewee: user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('reviewer', 'name'),
  ]);
  return {
    user: { _id: user._id, name: user.name, emailVerified: user.emailVerified, role: user.role },
    reputation: {
      averageRating: agg[0]?.avg ?? null,
      reviewCount: agg[0]?.count ?? 0,
    },
    reviews,
  };
}
