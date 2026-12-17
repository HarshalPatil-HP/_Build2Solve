const { Router } = require('express');
const { authenticate, authorize, uploadScanImages, validate } = require('../middleware');
const scanController = require('../controllers/scan.controller');
const { scanSchema } = require('../validators/resource.validator');

const { guestAccess, guestFilter, claimGuest } = require('../services/guestScan');
const { asyncHandler } = require('../utils');
const router = Router();

router.post('/guest', guestAccess, uploadScanImages, validate(scanSchema), scanController.createScan);
router.get('/guest/:id', asyncHandler(async (req, res) => {
  const service = require('../services/scan.service');
  res.json({ success: true, data: await service.getGuestScan(guestFilter(req)) });
}));
router.post('/:id/claim', authenticate, authorize(['user', 'inspector']), asyncHandler(claimGuest));

router.post('/', authenticate, authorize(['user', 'company', 'inspector']), uploadScanImages, validate(scanSchema), scanController.createScan);
router.get('/', authenticate, scanController.getScans);
router.post('/:id/mismatch', authenticate, scanController.reportMismatch);
router.post('/:id/confirm', authenticate, scanController.confirmSuggestion);
router.get('/:id/report', authenticate, authorize(['admin','inspector','company']), scanController.getScanReport);
router.get('/:id', authenticate, scanController.getScanById);

module.exports = router;
