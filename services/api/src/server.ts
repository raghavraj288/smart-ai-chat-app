import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { ENV } from './config/env';
import { DatabaseConnection } from './config/db';
import { QueueService } from './services/queue.service';
import { MessageConsumerWorker } from './services/worker.service';
import { SocketService } from './services/socket.service';
import { registerChatSocketHandlers } from './socket/chat.socket';
// import { queryChatHistory } from './controllers/ai.controller';
import { queryChatHistory, streamQueryChatHistory } from './controllers/ai.controller';
import { seedMockConversation, getRoomHistory } from './controllers/chat.controller';
import mongoose from 'mongoose';

const app = express();
app.use(cors());
app.use(express.json());

app.post('/api/diagnostics/search', queryChatHistory);
app.post('/api/diagnostics/seed', seedMockConversation);
app.post('/api/diagnostics/search/stream', streamQueryChatHistory);
app.get('/api/chats/:chatId', getRoomHistory);

// 1. Insert this clean-up route near your other test paths in src/server.ts
app.post('/api/diagnostics/purge', async (req, res, next) => {
  try {
    // A. Flush transactional MongoDB collections
    await mongoose.connection.db?.dropDatabase();
    console.log('🧹 MongoDB completely dropped and initialized to blank state.');

    // B. Flush the remote ChromaDB collection via its REST API
    const chromaResponse = await fetch(`${ENV.CHROMA_URL}/api/v1/collections/chat_history_vectors`, {
      method: 'DELETE'
    });
    
    console.log(`🧹 ChromaDB collection deleted. Reset response status: ${chromaResponse.status}`);

    return res.status(200).json({
      status: 'success',
      message: 'System databases cleared successfully. Environment initialized to virgin state.'
    });
  } catch (err) {
    next(err);
  }
});

const httpServer = createServer(app);
const io = SocketService.init(httpServer);
registerChatSocketHandlers(io);

const startServer = async () => {
  // 1. Establish transactional DB linking
  await DatabaseConnection.connect();

  // 2. Connect to RabbitMQ message broker node
  await QueueService.init();

  // 3. Kickoff asynchronous background ingestion workers
  await MessageConsumerWorker.start();

  httpServer.listen(ENV.PORT, () => {
    console.log(`🚀 Event-Driven Smart Chat Engine online on port ${ENV.PORT}`);
  });
};

startServer().catch((err) => {
  console.error('❌ CRITICAL BOOTSTRAP TERMINATION FAULT:', err);
});