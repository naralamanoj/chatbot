import { checkMongoConnection } from '../config/db';
import { MongoConversation, IConversation } from '../models/mongooseModels';
import { readDb, writeDb, ConversationSchema } from '../models/localDbEngine';
import { v4 as uuidv4 } from 'uuid';

export interface ConversationDTO {
  id: string;
  userId: string;
  title: string;
  model: string;
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export class ConversationRepository {
  static async create(userId: string, title: string, model: string): Promise<ConversationDTO> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      const newConv = new MongoConversation({
        userId,
        title,
        model,
        isPinned: false,
        isFavorite: false
      });
      const saved = await newConv.save();
      return this.mapMongoToDTO(saved);
    } else {
      const db = readDb();
      const newConv: ConversationSchema = {
        id: uuidv4(),
        userId,
        title,
        model,
        isPinned: false,
        isFavorite: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.conversations.push(newConv);
      writeDb(db);
      return this.mapJSONToDTO(newConv);
    }
  }

  static async findById(id: string): Promise<ConversationDTO | null> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      try {
        const conv = await MongoConversation.findById(id);
        if (!conv) return null;
        return this.mapMongoToDTO(conv);
      } catch (err) {
        return null;
      }
    } else {
      const db = readDb();
      const conv = db.conversations.find(c => c.id === id);
      if (!conv) return null;
      return this.mapJSONToDTO(conv);
    }
  }

  static async findByUserId(userId: string): Promise<ConversationDTO[]> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      const convs = await MongoConversation.find({ userId }).sort({ updatedAt: -1 });
      return convs.map(c => this.mapMongoToDTO(c));
    } else {
      const db = readDb();
      const convs = db.conversations
        .filter(c => c.userId === userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      return convs.map(c => this.mapJSONToDTO(c));
    }
  }

  static async update(id: string, updates: Partial<Omit<ConversationDTO, 'id' | 'userId'>>): Promise<ConversationDTO | null> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      try {
        const mongoUpdates: Record<string, any> = { ...updates, updatedAt: new Date() };
        const updated = await MongoConversation.findByIdAndUpdate(id, { $set: mongoUpdates }, { new: true });
        if (!updated) return null;
        return this.mapMongoToDTO(updated);
      } catch (err) {
        return null;
      }
    } else {
      const db = readDb();
      const index = db.conversations.findIndex(c => c.id === id);
      if (index === -1) return null;

      const conv = db.conversations[index];
      if (updates.title !== undefined) conv.title = updates.title;
      if (updates.model !== undefined) conv.model = updates.model;
      if (updates.isPinned !== undefined) conv.isPinned = updates.isPinned;
      if (updates.isFavorite !== undefined) conv.isFavorite = updates.isFavorite;
      conv.updatedAt = new Date().toISOString();

      db.conversations[index] = conv;
      writeDb(db);
      return this.mapJSONToDTO(conv);
    }
  }

  static async delete(id: string): Promise<boolean> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      try {
        const res = await MongoConversation.findByIdAndDelete(id);
        return res !== null;
      } catch (err) {
        return false;
      }
    } else {
      const db = readDb();
      const lengthBefore = db.conversations.length;
      db.conversations = db.conversations.filter(c => c.id !== id);
      // Clean up orphaned messages as well
      db.messages = db.messages.filter(m => m.conversationId !== id);
      writeDb(db);
      return db.conversations.length < lengthBefore;
    }
  }

  private static mapMongoToDTO(c: IConversation): ConversationDTO {
    return {
      id: c._id.toString(),
      userId: c.userId.toString(),
      title: c.title,
      model: c.model,
      isPinned: c.isPinned,
      isFavorite: c.isFavorite,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt
    };
  }

  private static mapJSONToDTO(c: ConversationSchema): ConversationDTO {
    return {
      id: c.id,
      userId: c.userId,
      title: c.title,
      model: c.model,
      isPinned: c.isPinned,
      isFavorite: c.isFavorite,
      createdAt: new Date(c.createdAt),
      updatedAt: new Date(c.updatedAt)
    };
  }
}
