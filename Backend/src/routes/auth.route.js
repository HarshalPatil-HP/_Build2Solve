const { Router } = require('express');
const { signup, login, createStaff, listInspectors, approveInspector } = require('../controllers/auth.controller');
const { validate, authenticate, authorize } = require('../middleware');
const { signupSchema, loginSchema, staffSignupSchema } = require('../validators/auth.validator');

const router = Router();

router.post('/signup', validate(signupSchema), signup);
router.post('/login', validate(loginSchema), login);
router.post('/staff', authenticate, authorize(['admin']), validate(staffSignupSchema), createStaff);

const { approval } = require('../validators/workflow.validator');
router.get('/inspectors', authenticate, authorize(['admin']), listInspectors);
router.patch('/inspectors/:id', authenticate, authorize(['admin']), validate(approval), approveInspector);

module.exports = router;
