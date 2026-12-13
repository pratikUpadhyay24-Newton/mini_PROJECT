const express = require('express');
const vendorController = require('../controllers/vendorController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { requireRoomOwner } = require('../middleware/owner');
const { uploadRoomPhotos } = require('../config/upload');
const { csrfSynchronisedProtection } = require('../config/csrf');

const router = express.Router();

router.use(requireAuth, requireRole('vendor'));

router.get('/dashboard', vendorController.dashboard);
router.get('/rooms/new', vendorController.showNewRoom);

// Run multer before CSRF check for multipart forms
router.post(
  '/rooms',
  uploadRoomPhotos.array('photos', 8),
  csrfSynchronisedProtection,
  vendorController.createRoom
);

router.get('/rooms/:id/edit', requireRoomOwner, vendorController.showEditRoom);
router.put(
  '/rooms/:id',
  requireRoomOwner,
  uploadRoomPhotos.array('photos', 8),
  csrfSynchronisedProtection,
  vendorController.updateRoom
);

router.patch('/rooms/:id/availability', requireRoomOwner, vendorController.toggleAvailability);
router.delete('/rooms/:id', requireRoomOwner, vendorController.deleteRoom);

router.get('/enquiries', vendorController.listEnquiries);
router.patch('/enquiries/:id', vendorController.updateEnquiryStatus);

module.exports = router;
