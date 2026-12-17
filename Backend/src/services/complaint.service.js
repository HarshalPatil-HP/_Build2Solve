const { Complaint, Scan, User } = require('../models');
const { ApiError } = require('../utils');
const { getPagination, paginatedResponse } = require('../utils/pagination.util');

const createComplaint = async (userId, { scanId, description, productName, shopName, issue, address, latitude, longitude }) => {
  const scan = await Scan.findById(scanId);
  if (!scan) throw new ApiError(404, 'Scan not found', 'NOT_FOUND');
  if (scan.scannedBy?.toString() !== userId) throw new ApiError(403, 'You can only complain about your own scan', 'FORBIDDEN');
  // The owner can report a concern even if automation missed it.
  const complaint = await Complaint.create({
    raisedBy: userId, scanId, description, productName, shopName, issue, address, latitude, longitude,
  });
  return complaint;
};

const listComplaints = async (user, query) => {
  const { page, limit, skip } = getPagination(query);
  const filter = user.role === 'admin' ? {} : { raisedBy: user.userId };

  const [data, totalCount] = await Promise.all([
    Complaint.find(filter).populate('raisedBy', 'name role').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Complaint.countDocuments(filter),
  ]);
  return paginatedResponse(data, totalCount, page, limit);
};

const updateComplaint = async (id, { assignedInspectorId, status }) => {
  const complaint = await Complaint.findById(id);
  if (!complaint) throw new ApiError(404, 'Complaint not found', 'NOT_FOUND');

  if (assignedInspectorId) {
    const inspector = await User.findOne({ _id: assignedInspectorId, role: 'inspector', status: { $ne: 'pending' } });
    if (!inspector) throw new ApiError(400, 'assignedInspectorId must belong to an inspector', 'VALIDATION_ERROR');
    complaint.assignedInspectorId = assignedInspectorId;
  }
  if (status && complaint.status !== status) {
    const next = { submitted: 'under-review', 'under-review': 'resolved', escalated: 'resolved' };
    if (next[complaint.status] !== status) throw new ApiError(409, 'Invalid complaint status transition', 'INVALID_STAGE');
    complaint.status = status;
  }
  await complaint.save();
  return complaint;
};

module.exports = { createComplaint, listComplaints, updateComplaint };
