import { checkMongoConnection } from '../config/db';
import { MongoMessage, IMessage, MongoConversation } from '../models/mongooseModels';
import { readDb, writeDb, MessageSchema } from '../models/localDbEngine';
import { v4 as uuidv4 } from 'uuid';

export interface MessageDTO {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  files?: Array<{
    name: string;
    type: string;
    size: number;
    url: string;
  }>;
  createdAt: Date | string;
}

export class MessageRepository {
  static async create(msg: {
    conversationId: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    files?: Array<{ name: string; type: string; size: number; url: string }>;
  }): Promise<MessageDTO> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      const newMsg = new MongoMessage({
        conversationId: msg.conversationId,
        role: msg.role,
        content: msg.content,
        files: msg.files || []
      });
      const saved = await newMsg.save();

      // Update the parent conversation's updatedAt timestamp
      await MongoConversation.findByIdAndUpdate(msg.conversationId, { updatedAt: new Date() });

      return this.mapMongoToDTO(saved);
    } else {
      const db = readDb();
      const newMsg: MessageSchema = {
        id: uuidv4(),
        conversationId: msg.conversationId,
        role: msg.role,
        content: msg.content,
        files: msg.files || [],
        createdAt: new Date().toISOString()
      };
      db.messages.push(newMsg);

      // Update the parent conversation's updatedAt timestamp
      const convIndex = db.conversations.findIndex(c => c.id === msg.conversationId);
      if (convIndex !== -1) {
        db.conversations[convIndex].updatedAt = new Date().toISOString();
      }

      writeDb(db);
      return this.mapJSONToDTO(newMsg);
    }
  }

  static async findByConversationId(conversationId: string): Promise<MessageDTO[]> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      const msgs = await MongoMessage.find({ conversationId }).sort({ createdAt: 1 });
      return msgs.map(m => this.mapMongoToDTO(m));
    } else {
      const db = readDb();
      const msgs = db.messages
        .filter(m => m.conversationId === conversationId)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      return msgs.map(m => this.mapJSONToDTO(m));
    }
  }

  static async deleteByConversationId(conversationId: string): Promise<boolean> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      try {
        await MongoMessage.deleteMany({ conversationId });
        return true;
      } catch (err) {
        return false;
      }
    } else {
      const db = readDb();
      db.messages = db.messages.filter(m => m.conversationId !== conversationId);
      writeDb(db);
      return true;
    }
  }

  private static mapMongoToDTO(m: IMessage): MessageDTO {
    return {
      id: m._id.toString(),
      conversationId: m.conversationId.toString(),
      role: m.role,
      content: m.content,
      files: m.files,
      createdAt: m.createdAt
    };
  }

  private static mapJSONToDTO(m: MessageSchema): MessageDTO {
    return {
      id: m.id,
      conversationId: m.conversationId,
      role: m.role,
      content: m.content,
      files: m.files,
      createdAt: new Date(m.createdAt)
    };
  }
}
