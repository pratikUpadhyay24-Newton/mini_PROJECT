const express = require('express');
const rateLimit = require('express-rate-limit');
const roomController = require('../controllers/roomController');
const studentController = require('../controllers/studentController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

const router = express.Router();

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    req.flash('error', 'Too many enquiries sent recently. Please try again shortly.');
    res.redirect(`/rooms/${req.params.id}`);
  },
});

router.get('/', roomController.listRooms);
router.get('/:id', roomController.showRoom);

router.post('/:id/wishlist', requireAuth, requireRole('student'), studentController.toggleWishlist);
router.post(
  '/:id/enquiry',
  requireAuth,
  requireRole('student'),
  enquiryLimiter,
  studentController.createEnquiry
);
router.post('/:id/reviews', requireAuth, requireRole('student'), studentController.createReview);

module.exports = router;
