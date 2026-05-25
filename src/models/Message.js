const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    text: {
      type: String,
      trim: true,
      default: ''
    },
    attachments: [
      {
        type: String // File paths or storage URLs
      }
    ],
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    // Edit history: track previous versions
    editHistory: [
      {
        text: { type: String, trim: true },
        attachments: [{ type: String }],
        editedAt: { type: Date, default: Date.now }
      }
    ],
    // Soft delete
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

// Compound index for retrieval sorting by conversation and message date
messageSchema.index({ conversationId: 1, createdAt: 1 });
// Index to exclude soft deleted messages by default
messageSchema.index({ conversationId: 1, deletedAt: 1 });

const Message = mongoose.model('Message', messageSchema);

module.exports = Message;
