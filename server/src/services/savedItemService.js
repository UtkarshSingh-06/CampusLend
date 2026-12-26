import { SavedItem } from '../models/SavedItem.js';
import { Item } from '../models/Item.js';
import { notFound } from '../utils/errors.js';

export async function saveItem(userId, itemId, organizationId) {
  const item = await Item.findById(itemId);
  if (!item || !item.isListed) throw notFound('Item not found');
  if (organizationId && item.organization && item.organization.toString() !== organizationId.toString()) {
    throw notFound('Item not found');
  }
  await SavedItem.updateOne({ user: userId, item: itemId }, { $setOnInsert: { user: userId, item: itemId } }, { upsert: true });
  return { saved: true };
}

export async function unsaveItem(userId, itemId) {
  await SavedItem.deleteOne({ user: userId, item: itemId });
  return { saved: false };
}

export async function listSavedItems(userId) {
  const rows = await SavedItem.find({ user: userId }).sort({ createdAt: -1 }).populate({
    path: 'item',
    populate: { path: 'owner', select: 'name' },
  });
  return rows.map((row) => row.item).filter(Boolean);
}
