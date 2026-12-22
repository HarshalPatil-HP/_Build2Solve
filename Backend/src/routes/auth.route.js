const { Router } = require('express');
const { signup, login, createStaff, listInspectors, approveInspector } = require('../controllers/auth.controller');
const { validate, authenticate, authorize } = require('../middleware');
const { signupSchema, loginSchema, staffSignupSchema } = require('../validators/auth.validator');

const router = Router();
const { rateLimit } = require('express-rate-limit');

// Keep registration attempts separate from sign-ins on shared networks.
function authLimit(limit) {
  return rateLimit({
    windowMs: 10 * 60 * 1000, limit,
    standardHeaders: 'draft-7', legacyHeaders: false,
    message: { success: false, code: 'AUTH_LIMIT', message: 'Too many attempts. Please try again later.' },
  });
}

router.post('/signup', authLimit(10), validate(signupSchema), signup);
router.post('/login', authLimit(30), validate(loginSchema), login);
router.post('/staff', authenticate, authorize(['admin']), validate(staffSignupSchema), createStaff);

const { approval } = require('../validators/workflow.validator');
router.get('/inspectors', authenticate, authorize(['admin']), listInspectors);
router.patch('/inspectors/:id', authenticate, authorize(['admin']), validate(approval), approveInspector);

module.exports = router;
