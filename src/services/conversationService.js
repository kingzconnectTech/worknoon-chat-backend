const Conversation = require('../models/Conversation');
const User = require('../models/User');
const Message = require('../models/Message');
const { BadRequestError, NotFoundError, ForbiddenError } = require('../utils/errors');
const mongoose = require('mongoose');

/**
 * Fetch all conversations a user participates in, sorted by latest message activity (exclude soft-deleted).
 */
const getUserConversations = async (userId) => {
  return await Conversation.find({ participants: userId, deletedAt: null })
    .populate({
      path: 'participants',
      select: 'name email role avatar online lastSeen'
    })
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name email role avatar' }
    })
    .sort({ updatedAt: -1 });
};

/**
 * Fetch details of a single conversation by ID.
 */
const getConversationById = async (conversationId, userId) => {
  const conversation = await Conversation.findById(conversationId)
    .populate({
      path: 'participants',
      select: 'name email role avatar online lastSeen'
    })
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name email role avatar' }
    });

  if (!conversation || conversation.deletedAt) {
    throw new NotFoundError('Conversation not found');
  }

  const isParticipant = conversation.participants.some(
    (p) => p._id.toString() === userId.toString()
  );

  if (!isParticipant) {
    throw new ForbiddenError('You are not a participant in this conversation');
  }

  return conversation;
};

/**
 * Create a new conversation.
 */
const createConversation = async ({ participants, type, creatorId, name }) => {
  if (!Array.isArray(participants)) {
    throw new BadRequestError('Participants must be an array');
  }
  if (!type) {
    throw new BadRequestError('Conversation type is required');
  }

  const uniqueParticipantStrings = [...new Set([...participants, creatorId.toString()])];

  if (uniqueParticipantStrings.length < 2) {
    throw new BadRequestError('A conversation must have at least 2 participants');
  }

  for (const id of uniqueParticipantStrings) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new BadRequestError(`Invalid participant user ID: ${id}`);
    }
    const userExists = await User.exists({ _id: id });
    if (!userExists) {
      throw new NotFoundError(`User with ID ${id} not found`);
    }
  }

  const existingConv = await Conversation.findOne({
    type,
    participants: { $size: uniqueParticipantStrings.length, $all: uniqueParticipantStrings },
    deletedAt: null
  })
    .populate({
      path: 'participants',
      select: 'name email role avatar online lastSeen'
    })
    .populate('lastMessage');

  if (existingConv) {
    return existingConv;
  }

  const unreadCounts = {};
  uniqueParticipantStrings.forEach((id) => {
    unreadCounts[id] = 0;
  });

  const newConversation = await Conversation.create({
    participants: uniqueParticipantStrings,
    type,
    name,
    unreadCounts
  });

  return await Conversation.findById(newConversation._id).populate({
    path: 'participants',
    select: 'name email role avatar online lastSeen'
  });
};

/**
 * Update a conversation (name, participants, etc.)
 */
const updateConversation = async (conversationId, userId, updateData) => {
  const conversation = await Conversation.findById(conversationId);
  
  if (!conversation || conversation.deletedAt) {
    throw new NotFoundError('Conversation not found');
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === userId.toString()
  );

  if (!isParticipant) {
    throw new ForbiddenError('You are not authorized to update this conversation');
  }

  const allowedUpdates = ['name', 'participants'];
  const updateKeys = Object.keys(updateData);
  const isValidUpdate = updateKeys.every(key => allowedUpdates.includes(key));
  
  if (!isValidUpdate) {
    throw new BadRequestError('Invalid update fields');
  }

  if (updateData.participants) {
    const uniqueParticipantStrings = [...new Set(updateData.participants.map(id => id.toString()))];
    if (uniqueParticipantStrings.length < 2) {
      throw new BadRequestError('A conversation must have at least 2 participants');
    }
    for (const id of uniqueParticipantStrings) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new BadRequestError(`Invalid participant user ID: ${id}`);
      }
      const userExists = await User.exists({ _id: id });
      if (!userExists) {
        throw new NotFoundError(`User with ID ${id} not found`);
      }
    }
    updateData.participants = uniqueParticipantStrings;
    uniqueParticipantStrings.forEach(id => {
      if (!conversation.unreadCounts.has(id)) {
        conversation.unreadCounts.set(id, 0);
      }
    });
  }

  if (updateData.name !== undefined) {
    conversation.name = updateData.name;
  }
  if (updateData.participants) {
    conversation.participants = updateData.participants;
  }

  await conversation.save();

  return await Conversation.findById(conversationId).populate({
    path: 'participants',
    select: 'name email role avatar online lastSeen'
  }).populate('lastMessage');
};

/**
 * Delete a conversation (soft delete) and associated messages
 */
const deleteConversation = async (conversationId, userId) => {
  const conversation = await Conversation.findById(conversationId);

  if (!conversation || conversation.deletedAt) {
    throw new NotFoundError('Conversation not found');
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === userId.toString()
  );

  if (!isParticipant) {
    throw new ForbiddenError('You are not authorized to delete this conversation');
  }

  conversation.deletedAt = new Date();
  conversation.deletedBy = userId;
  await conversation.save();

  await Message.updateMany(
    { conversationId, deletedAt: null },
    { deletedAt: new Date(), deletedBy: userId }
  );

  return { success: true, message: 'Conversation deleted successfully' };
};

/**
 * Reset unread message count for a participant in a conversation.
 */
const resetUnreadCount = async (conversationId, userId) => {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation || conversation.deletedAt) {
    throw new NotFoundError('Conversation not found');
  }

  const userKey = userId.toString();
  if (conversation.unreadCounts && conversation.unreadCounts.has(userKey)) {
    conversation.unreadCounts.set(userKey, 0);
    await conversation.save();
  }

  return conversation;
};

module.exports = {
  getUserConversations,
  getConversationById,
  createConversation,
  updateConversation,
  deleteConversation,
  resetUnreadCount
};
