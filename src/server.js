// Load environment variables first
require('dotenv').config();

const http = require('http');
const app = require('./app');
const connectDB = require('./config/db');
const initSocket = require('./sockets');

// Handle Uncaught Exceptions
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION! Shutting down...');
  console.error(err.name, err.message, err.stack);
  process.exit(1);
});

// Seed default admin account if not present
const seedAdmin = async () => {
  try {
    const User = require('./models/User');
    const existing = await User.findOne({ role: 'admin' });
    if (!existing) {
      await User.create({
        name: 'Admin',
        email: process.env.ADMIN_EMAIL || 'admin@worknoon.com',
        password: process.env.ADMIN_PASSWORD || 'Admin@123!',
        role: 'admin'
      });
      console.log('Default admin account created: admin@worknoon.com / Admin@123!');
    }
  } catch (err) {
    console.error('Admin seeding failed:', err.message);
  }
};

// Connect to Database
connectDB().then(seedAdmin);

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.IO
const io = initSocket(server);
app.set('io', io);

// Define PORT
const PORT = process.env.PORT || 5000;

// Start Server
const activeServer = server.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

// Handle Unhandled Promise Rejections
process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED REJECTION! Shutting down server gracefully...');
  console.error(err.name, err.message);
  activeServer.close(() => {
    process.exit(1);
  });
});
