const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { protect } = require('../middleware/auth');

// All user routes are protected
router.use(protect);

router.get('/', userController.getUsers);
router.get('/:id', userController.getUser);

module.exports = router;
