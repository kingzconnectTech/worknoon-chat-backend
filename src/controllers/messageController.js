const messageService = require('../services/messageService');
const { sendSuccess } = require('../utils/apiResponse');

const getMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const messages = await messageService.getConversationMessages(
      conversationId,
      req.user._id,
      req.query
    );
    return sendSuccess(res, { messages }, 'Messages list fetched successfully', 200);
  } catch (error) {
    next(error);
  }
};

const sendMessage = async (req, res, next) => {
  try {
    const { conversationId, text } = req.body;

    const attachments = [];
    if (req.files) {
      req.files.forEach((file) => {
        attachments.push(`uploads/${file.filename}`);
      });
    } else if (req.file) {
      attachments.push(`uploads/${req.file.filename}`);
    }

    const message = await messageService.createMessage({
      conversationId,
      senderId: req.user._id,
      text,
      attachments
    });

    const io = req.app.get('io');
    if (io) {
      io.to(conversationId.toString()).emit('receive_message', message);
    }

    return sendSuccess(res, { message }, 'Message sent successfully', 201);
  } catch (error) {
    next(error);
  }
};

const updateMessage = async (req, res, next) => {
  try {
    const message = await messageService.updateMessage(
      req.params.id,
      req.user._id,
      req.body
    );

    const io = req.app.get('io');
    if (io && message.conversationId) {
      io.to(message.conversationId.toString()).emit('update_message', message);
    }

    return sendSuccess(res, { message }, 'Message updated successfully', 200);
  } catch (error) {
    next(error);
  }
};

const deleteMessage = async (req, res, next) => {
  try {
    const result = await messageService.deleteMessage(
      req.params.id,
      req.user._id
    );

    const io = req.app.get('io');
    if (io) {
      io.emit('delete_message', { messageId: req.params.id });
    }

    return sendSuccess(res, result, 'Message deleted successfully', 200);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMessages,
  sendMessage,
  updateMessage,
  deleteMessage
};
