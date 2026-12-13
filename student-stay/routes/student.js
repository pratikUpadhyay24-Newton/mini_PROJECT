const express = require('express');
const studentController = require('../controllers/studentController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

const router = express.Router();

router.use(requireAuth, requireRole('student'));

router.get('/profile', studentController.showProfile);
router.post('/profile', studentController.updateProfile);
router.get('/wishlist', studentController.listWishlist);
router.get('/enquiries', studentController.listEnquiries);

module.exports = router;
