import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { ConversationRepository } from '../repositories/conversationRepository';
import { MessageRepository } from '../repositories/messageRepository';
import { AIService } from '../services/aiService';
import path from 'path';
import fs from 'fs';

export class ChatController {
  // Create a new conversation
  static async createChat(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { title, model } = req.body;

      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const newConv = await ConversationRepository.create(
        userId,
        title || 'New Conversation',
        model || 'Manoj AI'
      );

      res.status(201).json({ conversation: newConv });
    } catch (error) {
      console.error('Create chat error:', error);
      res.status(500).json({ error: 'Failed to create chat.' });
    }
  }

  // Get user conversations
  static async getUserChats(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const chats = await ConversationRepository.findByUserId(userId);
      res.status(200).json({ conversations: chats });
    } catch (error) {
      console.error('Get chats error:', error);
      res.status(500).json({ error: 'Failed to retrieve conversations.' });
    }
  }

  // Update conversation settings (rename, pin, favorite)
  static async updateChat(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const { title, model, isPinned, isFavorite } = req.body;

      const updates: any = {};
      if (title !== undefined) updates.title = title;
      if (model !== undefined) updates.model = model;
      if (isPinned !== undefined) updates.isPinned = isPinned;
      if (isFavorite !== undefined) updates.isFavorite = isFavorite;

      const updated = await ConversationRepository.update(id, updates);
      if (!updated) {
        return res.status(404).json({ error: 'Conversation not found' });
      }

      res.status(200).json({ conversation: updated });
    } catch (error) {
      console.error('Update chat error:', error);
      res.status(500).json({ error: 'Failed to update conversation.' });
    }
  }

  // Delete conversation
  static async deleteChat(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;

      const success = await ConversationRepository.delete(id);
      if (!success) {
        return res.status(404).json({ error: 'Conversation not found or already deleted.' });
      }

      // Delete messages under this conversation
      await MessageRepository.deleteByConversationId(id);

      res.status(200).json({ message: 'Conversation deleted successfully.' });
    } catch (error) {
      console.error('Delete chat error:', error);
      res.status(500).json({ error: 'Failed to delete conversation.' });
    }
  }

  // Get messages for a conversation
  static async getChatMessages(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const messages = await MessageRepository.findByConversationId(id);
      res.status(200).json({ messages });
    } catch (error) {
      console.error('Get messages error:', error);
      res.status(500).json({ error: 'Failed to fetch messages.' });
    }
  }

  // Save the user message first, then client will start listening to the stream
  static async saveUserMessage(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params; // conversation ID
      const { content, files } = req.body;

      if (!content && (!files || files.length === 0)) {
        return res.status(400).json({ error: 'Message content or files required.' });
      }

      // Save user message
      const savedUserMsg = await MessageRepository.create({
        conversationId: id,
        role: 'user',
        content: content || 'Uploaded file(s)',
        files: files
      });

      res.status(201).json({ message: savedUserMsg });
    } catch (error) {
      console.error('Save message error:', error);
      res.status(500).json({ error: 'Failed to save message.' });
    }
  }

  // Handle streaming AI responses (via Server-Sent Events)
  static async streamAIResponse(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params; // conversation ID
      const systemPrompt = req.query.systemPrompt as string | undefined;
      const model = req.query.model as string | undefined;

      // Fetch conversation
      const conv = await ConversationRepository.findById(id);
      if (!conv) {
        return res.status(404).json({ error: 'Conversation not found' });
      }

      // Fetch messages history to feed the AI context
      const messages = await MessageRepository.findByConversationId(id);
      
      // Get the last user message
      const userMsgs = messages.filter(m => m.role === 'user');
      if (userMsgs.length === 0) {
        return res.status(400).json({ error: 'No user message found to respond to.' });
      }
      
      const lastUserMsg = userMsgs[userMsgs.length - 1];
      
      // Map other history before the last message to history param
      const history = messages
        .slice(0, messages.length - 1)
        .map(m => ({
          role: m.role,
          content: m.content
        }));

      // Trigger the streaming service
      await AIService.streamChatResponse({
        conversationId: id,
        userPrompt: lastUserMsg.content,
        history,
        systemPrompt,
        model: model || conv.model,
        res
      });
    } catch (error) {
      console.error('Stream response error:', error);
      res.status(500).json({ error: 'Failed to stream AI response.' });
    }
  }

  // Handle file uploads
  static async uploadFile(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded.' });
      }

      const fileUrl = `/uploads/${req.file.filename}`;
      res.status(200).json({
        name: req.file.originalname,
        type: req.file.mimetype,
        size: req.file.size,
        url: fileUrl
      });
    } catch (error) {
      console.error('File upload error:', error);
      res.status(500).json({ error: 'Failed to process file upload.' });
    }
  }
}
