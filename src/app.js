const express = require('express');
const cors = require('cors');
const path = require('path');
const errorHandler = require('./middleware/error');
const { authLimiter, apiLimiter, strictLimiter } = require('./middleware/rateLimiter');

// Import routes
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const conversationRoutes = require('./routes/conversationRoutes');
const messageRoutes = require('./routes/messageRoutes');
const adminRoutes = require('./routes/adminRoutes');
const routingRoutes = require('./routes/routingRoutes');

const app = express();

// Middlewares
app.use(cors({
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
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve file uploads statically
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Routes mapping with rate limiters
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', apiLimiter, userRoutes);
app.use('/api/conversations', apiLimiter, conversationRoutes);
app.use('/api/messages', apiLimiter, messageRoutes);
app.use('/api/admin', strictLimiter, adminRoutes);
app.use('/api/routing', apiLimiter, routingRoutes);

// Base health check route
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Welcome to the Worknoon Chat System API'
  });
});

// Fallback for unmapped routes
app.use('*', (req, res, next) => {
  const { NotFoundError } = require('./utils/errors');
  next(new NotFoundError(`Cannot find path ${req.originalUrl} on this server`));
});

// Global Error Handler Middleware
app.use(errorHandler);

module.exports = app;
