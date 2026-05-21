import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { AuthController } from '../controllers/authController';
import { ChatController } from '../controllers/chatController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // limit 10MB
});

// Authentication Routes
router.post('/auth/signup', AuthController.signup);
router.post('/auth/login', AuthController.login);
router.post('/auth/forgot-password', AuthController.forgotPassword);
router.get('/auth/profile', authenticateToken, AuthController.getProfile);
router.put('/auth/profile', authenticateToken, AuthController.updateProfile);

// Chat Routes
router.post('/chats', authenticateToken, ChatController.createChat);
router.get('/chats', authenticateToken, ChatController.getUserChats);
router.put('/chats/:id', authenticateToken, ChatController.updateChat);
router.delete('/chats/:id', authenticateToken, ChatController.deleteChat);

// Message & Generation Routes
router.get('/chats/:id/messages', authenticateToken, ChatController.getChatMessages);
router.post('/chats/:id/messages', authenticateToken, ChatController.saveUserMessage);
router.get('/chats/:id/stream', authenticateToken, ChatController.streamAIResponse); // SSE endpoint

// File Upload Route
router.post('/chats/upload', authenticateToken, upload.single('file'), ChatController.uploadFile);

export default router;
