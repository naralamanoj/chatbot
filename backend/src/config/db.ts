import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

let isMongoConnected = false;

export async function connectDB(): Promise<boolean> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log(' [DB] No MONGODB_URI found in env. Running in Local JSON Database Mode.');
    isMongoConnected = false;
    return false;
  }

  try {
    console.log(' [DB] Attempting MongoDB connection...');
    await mongoose.connect(uri);
    isMongoConnected = true;
    console.log('🚀 [DB] Successfully connected to MongoDB.');
    return true;
  } catch (error) {
    console.error('❌ [DB] MongoDB connection failed! Falling back to Local JSON Database. Error:', error);
    isMongoConnected = false;
    return false;
  }
}

export function checkMongoConnection(): boolean {
  return isMongoConnected;
}
