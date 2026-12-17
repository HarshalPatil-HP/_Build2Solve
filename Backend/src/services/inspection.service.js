const Inspection = require('../models/inspection.model');
const { Scan } = require('../models');
const { ApiError } = require('../utils');
const { getPagination, paginatedResponse } = require('../utils/pagination.util');

function create(inspectorId, { companyName, address, latitude, longitude }) {
  return Inspection.create({ inspectorId, companyName, address, latitude, longitude });
}

async function list(inspectorId, query) {
  const { page, limit, skip } = getPagination(query);
  const filter = { inspectorId };
  const [items, total] = await Promise.all([
    Inspection.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Inspection.countDocuments(filter),
  ]);
  return paginatedResponse(items, total, page, limit);
}

async function detail(inspectorId, id) {
  const visit = await Inspection.findOne({ _id: id, inspectorId }).populate({
    path: 'scans', select: 'productId overallStatus createdAt',
    populate: { path: 'productId', select: 'name' },
  });
  if (!visit) throw new ApiError(404, 'Inspection not found', 'NOT_FOUND');
  return visit;
}

async function updateOpen(inspectorId, id, update) {
  const result = await Inspection.updateOne({ _id: id, inspectorId, status: 'open' }, update);
  if (!result.matchedCount) throw new ApiError(404, 'Open inspection not found', 'NOT_FOUND');
  return detail(inspectorId, id);
}

async function link(inspectorId, id, scanId) {
  if (!await Scan.exists({ _id: scanId, scannedBy: inspectorId })) {
    throw new ApiError(403, 'Only your own scans can be added', 'FORBIDDEN');
  }
  return updateOpen(inspectorId, id, { $addToSet: { scans: scanId } });
}

function close(inspectorId, id) {
  return updateOpen(inspectorId, id, { $set: { status: 'closed' } });
}

module.exports = { create, list, detail, link, close };
