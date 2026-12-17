const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

// One visit groups multiple products. The scans retain their original evidence.
const inspectionSchema = new mongoose.Schema({
  inspectorId: { type: ObjectId, ref: 'User', required: true, index: true },
  companyName: { type: String, required: true },
  address: { type: String, required: true },
  latitude: Number,
  longitude: Number,
  status: { type: String, enum: ['open', 'closed'], default: 'open' },
  scans: [{ type: ObjectId, ref: 'Scan' }],
}, { timestamps: true });

module.exports = mongoose.model('Inspection', inspectionSchema);
