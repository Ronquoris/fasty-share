const mongoose = require('mongoose');

const transferHistorySchema = new mongoose.Schema({
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    receiverId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    fileName: {
        type: String,
        required: true
    },
    fileSize: {
        type: Number, // in bytes
        required: true
    },
    fileType: {
        type: String, // mime type e.g., 'image/jpeg'
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'completed', 'rejected', 'failed', 'cancelled'],
        default: 'pending'
    },
    duration: {
        type: Number, // in milliseconds
        default: 0
    }
}, { timestamps: true });

module.exports = mongoose.model('TransferHistory', transferHistorySchema);
