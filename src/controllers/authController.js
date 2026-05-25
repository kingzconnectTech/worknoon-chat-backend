const authService = require('../services/authService');
const { sendSuccess } = require('../utils/apiResponse');

/**
 * Handle user registration.
 */
const signup = async (req, res, next) => {
  try {
    const { name, email, password, role, avatar } = req.body;
    const result = await authService.signupUser({ name, email, password, role, avatar });
    return sendSuccess(res, result, 'User registered successfully', 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Handle user login.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await authService.loginUser({ email, password });
    return sendSuccess(res, result, 'User logged in successfully', 200);
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch currently logged in user info.
 */
const me = async (req, res, next) => {
  try {
    return sendSuccess(res, { user: req.user }, 'Current user profile fetched', 200);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  signup,
  login,
  me
};
