import dotenv from 'dotenv';
import path from 'path';

// Parse active values from the mounted environment root file descriptor
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const ENV = {
  PORT: parseInt(process.env.PORT || '5000', 10),
  MONGO_URI: process.env.MONGO_URI || 'mongodb://mongodb:27017/smart_chat',
  CHROMA_URL: process.env.CHROMA_URL || 'http://chromadb:8000',
  OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL || 'http://ollama:11434',
  JWT_SECRET: process.env.JWT_SECRET || 'fallback_secret_key_sign_target',
  LLM_MODEL: process.env.LLM_MODEL || 'llama3',
  EMBEDDING_MODEL: process.env.EMBEDDING_MODEL || 'nomic-embed-text',
  NODE_ENV: process.env.NODE_ENV || 'development'
} as const;

// Quick initialization check: Crash early if critical connection strings are absent
if (!process.env.MONGO_URI && ENV.NODE_ENV === 'production') {
  throw new Error('❌ CRITICAL CONFIGURATION FAULT: MONGO_URI missing from execution scope.');
}