import { Item } from '../models/Item.js';
import { Loan } from '../models/Loan.js';
import { ACTIVE_LOAN_STATUSES } from '../config/constants.js';
import { notFound, forbidden, conflict } from '../utils/errors.js';
import { sanitizeImageUrl } from '../utils/itemImage.js';
import { runInTransaction } from '../utils/runInTransaction.js';
import { isOwner } from '../authz/policies.js';
import { ensureDefaultOrganization } from './tenantService.js';
import { toCents } from '../utils/money.js';

const PUBLIC_OWNER_FIELDS = 'name';

function pickWritableItemFields(payload) {
  const data = {
    title: payload.title,
    description: payload.description,
    category: payload.category,
    condition: payload.condition,
  };
  if ('imageUrl' in payload) {
    const url = sanitizeImageUrl(payload.imageUrl);
    if (url) data.imageUrl = url;
  }
  if ('depositAmount' in payload) data.depositCents = toCents(payload.depositAmount, 'depositAmount');
  if ('rentalFee' in payload) data.rentalFeeCents = toCents(payload.rentalFee, 'rentalFee');
  return data;
}

export async function createItem(ownerId, payload, organizationId) {
  const orgId = organizationId || (await ensureDefaultOrganization())._id;
  const data = { ...pickWritableItemFields(payload), owner: ownerId, organization: orgId };
  if (Array.isArray(payload.imageUrls)) {
    data.imageUrls = payload.imageUrls.map(sanitizeImageUrl).filter(Boolean).slice(0, 6);
    if (!data.imageUrl && data.imageUrls[0]) data.imageUrl = data.imageUrls[0];
  }
  const item = await Item.create(data);
  return item.populate('owner', PUBLIC_OWNER_FIELDS);
}

export async function getItemById(id, viewerId = null, organizationId = null) {
  const item = await Item.findById(id).populate('owner', PUBLIC_OWNER_FIELDS);
  if (!item) throw notFound('Item not found');
  const defaultOrg = await ensureDefaultOrganization();
  const viewerOrg = organizationId || defaultOrg._id;
  const itemOrg = item.organization || defaultOrg._id;
  if (!isOwner(item.owner, viewerId) && itemOrg.toString() !== viewerOrg.toString()) {
    throw notFound('Item not found');
  }
  if (!item.isListed && !isOwner(item.owner, viewerId)) {
    throw notFound('Item not found');
  }
  return item;
}

export async function updateItem(itemId, userId, updates) {
  const item = await Item.findById(itemId);
  if (!item) throw notFound('Item not found');
  if (!isOwner(item.owner, userId)) {
    throw forbidden('Only the owner can update this item');
  }

  const allowed = [
    'title',
    'description',
    'category',
    'condition',
    'imageUrl',
    'imageUrls',
    'depositAmount',
    'rentalFee',
  ];
  for (const key of allowed) {
    if (updates[key] === undefined) continue;
    if (key === 'imageUrl') {
      const url = sanitizeImageUrl(updates.imageUrl);
      item.imageUrl = url || undefined;
      if (!url) item.unset('imageUrl');
      continue;
    }
    if (key === 'imageUrls') {
      item.imageUrls = (updates.imageUrls || []).map(sanitizeImageUrl).filter(Boolean).slice(0, 6);
      if (!item.imageUrl && item.imageUrls[0]) item.imageUrl = item.imageUrls[0];
      continue;
    }
    if (key === 'depositAmount') {
      item.depositCents = toCents(updates.depositAmount, 'depositAmount');
      continue;
    }
    if (key === 'rentalFee') {
      item.rentalFeeCents = toCents(updates.rentalFee, 'rentalFee');
      continue;
    }
    item[key] = updates[key];
  }
  await item.save();
  return item.populate('owner', PUBLIC_OWNER_FIELDS);
}

/** Statuses that block item deletion (pending or active borrow activity). */
const DELETE_BLOCKING_LOAN_STATUSES = ['requested', ...ACTIVE_LOAN_STATUSES];

function conflictForOpenLoan(openLoan) {
  if (openLoan.status === 'requested') {
    return conflict('Cannot delete item while borrow requests are pending');
  }
  return conflict('Cannot delete item while a loan is active');
}

export async function deleteItem(itemId, userId) {
  return runInTransaction(async (session) => {
    const item = await Item.findById(itemId).session(session);
    if (!item) throw notFound('Item not found');
    if (!isOwner(item.owner, userId)) {
      throw forbidden('Only the owner can delete this item');
    }

    const openLoan = await Loan.findOne({
      item: itemId,
      status: { $in: DELETE_BLOCKING_LOAN_STATUSES },
    })
      .select('status')
      .session(session);

    if (openLoan) {
      throw conflictForOpenLoan(openLoan);
    }

    const openLoanRecheck = await Loan.findOne({
      item: itemId,
      status: { $in: DELETE_BLOCKING_LOAN_STATUSES },
    })
      .select('_id')
      .session(session);
    if (openLoanRecheck) {
      throw conflict('Cannot delete item while a loan is active or pending');
    }

    await item.deleteOne({ session });
  });
}

/**
 * Toggle isListed; when re-listing, isAvailable stays false if still on loan.
 */
export async function setItemListed(itemId, userId, isListed) {
  const item = await Item.findById(itemId);
  if (!item) throw notFound('Item not found');
  if (!isOwner(item.owner, userId)) {
    throw forbidden('Only the owner can change listing status');
  }
  item.isListed = isListed;
  if (isListed) {
    const activeLoan = await Loan.findOne({
      item: itemId,
      status: { $in: ACTIVE_LOAN_STATUSES },
    });
    if (!activeLoan) {
      item.isAvailable = true;
    }
  }
  await item.save();
  return item.populate('owner', PUBLIC_OWNER_FIELDS);
}

export async function listItems({
  q,
  category,
  condition,
  availableOnly,
  page = 1,
  limit = 12,
  organizationId,
  sort = 'newest',
}) {
  const filter = { isListed: true };
  if (organizationId) {
    const defaultOrg = await ensureDefaultOrganization();
    if (organizationId.toString() === defaultOrg._id.toString()) {
      filter.$or = [
        { organization: organizationId },
        { organization: { $exists: false } },
        { organization: null },
      ];
    } else {
      filter.organization = organizationId;
    }
  }
  if (availableOnly) filter.isAvailable = true;
  if (category) filter.category = category;
  if (condition) filter.condition = condition;
  if (q) filter.$text = { $search: q };

  const skip = (page - 1) * limit;
  const query = Item.find(filter)
    .populate('owner', PUBLIC_OWNER_FIELDS)
    .sort(
      q
        ? { score: { $meta: 'textScore' } }
        : sort === 'oldest'
          ? { createdAt: 1 }
          : { createdAt: -1 },
    )
    .skip(skip)
    .limit(limit);

  if (q) query.select({ score: { $meta: 'textScore' } });

  const [items, total] = await Promise.all([
    query.exec(),
    Item.countDocuments(filter),
  ]);

  return { items, total, page, pages: Math.ceil(total / limit) || 1 };
}

export async function listMyItems(userId, page = 1, limit = 20) {
  const skip = (page - 1) * limit;
  const filter = { owner: userId };
  const [items, total] = await Promise.all([
    Item.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Item.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.ceil(total / limit) || 1 };
}