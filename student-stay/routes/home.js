const express = require('express');
const roomController = require('../controllers/roomController');

const router = express.Router();

router.get('/', roomController.home);

module.exports = router;
