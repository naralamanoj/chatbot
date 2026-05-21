import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import { connectDB } from './config/db';
import apiRouter from './routes/api';
import { rateLimiter, errorHandler } from './middleware/common';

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
    documentation: 'This backend serves the premium Manoj AI Chatbot platform.',
    timestamp: new Date().toISOString()
  });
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
  });
}

startServer();
