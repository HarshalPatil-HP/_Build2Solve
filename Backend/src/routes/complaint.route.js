const { Router } = require('express');
const { authenticate, authorize, validate } = require('../middleware');
const complaintController = require('../controllers/complaint.controller');
const { fileComplaint, changeStatus } = require('../validators/workflow.validator');

const router = Router();

router.post('/', authenticate, authorize(['user', 'inspector']), validate(fileComplaint), complaintController.create);
router.get('/', authenticate, complaintController.list);
router.patch('/:id', authenticate, authorize(['admin']), validate(changeStatus), complaintController.update);

module.exports = router;
