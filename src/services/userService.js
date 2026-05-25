const User = require('../models/User');
const { NotFoundError } = require('../utils/errors');

/**
 * Service to fetch all users with optional filtering.
 */
const getAllUsers = async (filters = {}) => {
  const query = {};

  if (filters.role) {
    query.role = filters.role;
  }

  if (filters.online !== undefined) {
    query.online = filters.online === 'true' || filters.online === true;
  }

  if (filters.search) {
    query.$or = [
      { name: { $regex: filters.search, $options: 'i' } },
      { email: { $regex: filters.search, $options: 'i' } }
    ];
  }

  // Find users, excluding password field
  return await User.find(query).sort({ name: 1 });
};

/**
 * Service to fetch a single user by ID.
 */
const getUserById = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  return user;
};

module.exports = {
  getAllUsers,
  getUserById
};
