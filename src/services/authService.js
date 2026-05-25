const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { BadRequestError, UnauthorizedError } = require('../utils/errors');

/**
 * Generate a JWT token for the user.
 */
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET || 'supersecretjwtsecretforworknoonchatapplication2026',
    { expiresIn: '30d' }
  );
};

/**
 * Service to sign up a new user.
 */
const signupUser = async ({ name, email, password, role, avatar }) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new BadRequestError('Email is already registered');
  }

  const user = await User.create({
    name,
    email,
    password,
    role,
    avatar
  });

  // Exclude password from the returned object
  const userResponse = user.toObject();
  delete userResponse.password;

  const token = generateToken(user._id);

  return { user: userResponse, token };
};

/**
 * Service to log in an existing user.
 */
const loginUser = async ({ email, password }) => {
  // Explicitly select password to compare
  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    throw new UnauthorizedError('Invalid email or password');
  }

  // Update online status to true
  user.online = true;
  user.lastSeen = new Date();
  await user.save({ validateBeforeSave: false });

  const userResponse = user.toObject();
  delete userResponse.password;

  const token = generateToken(user._id);

  return { user: userResponse, token };
};

module.exports = {
  signupUser,
  loginUser,
  generateToken
};
