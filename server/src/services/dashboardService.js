import mongoose from 'mongoose';
import { Loan } from '../models/Loan.js';
import { Review } from '../models/Review.js';
import { Item } from '../models/Item.js';

const toObjectId = (id) => new mongoose.Types.ObjectId(id);

export async function getDashboardAnalytics(userId) {
  const uid = toObjectId(userId);
  const now = new Date();

  const [
    itemsLentOverTime,
    mostRequestedItems,
    borrowingHistory,
    outstandingLoans,
    overdueLoans,
    reputation,
  ] = await Promise.all([
    itemsLentTimeline(uid),
    topRequestedItems(uid),
    borrowingStats(uid),
    countOutstanding(uid),
    listOverdue(uid, now),
    userReputation(uid),
  ]);

  return {
    lending: { itemsLentOverTime, mostRequestedItems },
    borrowing: borrowingHistory,
    outstanding: outstandingLoans,
    overdue: overdueLoans,
    reputation,
  };
}

async function itemsLentTimeline(userId) {
  return Loan.aggregate([
    { $match: { owner: userId, status: { $in: ['borrowed', 'returned'] } } },
    {
      $group: {
        _id: {
          y: { $year: '$borrowedAt' },
          m: { $month: '$borrowedAt' },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.y': 1, '_id.m': 1 } },
    {
      $project: {
        _id: 0,
        period: {
          $concat: [
            { $toString: '$_id.y' },
            '-',
            { $cond: [{ $lt: ['$_id.m', 10] }, { $concat: ['0', { $toString: '$_id.m' }] }, { $toString: '$_id.m' }] },
          ],
        },
        count: 1,
      },
    },
  ]);
}

async function topRequestedItems(userId) {
  return Loan.aggregate([
    { $match: { owner: userId } },
    { $group: { _id: '$item', requests: { $sum: 1 } } },
    { $sort: { requests: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: 'items',
        localField: '_id',
        foreignField: '_id',
        as: 'item',
      },
    },
    { $unwind: '$item' },
    {
      $project: {
        _id: 0,
        itemId: '$item._id',
        title: '$item.title',
        requests: 1,
      },
    },
  ]);
}

async function borrowingStats(userId) {
  const byStatus = await Loan.aggregate([
    { $match: { borrower: userId } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  return byStatus.map((s) => ({ status: s._id, count: s.count }));
}

async function countOutstanding(userId) {
  const asBorrower = await Loan.countDocuments({
    borrower: userId,
    status: { $in: ['approved', 'borrowed'] },
  });
  const asLender = await Loan.countDocuments({
    owner: userId,
    status: { $in: ['approved', 'borrowed'] },
  });
  return { asBorrower, asLender };
}

async function listOverdue(userId, now) {
  return Loan.find({
    $or: [{ borrower: userId }, { owner: userId }],
    status: 'borrowed',
    dueDate: { $lt: now },
  })
    .populate('item', 'title')
    .populate('borrower', 'name')
    .populate('owner', 'name')
    .limit(20);
}

async function userReputation(userId) {
  const [ratingAgg, completedAsBorrower, completedAsLender, onTime, approvalRate] =
    await Promise.all([
      Review.aggregate([
        { $match: { reviewee: userId } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]),
      Loan.countDocuments({ borrower: userId, status: 'returned' }),
      Loan.countDocuments({ owner: userId, status: 'returned' }),
      Loan.aggregate([
        {
          $match: {
            borrower: userId,
            status: 'returned',
            dueDate: { $exists: true },
            returnedAt: { $exists: true },
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            onTime: {
              $sum: {
                $cond: [{ $lte: ['$returnedAt', '$dueDate'] }, 1, 0],
              },
            },
          },
        },
      ]),
      Loan.aggregate([
        { $match: { owner: userId, status: { $in: ['approved', 'rejected', 'borrowed', 'returned', 'cancelled'] } } },
        {
          $facet: {
            decided: [
              {
                $match: {
                  status: {
                    $in: ['approved', 'rejected', 'borrowed', 'returned', 'cancelled'],
                  },
                },
              },
              { $count: 'n' },
            ],
            approved: [{ $match: { status: { $in: ['approved', 'borrowed', 'returned'] } } }, { $count: 'n' }],
          },
        },
      ]),
    ]);

  const avgRating = ratingAgg[0]?.avg ?? null;
  const reviewCount = ratingAgg[0]?.count ?? 0;
  const completedLoans = completedAsBorrower + completedAsLender;
  const onTimeTotal = onTime[0]?.total ?? 0;
  const onTimeCount = onTime[0]?.onTime ?? 0;
  const onTimeReturnRate = onTimeTotal ? onTimeCount / onTimeTotal : null;

  const decided = approvalRate[0]?.decided[0]?.n ?? 0;
  const approved = approvalRate[0]?.approved[0]?.n ?? 0;
  const ownerApprovalRate = decided ? approved / decided : null;

  const itemsListed = await Item.countDocuments({ owner: userId, isListed: true });

  return {
    averageRating: avgRating,
    reviewCount,
    completedLoans,
    onTimeReturnRate,
    ownerApprovalRate,
    itemsListed,
  };
}