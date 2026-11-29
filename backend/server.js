require('dotenv').config();

if (!process.env.JWT_SECRET) {
  console.error('Missing JWT_SECRET environment variable. Copy backend/.env.example to backend/.env and set it.');
  process.exit(1);
}
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

// Initialize SQLite database (creates tables on first run)
const db = require('./models/database');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const setupSignalingSocket = require('./sockets/signaling');

const app = express();
const server = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

// Enable CORS for the frontend Vite server
const io = new Server(server, {
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    },
    maxHttpBufferSize: 1e8
});

app.use(cors({
    origin: CLIENT_URL,
    credentials: true,
}));

app.use(express.json());

// Main Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);

// Basic Health Check Route
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'active', message: 'Fasty Share Backend is running' });
});

// Setup Socket.io Signaling
setupSignalingSocket(io);

// Start Server
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});

// Graceful shutdown - close SQLite connection
process.on('SIGINT', () => {
    db.close();
    process.exit(0);
});
