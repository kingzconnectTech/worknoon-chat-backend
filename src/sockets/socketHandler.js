const User = require('../models/User');
const messageService = require('../services/messageService');

// Map of userId string -> Set of socketId strings (to handle multiple device connections)
const onlineUsers = new Map();

const handleSocketEvents = (io) => {
  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    console.log(`User connected: ${socket.user.name} (${userId}) | Socket: ${socket.id}`);

    // Track active connection
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Update user's online state in database
    try {
      await User.findByIdAndUpdate(userId, { online: true, lastSeen: new Date() });
    } catch (err) {
      console.error(`Error updating online status for user ${userId}:`, err.message);
    }

    // Join personal user room (useful for direct notifications/invites)
    socket.join(`user_${userId}`);

    // Broadcast updated list of online user IDs
    io.emit('online_users', Array.from(onlineUsers.keys()));

    // 1. Join Conversation Room
    socket.on('join_conversation', (conversationId) => {
      socket.join(conversationId.toString());
      console.log(`Socket ${socket.id} (User: ${socket.user.name}) joined room: ${conversationId}`);
    });

    // 2. Real-time message sending
    socket.on('send_message', async ({ conversationId, text, attachments = [] }) => {
      try {
        // Create and save message
        const message = await messageService.createMessage({
          conversationId,
          senderId: socket.user._id,
          text,
          attachments
        });

        // Broadcast message to all room participants
        io.to(conversationId.toString()).emit('receive_message', message);
        console.log(`Real-time message sent in room ${conversationId} by ${socket.user.name}`);
      } catch (err) {
        socket.emit('error', { message: err.message || 'Failed to send message via WebSocket' });
      }
    });

    // 3. Typing Indicators
    socket.on('typing', ({ conversationId }) => {
      socket.to(conversationId.toString()).emit('typing', {
        conversationId,
        userId: socket.user._id,
        name: socket.user.name
      });
    });

    socket.on('stop_typing', ({ conversationId }) => {
      socket.to(conversationId.toString()).emit('stop_typing', {
        conversationId,
        userId: socket.user._id
      });
    });

    // 4. Message Read receipt logic
    socket.on('message_read', async ({ conversationId }) => {
      try {
        // Mark all messages as read by this user
        await messageService.markMessagesAsRead(conversationId, socket.user._id);

        // Broadcast read receipt to room
        io.to(conversationId.toString()).emit('message_read', {
          conversationId,
          userId: socket.user._id
        });
        console.log(`Read receipt broadcasted in room ${conversationId} for user ${socket.user.name}`);
      } catch (err) {
        socket.emit('error', { message: err.message || 'Failed to update read status' });
      }
    });

    // 5. Disconnect
    socket.on('disconnect', async () => {
      console.log(`Socket disconnected: ${socket.id}`);

      const userConnections = onlineUsers.get(userId);
      if (userConnections) {
        userConnections.delete(socket.id);

        // If no more active connections exist for the user, set offline status
        if (userConnections.size === 0) {
          onlineUsers.delete(userId);

          try {
            await User.findByIdAndUpdate(userId, { online: false, lastSeen: new Date() });
          } catch (err) {
            console.error(`Error updating offline status for user ${userId}:`, err.message);
          }

          // Broadcast updated online list
          io.emit('online_users', Array.from(onlineUsers.keys()));
          console.log(`User offline: ${socket.user.name} (${userId})`);
        }
      }
    });
  });
};

module.exports = {
  handleSocketEvents,
  onlineUsers
};
