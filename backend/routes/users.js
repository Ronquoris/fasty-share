const express = require('express');
const jwt = require('jsonwebtoken');
const db = require('../models/database');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkeyshare123';

// Auth Middleware
const authMiddleware = (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');

        if (!token) {
            return res.status(401).json({ message: 'No auth token, access denied' });
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        const user = db.prepare('SELECT id, username, email, isOnline, lastSeen, peerId, createdAt FROM users WHERE id = ?').get(decoded.id);

        if (!user) {
            return res.status(401).json({ message: 'User not found, access denied' });
        }

        req.user = user;
        next();
    } catch (err) {
        res.status(401).json({ message: 'Token is invalid or expired' });
    }
};

// Search users
router.get('/search', authMiddleware, (req, res) => {
    try {
        const { query } = req.query;

        if (!query) {
            return res.status(200).json([]);
        }

        const searchPattern = `%${query}%`;
        const users = db.prepare(`
      SELECT id, username, email, isOnline, lastSeen, peerId
      FROM users
      WHERE id != ? AND (username LIKE ? OR email LIKE ?)
      LIMIT 10
    `).all(req.user.id, searchPattern, searchPattern);

        res.status(200).json(users);

    } catch (error) {
        console.error('Search Users Error:', error);
        res.status(500).json({ message: 'Internal server error while searching users' });
    }
});

// Get online users
router.get('/online', authMiddleware, (req, res) => {
    try {
        const users = db.prepare(`
      SELECT id, username, email, isOnline, lastSeen, peerId
      FROM users
      WHERE id != ? AND isOnline = 1
      LIMIT 20
    `).all(req.user.id);

        res.status(200).json(users);

    } catch (error) {
        console.error('Fetch Online Users Error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Get user profile
router.get('/me', authMiddleware, (req, res) => {
    res.status(200).json(req.user);
});

module.exports = router;
