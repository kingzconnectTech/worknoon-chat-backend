const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const { NotFoundError, ForbiddenError, BadRequestError } = require('../utils/errors');

// Time window for editing messages: 5 minutes (300,000 ms)
const EDIT_WINDOW_MS = 5 * 60 * 1000;

/**
 * Fetch messages for a conversation with basic pagination (exclude soft-deleted).
 */
const getConversationMessages = async (conversationId, userId, queryParams = {}) => {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation || conversation.deletedAt) {
    throw new NotFoundError('Conversation not found');
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === userId.toString()
  );
  if (!isParticipant) {
    throw new ForbiddenError('You are not authorized to view messages in this conversation');
  }

  const limit = parseInt(queryParams.limit, 10) || 50;
  const page = parseInt(queryParams.page, 10) || 1;
  const skip = (page - 1) * limit;

  const messages = await Message.find({ conversationId, deletedAt: null })
    .populate('sender', 'name email role avatar online')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  return messages.reverse();
};

/**
 * Create a new message and update conversation metadata.
 */
const createMessage = async ({ conversationId, senderId, text, attachments = [] }) => {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation || conversation.deletedAt) {
    throw new NotFoundError('Conversation not found');
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === senderId.toString()
  );
  if (!isParticipant) {
    throw new ForbiddenError('You are not a participant in this conversation');
  }

  const message = await Message.create({
    conversationId,
    sender: senderId,
    text,
    attachments,
    readBy: [senderId]
  });

  conversation.lastMessage = message._id;

  conversation.participants.forEach((participantId) => {
    const pIdStr = participantId.toString();
    if (pIdStr !== senderId.toString()) {
      const currentUnread = conversation.unreadCounts.get(pIdStr) || 0;
      conversation.unreadCounts.set(pIdStr, currentUnread + 1);
    }
  });

  await conversation.save();

  return await message.populate('sender', 'name email role avatar online');
};

/**
 * Update a message (only by sender, within EDIT_WINDOW)
 */
const updateMessage = async (messageId, userId, updateData) => {
  const message = await Message.findById(messageId).populate('sender', 'name email role avatar online');
  
  if (!message || message.deletedAt) {
    throw new NotFoundError('Message not found');
  }

  const isSender = message.sender._id.toString() === userId.toString();
  if (!isSender) {
    throw new ForbiddenError('You are not authorized to edit this message');
  }

  const timeSinceCreation = Date.now() - new Date(message.createdAt).getTime();
  if (timeSinceCreation > EDIT_WINDOW_MS) {
    throw new BadRequestError('Message can only be edited within 5 minutes of sending');
  }

  const allowedUpdates = ['text', 'attachments'];
  const updateKeys = Object.keys(updateData);
  const isValidUpdate = updateKeys.every(key => allowedUpdates.includes(key));
  
  if (!isValidUpdate) {
    throw new BadRequestError('Invalid update fields');
  }

  // Save current state to edit history
  message.editHistory.push({
    text: message.text,
    attachments: [...message.attachments],
    editedAt: new Date()
  });

  if (updateData.text !== undefined) {
    message.text = updateData.text;
  }
  if (updateData.attachments !== undefined) {
    message.attachments = updateData.attachments;
  }

  await message.save();

  return message;
};

/**
 * Soft delete a message (only by sender or admin)
 */
const deleteMessage = async (messageId, userId) => {
  const message = await Message.findById(messageId);
  
  if (!message || message.deletedAt) {
    throw new NotFoundError('Message not found');
  }

  const isSender = message.sender.toString() === userId.toString();
  
  // TODO: Check if user is admin once we have admin role check in services
  
  if (!isSender) {
    throw new ForbiddenError('You are not authorized to delete this message');
  }

  message.deletedAt = new Date();
  message.deletedBy = userId;
  message.text = '';
  message.attachments = [];

  await message.save();

  return { success: true, message: 'Message deleted successfully' };
};

/**
 * Mark all messages in a conversation as read by a user.
 */
const markMessagesAsRead = async (conversationId, userId) => {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation || conversation.deletedAt) {
    throw new NotFoundError('Conversation not found');
  }

  await Message.updateMany(
    { conversationId, deletedAt: null, readBy: { $ne: userId } },
    { $addToSet: { readBy: userId } }
  );

  const userKey = userId.toString();
  if (conversation.unreadCounts && conversation.unreadCounts.has(userKey)) {
    conversation.unreadCounts.set(userKey, 0);
    await conversation.save();
  }

  return conversation;
};

module.exports = {
  getConversationMessages,
  createMessage,
  updateMessage,
  deleteMessage,
  markMessagesAsRead
};
