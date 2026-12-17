const Joi = require('joi');

const place = {
  address: Joi.string().trim().max(350).required(),
  latitude: Joi.number().min(-90).max(90),
  longitude: Joi.number().min(-180).max(180),
};
const scanId = Joi.string().hex().length(24).required();
const name = Joi.string().trim().max(200).required();
const status = (...values) => Joi.object({ status: Joi.string().valid(...values).required() }).required();

module.exports = {
  approval: status('active'),
  createInspection: Joi.object({ ...place, companyName: name }).and('latitude', 'longitude').required(),
  linkScan: Joi.object({ scanId }).required(),
  closeInspection: status('closed'),
  fileComplaint: Joi.object({
    ...place, scanId, productName: name, shopName: name, issue: name,
    description: Joi.string().trim().min(10).max(2000).required(),
  }).and('latitude', 'longitude').required(),
  changeStatus: Joi.object({
    assignedInspectorId: Joi.string().hex().length(24),
    status: Joi.string().valid('submitted', 'under-review', 'resolved'),
  }).min(1).required(),
};
