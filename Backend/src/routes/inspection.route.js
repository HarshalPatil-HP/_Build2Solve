const { Router } = require('express');
const { authenticate, authorize, validate } = require('../middleware');
const { ApiResponse, asyncHandler } = require('../utils');
const service = require('../services/inspection.service');
const { createInspection, linkScan, closeInspection } = require('../validators/workflow.validator');

const router = Router();
router.use(authenticate, authorize(['inspector']));

router.post('/', validate(createInspection), asyncHandler(async (req, res) => {
  res.status(201).json(new ApiResponse(201, await service.create(req.user.userId, req.body)));
}));
router.get('/', asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, await service.list(req.user.userId, req.query)));
}));
router.get('/:id', asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, await service.detail(req.user.userId, req.params.id)));
}));
router.post('/:id/scans', validate(linkScan), asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, await service.link(req.user.userId, req.params.id, req.body.scanId)));
}));
router.patch('/:id', validate(closeInspection), asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, await service.close(req.user.userId, req.params.id)));
}));

module.exports = router;
