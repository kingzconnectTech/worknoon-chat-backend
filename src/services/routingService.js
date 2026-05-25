const User = require('../models/User');
const Conversation = require('../models/Conversation');
const AuditLog = require('../models/AuditLog');
const { BadRequestError, NotFoundError } = require('../utils/errors');
const { onlineUsers } = require('../sockets/socketHandler');

// In-memory queue for agent chats
const agentQueue = [];

/**
 * Get an available agent (online and not in a conversation, or load balance)
 */
const getAvailableAgent = async () => {
  const onlineAgentIds = Array.from(onlineUsers.keys());
  
  const onlineAgents = await User.find({
    _id: { $in: onlineAgentIds },
    role: 'agent'
  }).select('_id name email online');

  if (onlineAgents.length === 0) {
    return null;
  }

  // Load balancing: pick the agent with the least number of active conversations
  let selectedAgent = onlineAgents[0];
  let minConversationCount = Infinity;
  for (const agent of onlineAgents) {
    const convCount = await Conversation.countDocuments({ 
      participants: agent._id,
      type: 'support'
    });
    if (convCount < minConversationCount) {
      minConversationCount = convCount;
      selectedAgent = agent;
    }
  }
  return selectedAgent;
};

/**
 * Get available merchant for a customer: try preferred first, then any online merchant
 */
const getAvailableMerchant = async (customerId) => {
  const customer = await User.findById(customerId);
  if (!customer) {
    throw new NotFoundError('Customer not found');
  }

  const onlineUserIds = Array.from(onlineUsers.keys());
  
  // Try preferred merchant first (if online)
  if (customer.preferredMerchant) {
    const preferredMerchant = await User.findOne({
      _id: customer.preferredMerchant,
      role: 'merchant',
      online: true,
      _id: { $in: onlineUserIds }
    });
    if (preferredMerchant) {
      return preferredMerchant;
    }
  }

  // Fallback to any online merchant
  const fallbackMerchant = await User.findOne({
    role: 'merchant',
    online: true,
    _id: { $in: onlineUserIds }
  });
  return fallbackMerchant || null;
};

/**
 * Get available designer for a customer: try preferred first, then any online designer
 */
const getAvailableDesigner = async (customerId) => {
  const customer = await User.findById(customerId);
  if (!customer) {
    throw new NotFoundError('Customer not found');
  }

  const onlineUserIds = Array.from(onlineUsers.keys());
  
  // Try preferred designer first (if online)
  if (customer.preferredDesigner) {
    const preferredDesigner = await User.findOne({
      _id: customer.preferredDesigner,
      role: 'designer',
      online: true,
      _id: { $in: onlineUserIds }
    });
    if (preferredDesigner) {
      return preferredDesigner;
    }
  }

  // Fallback to any online designer
  const fallbackDesigner = await User.findOne({
    role: 'designer',
    online: true,
    _id: { $in: onlineUserIds }
  });
  return fallbackDesigner || null;
};

/**
 * Route customer chat based on recipient type
 */
const routeChat = async ({ customerId, recipientType }) => {
  let recipient = null;
  let success = false;
  
  try {
    if (recipientType === 'agent') {
      recipient = await getAvailableAgent();
      if (!recipient) {
        // Add to queue if no agent available
        if (!agentQueue.some(item => item.customerId.toString() === customerId.toString())) {
          agentQueue.push({ customerId, joinedAt: new Date() });
        }
        await AuditLog.create({
          eventType: 'queue_joined',
          customerId,
          recipientType,
          success: false,
          details: { message: 'No agents available, added to queue' }
        });
        throw new BadRequestError('No agents available. You have been added to the queue.');
      }
    } else if (recipientType === 'merchant') {
      recipient = await getAvailableMerchant(customerId);
      if (!recipient) {
        await AuditLog.create({
          eventType: 'error_occurred',
          customerId,
          recipientType,
          success: false,
          details: { message: 'No merchants available' }
        });
        throw new BadRequestError('No merchants available at the moment.');
      }
    } else if (recipientType === 'designer') {
      recipient = await getAvailableDesigner(customerId);
      if (!recipient) {
        await AuditLog.create({
          eventType: 'error_occurred',
          customerId,
          recipientType,
          success: false,
          details: { message: 'No designers available' }
        });
        throw new BadRequestError('No designers available at the moment.');
      }
    } else {
      throw new BadRequestError('Invalid recipient type. Choose agent, merchant, or designer.');
    }

    // Create or get conversation
    const conversationType = recipientType === 'agent' ? 'support' : recipientType;
    const uniqueParticipantStrings = [...new Set([customerId.toString(), recipient._id.toString()])];
    let conversation = await Conversation.findOne({
      type: conversationType,
      participants: { $size: 2, $all: uniqueParticipantStrings }
    }).populate({
      path: 'participants',
      select: 'name email role avatar online lastSeen'
    }).populate('lastMessage');

    if (!conversation) {
      const unreadCounts = {};
      uniqueParticipantStrings.forEach(id => unreadCounts[id] = 0);
      const newConversation = await Conversation.create({
        participants: uniqueParticipantStrings,
        type: conversationType,
        unreadCounts
      });
      conversation = await Conversation.findById(newConversation._id).populate({
        path: 'participants',
        select: 'name email role avatar online lastSeen'
      });
    }

    success = true;
    await AuditLog.create({
      eventType: 'chat_routed',
      customerId,
      recipientType,
      recipientId: recipient._id,
      success: true,
      details: { conversationId: conversation._id }
    });

    return { conversation, recipient };
  } catch (error) {
    if (!success) {
      await AuditLog.create({
        eventType: 'error_occurred',
        customerId,
        recipientType,
        success: false,
        details: { message: error.message }
      });
    }
    throw error;
  }
};

/**
 * Update customer's preferred merchant or designer
 */
const updateCustomerPreference = async ({ customerId, preferenceType, preferenceUserId }) => {
  const customer = await User.findById(customerId);
  if (!customer) {
    throw new NotFoundError('Customer not found');
  }

  const validRoles = {
    preferredMerchant: 'merchant',
    preferredDesigner: 'designer'
  };

  if (!validRoles[preferenceType]) {
    throw new BadRequestError('Invalid preference type');
  }

  // Verify the preference user is of the correct role
  const preferenceUser = await User.findOne({
    _id: preferenceUserId,
    role: validRoles[preferenceType]
  });
  if (!preferenceUser) {
    throw new BadRequestError('Invalid user for this preference type');
  }

  customer[preferenceType] = preferenceUserId;
  await customer.save();

  await AuditLog.create({
    eventType: 'preference_updated',
    customerId,
    recipientType: validRoles[preferenceType],
    recipientId: preferenceUserId,
    success: true,
    details: { preferenceType }
  });

  const updatedCustomer = customer.toObject();
  delete updatedCustomer.password;
  return updatedCustomer;
};

module.exports = {
  routeChat,
  updateCustomerPreference,
  agentQueue
};
