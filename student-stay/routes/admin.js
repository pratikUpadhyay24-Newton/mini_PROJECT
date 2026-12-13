const express = require('express');
const adminController = require('../controllers/adminController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', adminController.dashboard);
router.patch('/rooms/:id', adminController.moderateRoom);
router.patch('/users/:id', adminController.toggleBlockUser);
router.post('/colleges', adminController.createCollege);
router.get('/colleges/:id/edit', adminController.showEditCollege);
router.put('/colleges/:id', adminController.updateCollege);

module.exports = router;
