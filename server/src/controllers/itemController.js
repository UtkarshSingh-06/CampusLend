import * as itemService from '../services/itemService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function create(req, res) {
  const item = await itemService.createItem(req.user._id, req.body, req.organization?._id);
  sendSuccess(res, item, 201);
}

export async function getOne(req, res) {
  const { ensureDefaultOrganization } = await import('../services/tenantService.js');
  const organizationId = req.organization?._id || (await ensureDefaultOrganization())._id;
  const item = await itemService.getItemById(
    req.params.id,
    req.user?._id || null,
    organizationId,
  );
  sendSuccess(res, item);
}

export async function update(req, res) {
  const item = await itemService.updateItem(req.params.id, req.user._id, req.body);
  sendSuccess(res, item);
}

export async function remove(req, res) {
  await itemService.deleteItem(req.params.id, req.user._id);
  return res.status(204).send();
}

export async function list(req, res) {
  const { q, category, condition, availableOnly, page, limit, sort } = req.query;
  const { ensureDefaultOrganization } = await import('../services/tenantService.js');
  const organizationId = req.organization?._id || (await ensureDefaultOrganization())._id;
  const result = await itemService.listItems({
    q,
    category,
    condition,
    availableOnly: availableOnly === 'true',
    page: Number(page) || 1,
    limit: Number(limit) || 12,
    organizationId,
    sort,
  });
  sendSuccess(res, result.items, 200, {
    total: result.total,
    page: result.page,
    pages: result.pages,
  });
}

export async function myItems(req, res) {
  const result = await itemService.listMyItems(
    req.user._id,
    Number(req.query.page) || 1,
    Number(req.query.limit) || 20,
  );
  sendSuccess(res, result.items, 200, {
    total: result.total,
    page: result.page,
    pages: result.pages,
  });
}

export async function setListed(req, res) {
  const { isListed } = req.body;
  const item = await itemService.setItemListed(req.params.id, req.user._id, isListed);
  sendSuccess(res, item);
}