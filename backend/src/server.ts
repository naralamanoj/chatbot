import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import { connectDB } from './config/db';
import apiRouter from './routes/api';
import { rateLimiter, errorHandler } from './middleware/common';
import { readDb } from './models/localDbEngine';
import { checkMongoConnection } from './config/db';
import { MongoUser, MongoConversation, MongoMessage } from './models/mongooseModels';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Config Middlewares
app.use(cors({
  origin: '*', // For development, allow all. In production, restrict to frontend url.
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(rateLimiter);

// Serve static uploaded files (so images/docs can be previewed/downloaded)
const uploadsPath = path.join(__dirname, '..', 'uploads');
app.use('/uploads', express.static(uploadsPath));

// Health Check API
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'Manoj AI Backend' });
});

// Root API Landing
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'online',
    message: 'Welcome to the Manoj AI Production Backend API.',
    documentation: 'Visit /dashboard for the admin dashboard.',
    endpoints: {
      dashboard: '/dashboard',
      health: '/health',
      auth: '/api/auth/*',
      chats: '/api/chats/*',
    },
    timestamp: new Date().toISOString()
  });
});

// Backend Admin Dashboard
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// Admin Stats API (used by dashboard)
app.get('/api/admin/stats', async (req, res) => {
  try {
    const isMongo = checkMongoConnection();
    const aiProvider = process.env.GEMINI_API_KEY ? 'Gemini' : process.env.OPENAI_API_KEY ? 'OpenAI' : 'Simulation';

    if (isMongo) {
      const [totalUsers, totalConversations, totalMessages, users, conversations, messages] = await Promise.all([
        MongoUser.countDocuments(),
        MongoConversation.countDocuments(),
        MongoMessage.countDocuments(),
        MongoUser.find({}, { passwordHash: 0 }).sort({ createdAt: -1 }).limit(50),
        MongoConversation.find().sort({ updatedAt: -1 }).limit(20),
        MongoMessage.find().sort({ createdAt: -1 }).limit(20),
      ]);
      return res.json({ totalUsers, totalConversations, totalMessages, aiProvider, users, conversations, messages });
    } else {
      const db = readDb();
      const safeUsers = db.users.map(({ passwordHash, ...u }) => u);
      return res.json({
        totalUsers: db.users.length,
        totalConversations: db.conversations.length,
        totalMessages: db.messages.length,
        aiProvider,
        users: safeUsers.slice().reverse(),
        conversations: db.conversations.slice().sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 20),
        messages: db.messages.slice().reverse().slice(0, 20),
      });
    }
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

// Main API Routes
app.use('/api', apiRouter);

// Global Error Handler
app.use(errorHandler);

// Connect Database and Start Server
async function startServer() {
  // Attempt DB Connection (Mongo vs Local Fallback inside)
  await connectDB();
  
  app.listen(PORT, () => {
    console.log(`🚀 [Server] Manoj AI server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode.`);
    console.log(`📊 [Dashboard] http://localhost:${PORT}/dashboard`);
    console.log(`🤖 [AI] Gemini API key: ${process.env.GEMINI_API_KEY ? '✅ Loaded' : '❌ Missing'}`);
  });
}

startServer();
