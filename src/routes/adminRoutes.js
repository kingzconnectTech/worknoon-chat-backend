const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { sendSuccess } = require('../utils/apiResponse');
const authService = require('../services/authService');
const User = require('../models/User');

// All admin routes require authentication + admin role
router.use(protect, authorize('admin'));

/**
 * POST /api/admin/users
 * Create a new agent, merchant, or designer account (admin only)
 */
const ADMIN_CREATABLE_ROLES = ['agent', 'merchant', 'designer'];

router.post('/users', async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'Name, email, password and role are required' });
    }
    if (!ADMIN_CREATABLE_ROLES.includes(role)) {
      return res.status(400).json({ error: `Role must be one of: ${ADMIN_CREATABLE_ROLES.join(', ')}` });
    }
    const result = await authService.signupUser({ name, email, password, role });
    return sendSuccess(res, result, `${role.charAt(0).toUpperCase() + role.slice(1)} account created successfully`, 201);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/admin/stats
 * Get platform statistics (admin only)
 */
router.get('/stats', async (req, res, next) => {
  try {
    console.log('=== GET /admin/stats ===');
    const totalUsers = await User.countDocuments({ role: { $in: ADMIN_CREATABLE_ROLES } });
    console.log('Total users (admin-created):', totalUsers);
    const Conversation = require('../models/Conversation');
    const activeConversations = await Conversation.countDocuments();
    console.log('Active conversations:', activeConversations);
    const Message = require('../models/Message');
    const totalMessages = await Message.countDocuments();
    console.log('Total messages:', totalMessages);

    // Get per-role conversation counts
    const users = await User.find({ role: { $in: ADMIN_CREATABLE_ROLES } });
    console.log('Fetched admin-created users:', users);
    const userIdsByRole = {};
    ADMIN_CREATABLE_ROLES.forEach(role => userIdsByRole[role] = []);
    users.forEach(u => userIdsByRole[u.role].push(u._id));

    const roleConversationCounts = {};
    for (const role of ADMIN_CREATABLE_ROLES) {
      const count = await Conversation.countDocuments({ 
        participants: { $in: userIdsByRole[role] } 
      });
      roleConversationCounts[role] = count;
    }
    console.log('Role conversation counts:', roleConversationCounts);
    
    const responseData = { 
      totalUsers, 
      activeConversations, 
      totalMessages,
      roleConversationCounts
    };
    console.log('Returning stats data:', responseData);
    return sendSuccess(res, responseData, 'Stats fetched successfully', 200);
  } catch (error) {
    console.error('Error in /admin/stats:', error);
    next(error);
  }
});

/**
 * GET /api/admin/users
 * List all admin-created accounts (agent, merchant, designer)
 */
router.get('/users', async (req, res, next) => {
  try {
    console.log('=== GET /admin/users ===');
    console.log('Looking for users with roles:', ADMIN_CREATABLE_ROLES);
    const users = await User.find({ role: { $in: ADMIN_CREATABLE_ROLES } }).select('-password').sort({ createdAt: -1 });
    console.log('Found users:', users);
    return sendSuccess(res, { users }, 'Users fetched successfully', 200);
  } catch (error) {
    console.error('Error in /admin/users:', error);
    next(error);
  }
});

/**
 * DELETE /api/admin/users/:id
 * Delete an admin-created user account (admin only)
 */
router.delete('/users/:id', async (req, res, next) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    return sendSuccess(res, null, 'User removed successfully', 200);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
