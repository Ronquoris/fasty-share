const jwt = require('jsonwebtoken');
const db = require('../models/database');

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkeyshare123';

module.exports = function setupSignalingSocket(io) {
    // Middleware to authenticate socket connections
    io.use((socket, next) => {
        try {
            const token = socket.handshake.auth.token;

            if (!token) {
                return next(new Error('Authentication error: No token'));
            }

            const decoded = jwt.verify(token, JWT_SECRET);
            const user = db.prepare('SELECT id, username, email FROM users WHERE id = ?').get(decoded.id);

            if (!user) {
                return next(new Error('Authentication error: User not found'));
            }

            // Attach user info to socket
            socket.user = user;
            next();
        } catch (err) {
            next(new Error('Authentication error: Invalid token'));
        }
    });

    io.on('connection', (socket) => {
        console.log(`🔌 User Connected: ${socket.user.username} (${socket.id})`);

        // Update user status in DB
        try {
            db.prepare('UPDATE users SET isOnline = 1, peerId = ?, lastSeen = datetime("now") WHERE id = ?')
                .run(socket.id, socket.user.id);

            // Broadcast to all that this user is online
            socket.broadcast.emit('user-status-changed', {
                userId: socket.user.id,
                isOnline: true,
                peerId: socket.id
            });
        } catch (err) {
            console.error("Error updating connection status:", err);
        }

        // ==== WebRTC Signaling Events ====

        // 1. Send Transfer Request
        socket.on('transfer-request', ({ targetPeerId, fileInfo }) => {
            console.log(`📡 Transfer request from ${socket.user.username} to ${targetPeerId}`);
            io.to(targetPeerId).emit('incoming-transfer-request', {
                senderId: socket.user.id,
                senderName: socket.user.username,
                senderPeerId: socket.id,
                fileInfo
            });
        });

        // 2. Transfer Accepted by Receiver
        socket.on('transfer-accepted', ({ targetPeerId }) => {
            console.log(`✅ Transfer accepted by ${socket.user.username}`);
            io.to(targetPeerId).emit('transfer-accepted', {
                receiverPeerId: socket.id
            });
        });

        // 3. Transfer Rejected by Receiver
        socket.on('transfer-rejected', ({ targetPeerId }) => {
            console.log(`❌ Transfer rejected by ${socket.user.username}`);
            io.to(targetPeerId).emit('transfer-rejected', {
                receiverPeerId: socket.id,
                reason: 'Receiver declined the request'
            });
        });

        // 4. WebRTC Offer (Sender -> Receiver)
        socket.on('webrtc-offer', ({ targetPeerId, offer }) => {
            io.to(targetPeerId).emit('webrtc-offer', {
                senderPeerId: socket.id,
                offer
            });
        });

        // 5. WebRTC Answer (Receiver -> Sender)
        socket.on('webrtc-answer', ({ targetPeerId, answer }) => {
            io.to(targetPeerId).emit('webrtc-answer', {
                receiverPeerId: socket.id,
                answer
            });
        });

        // 6. ICE Candidates (Trickle ICE)
        socket.on('ice-candidate', ({ targetPeerId, candidate }) => {
            io.to(targetPeerId).emit('ice-candidate', {
                peerId: socket.id,
                candidate
            });
        });

        // Disconnect Handle
        socket.on('disconnect', () => {
            console.log(`🔴 User Disconnected: ${socket.user.username} (${socket.id})`);

            try {
                db.prepare('UPDATE users SET isOnline = 0, peerId = NULL, lastSeen = datetime("now") WHERE id = ?')
                    .run(socket.user.id);

                socket.broadcast.emit('user-status-changed', {
                    userId: socket.user.id,
                    isOnline: false,
                    peerId: null
                });
            } catch (err) {
                console.error("Error updating disconnect status:", err);
            }
        });
    });
};
