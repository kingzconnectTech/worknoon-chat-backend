const conversationService = require('../services/conversationService');
const { sendSuccess } = require('../utils/apiResponse');

const getConversations = async (req, res, next) => {
  try {
    const conversations = await conversationService.getUserConversations(req.user._id);
    return sendSuccess(
      res,
      { conversations },
      'Conversations list fetched successfully',
      200
    );
  } catch (error) {
    next(error);
  }
};

const createConversation = async (req, res, next) => {
  try {
    const { participants, type, name } = req.body;
    const conversation = await conversationService.createConversation({
      participants,
      type,
      name,
      creatorId: req.user._id
    });
    return sendSuccess(res, { conversation }, 'Conversation established successfully', 201);
  } catch (error) {
    next(error);
  }
};

const getConversation = async (req, res, next) => {
  try {
    const conversation = await conversationService.getConversationById(
      req.params.id,
      req.user._id
    );
    return sendSuccess(res, { conversation }, 'Conversation details fetched successfully', 200);
  } catch (error) {
    next(error);
  }
};

const updateConversation = async (req, res, next) => {
  try {
    const conversation = await conversationService.updateConversation(
      req.params.id,
      req.user._id,
      req.body
    );
    return sendSuccess(res, { conversation }, 'Conversation updated successfully', 200);
  } catch (error) {
    next(error);
  }
};

const deleteConversation = async (req, res, next) => {
  try {
    const result = await conversationService.deleteConversation(
      req.params.id,
      req.user._id
    );
    return sendSuccess(res, result, 'Conversation deleted successfully', 200);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getConversations,
  createConversation,
  getConversation,
  updateConversation,
  deleteConversation
};
