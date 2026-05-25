const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
      }
    ],
    type: {
      type: String,
      enum: ['support', 'merchant', 'designer'],
      default: 'support',
      required: true
    },
    name: {
      type: String,
      trim: true,
      default: ''
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message'
    },
    // Map of User ID (as string) to unread count (number)
    // Example: { "60c72b2f9b1d8b2bad000001": 2, "60c72b2f9b1d8b2bad000002": 0 }
    unreadCounts: {
      type: Map,
      of: Number,
      default: {}
    },
    // Soft delete for conversations
    deletedAt: {
      type: Date,
      default: null
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Index participants for fast query lookups
conversationSchema.index({ participants: 1, deletedAt: 1 });

const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;
