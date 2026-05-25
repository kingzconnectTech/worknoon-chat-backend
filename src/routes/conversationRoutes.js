const express = require('express');
const router = express.Router();
const conversationController = require('../controllers/conversationController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.route('/')
  .get(conversationController.getConversations)
  .post(conversationController.createConversation);

router.route('/:id')
  .get(conversationController.getConversation)
  .put(conversationController.updateConversation)
  .delete(conversationController.deleteConversation);

module.exports = router;
