const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { sendSuccess } = require('../utils/apiResponse');
const routingService = require('../services/routingService');

// All routing routes require authentication
router.use(protect);

/**
 * POST /api/routing/chat
 * Route a customer's chat to the appropriate recipient
 */
router.post('/chat', async (req, res, next) => {
  try {
    const { recipientType } = req.body;
    const result = await routingService.routeChat({
      customerId: req.user._id,
      recipientType
    });
    return sendSuccess(res, result, 'Chat routed successfully', 200);
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/routing/preference
 * Update customer's preferred merchant or designer
 */
router.put('/preference', async (req, res, next) => {
  try {
    const { preferenceType, preferenceUserId } = req.body;
    const result = await routingService.updateCustomerPreference({
      customerId: req.user._id,
      preferenceType,
      preferenceUserId
    });
    return sendSuccess(res, { user: result }, 'Preference updated successfully', 200);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
