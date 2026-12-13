const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { requireGuest, requireAuth } = require('../middleware/auth');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    req.flash('error', 'Too many login or registration attempts. Please wait 15 minutes.');
    res.redirect(req.originalUrl.includes('register') ? '/auth/register' : '/auth/login');
  },
});

router.get('/register', requireGuest, authController.showRegister);
router.post('/register', requireGuest, authLimiter, authController.register);

router.get('/login', requireGuest, authController.showLogin);
router.post('/login', requireGuest, authLimiter, authController.login);

router.post('/logout', requireAuth, authController.logout);

module.exports = router;
