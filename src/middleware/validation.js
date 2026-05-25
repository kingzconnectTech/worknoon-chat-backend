const { BadRequestError } = require('../utils/errors');
const mongoose = require('mongoose');

const validateSignup = (req, res, next) => {
  const { name, email, password, role } = req.body;

  if (!name || typeof name !== 'string' || name.trim() === '') {
    return next(new BadRequestError('Name is required and must be a valid string'));
  }

  if (!email || typeof email !== 'string' || !/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(email)) {
    return next(new BadRequestError('Please provide a valid email address'));
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    return next(new BadRequestError('Password is required and must be at least 6 characters long'));
  }

  const validRoles = ['admin', 'agent', 'customer', 'designer', 'merchant'];
  if (role && !validRoles.includes(role)) {
    return next(new BadRequestError(`Role must be one of: ${validRoles.join(', ')}`));
  }

  next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body;

  if (!email || typeof email !== 'string' || email.trim() === '') {
    return next(new BadRequestError('Email is required'));
  }

  if (!password || typeof password !== 'string' || password.trim() === '') {
    return next(new BadRequestError('Password is required'));
  }

  next();
};

const validateSendMessage = (req, res, next) => {
  const { conversationId, text } = req.body;

  if (!conversationId || !mongoose.Types.ObjectId.isValid(conversationId)) {
    return next(new BadRequestError('Valid conversationId is required'));
  }

  // A message must contain either text or attachments (uploaded via multer)
  const files = req.files || (req.file ? [req.file] : []);
  const hasText = text && typeof text === 'string' && text.trim() !== '';
  const hasAttachments = files.length > 0;

  if (!hasText && !hasAttachments) {
    return next(new BadRequestError('Message cannot be empty. Send text or attach a file.'));
  }

  next();
};

module.exports = {
  validateSignup,
  validateLogin,
  validateSendMessage
};
