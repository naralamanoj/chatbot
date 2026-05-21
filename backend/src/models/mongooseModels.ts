import mongoose, { Schema } from 'mongoose';

// User Interface & Schema
export interface IUser {
  _id?: any;
  username: string;
  email: string;
  passwordHash: string;
  avatarUrl?: string;
  settings?: Record<string, any>;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>({
  username: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  avatarUrl: { type: String },
  settings: { type: Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now },
});

export const MongoUser = mongoose.model<IUser>('User', UserSchema);

// Conversation Interface & Schema
export interface IConversation {
  _id?: any;
  userId: mongoose.Types.ObjectId | string;
  title: string;
  model: string;
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ConversationSchema = new Schema<IConversation>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  model: { type: String, default: 'Manoj AI' },
  isPinned: { type: Boolean, default: false },
  isFavorite: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

export const MongoConversation = mongoose.model<IConversation>('Conversation', ConversationSchema);

// Message Interface & Schema
export interface IMessage {
  _id?: any;
  conversationId: mongoose.Types.ObjectId | string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  files?: Array<{
    name: string;
    type: string;
    size: number;
    url: string;
  }>;
  createdAt: Date;
}

const MessageSchema = new Schema<IMessage>({
  conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
  role: { type: String, required: true, enum: ['user', 'assistant', 'system'] },
  content: { type: String, required: true },
  files: [{
    name: String,
    type: String,
    size: Number,
    url: String
  }],
  createdAt: { type: Date, default: Date.now },
});

export const MongoMessage = mongoose.model<IMessage>('Message', MessageSchema);
