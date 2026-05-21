import fs from 'fs';
import path from 'path';

const DB_FILE = path.join(__dirname, '..', '..', 'data', 'local_db.json');

export interface UserSchema {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  avatarUrl?: string;
  createdAt: string;
  settings?: Record<string, any>;
}

export interface ConversationSchema {
  id: string;
  userId: string;
  title: string;
  model: string;
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MessageSchema {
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
  createdAt: string;
}

interface LocalDatabase {
  users: UserSchema[];
  conversations: ConversationSchema[];
  messages: MessageSchema[];
}

// Ensure database file and directory exist
function initDb() {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(
      DB_FILE,
      JSON.stringify({ users: [], conversations: [], messages: [] }, null, 2),
      'utf8'
    );
  }
}

export function readDb(): LocalDatabase {
  initDb();
  try {
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading JSON DB, resetting...', error);
    const emptyDb = { users: [], conversations: [], messages: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(emptyDb, null, 2), 'utf8');
    return emptyDb;
  }
}

export function writeDb(data: LocalDatabase) {
  initDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}
