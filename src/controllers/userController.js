const userService = require('../services/userService');
const { sendSuccess } = require('../utils/apiResponse');

/**
 * Get all users with optional filtering.
 */
const getUsers = async (req, res, next) => {
  try {
    const filters = {
      role: req.query.role,
      online: req.query.online,
      search: req.query.search
    };
    const users = await userService.getAllUsers(filters);
    return sendSuccess(res, { users }, 'Users list fetched successfully', 200);
  } catch (error) {
    next(error);
  }
};

/**
 * Get a specific user's details.
 */
const getUser = async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.params.id);
    return sendSuccess(res, { user }, 'User details fetched successfully', 200);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  getUser
};
