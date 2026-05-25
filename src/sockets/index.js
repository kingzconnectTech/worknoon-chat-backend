const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { handleSocketEvents } = require('./socketHandler');

const initSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        const allowedOrigin = process.env.CLIENT_URL;
        if (!allowedOrigin || allowedOrigin === '*') {
          return callback(null, true);
        }
        const normalizedOrigin = origin ? origin.replace(/\/$/, '') : '';
        const normalizedAllowed = allowedOrigin.replace(/\/$/, '');
        if (normalizedOrigin === normalizedAllowed) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      methods: ['GET', 'POST']
    }
  });

  // Socket.IO Middleware for Authentication
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;

      if (!token) {
        return next(new Error('Authentication error: Token not provided'));
      }

      // Verify token (handles Bearer prefix if passed)
      const pureToken = token.startsWith('Bearer ') ? token.slice(7) : token;
      const decoded = jwt.verify(
        pureToken,
        process.env.JWT_SECRET || 'supersecretjwtsecretforworknoonchatapplication2026'
      );

      const user = await User.findById(decoded.id);
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      // Attach user object to socket connection
      socket.user = user;
      next();
    } catch (error) {
      return next(new Error('Authentication error: Invalid or expired token'));
    }
  });

  // Setup connection handlers
  handleSocketEvents(io);

  return io;
};

module.exports = initSocket;
