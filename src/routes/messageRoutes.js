const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const { protect } = require('../middleware/auth');
const upload = require('../config/multer');
const { validateSendMessage } = require('../middleware/validation');

router.use(protect);

router.get('/:conversationId', messageController.getMessages);
router.post('/', upload.array('attachments', 5), validateSendMessage, messageController.sendMessage);
router.put('/:id', messageController.updateMessage);
router.delete('/:id', messageController.deleteMessage);

module.exports = router;
