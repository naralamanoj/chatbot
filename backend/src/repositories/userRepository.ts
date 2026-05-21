import { checkMongoConnection } from '../config/db';
import { MongoUser, IUser } from '../models/mongooseModels';
import { readDb, writeDb, UserSchema } from '../models/localDbEngine';
import { v4 as uuidv4 } from 'uuid';

export interface UserDTO {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  avatarUrl?: string;
  settings?: Record<string, any>;
  createdAt: Date | string;
}

export class UserRepository {
  static async findByEmail(email: string): Promise<UserDTO | null> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      const user = await MongoUser.findOne({ email: email.toLowerCase() });
      if (!user) return null;
      return this.mapMongoToDTO(user);
    } else {
      const db = readDb();
      const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
      if (!user) return null;
      return this.mapJSONToDTO(user);
    }
  }

  static async findById(id: string): Promise<UserDTO | null> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      try {
        const user = await MongoUser.findById(id);
        if (!user) return null;
        return this.mapMongoToDTO(user);
      } catch (err) {
        return null;
      }
    } else {
      const db = readDb();
      const user = db.users.find(u => u.id === id);
      if (!user) return null;
      return this.mapJSONToDTO(user);
    }
  }

  static async create(user: { username: string; email: string; passwordHash: string; avatarUrl?: string }): Promise<UserDTO> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      const newUser = new MongoUser({
        username: user.username,
        email: user.email.toLowerCase(),
        passwordHash: user.passwordHash,
        avatarUrl: user.avatarUrl,
        settings: { theme: 'dark', language: 'en', systemPrompt: '' }
      });
      const saved = await newUser.save();
      return this.mapMongoToDTO(saved);
    } else {
      const db = readDb();
      const newUser: UserSchema = {
        id: uuidv4(),
        username: user.username,
        email: user.email.toLowerCase(),
        passwordHash: user.passwordHash,
        avatarUrl: user.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(user.username)}`,
        settings: { theme: 'dark', language: 'en', systemPrompt: '' },
        createdAt: new Date().toISOString()
      };
      db.users.push(newUser);
      writeDb(db);
      return this.mapJSONToDTO(newUser);
    }
  }

  static async update(id: string, updates: Partial<Omit<UserDTO, 'id' | 'email'>>): Promise<UserDTO | null> {
    const isMongo = checkMongoConnection();
    if (isMongo) {
      try {
        const mongoUpdates: Record<string, any> = {};
        if (updates.username) mongoUpdates.username = updates.username;
        if (updates.passwordHash) mongoUpdates.passwordHash = updates.passwordHash;
        if (updates.avatarUrl) mongoUpdates.avatarUrl = updates.avatarUrl;
        if (updates.settings) mongoUpdates.settings = updates.settings;

        const updated = await MongoUser.findByIdAndUpdate(id, { $set: mongoUpdates }, { new: true });
        if (!updated) return null;
        return this.mapMongoToDTO(updated);
      } catch (err) {
        return null;
      }
    } else {
      const db = readDb();
      const userIndex = db.users.findIndex(u => u.id === id);
      if (userIndex === -1) return null;

      const user = db.users[userIndex];
      if (updates.username) user.username = updates.username;
      if (updates.passwordHash) user.passwordHash = updates.passwordHash;
      if (updates.avatarUrl) user.avatarUrl = updates.avatarUrl;
      if (updates.settings) user.settings = { ...user.settings, ...updates.settings };

      db.users[userIndex] = user;
      writeDb(db);
      return this.mapJSONToDTO(user);
    }
  }

  private static mapMongoToDTO(user: IUser): UserDTO {
    return {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      passwordHash: user.passwordHash,
      avatarUrl: user.avatarUrl,
      settings: user.settings,
      createdAt: user.createdAt
    };
  }

  private static mapJSONToDTO(user: UserSchema): UserDTO {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      passwordHash: user.passwordHash,
      avatarUrl: user.avatarUrl,
      settings: user.settings,
      createdAt: new Date(user.createdAt)
    };
  }
}
