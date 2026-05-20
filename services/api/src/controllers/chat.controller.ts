import { Request, Response, NextFunction } from 'express';
import { MessageRepository } from '../repositories/message.repository';
import { LangChainService } from '../services/langchain.service';
import mongoose from 'mongoose';

const messageRepo = new MessageRepository();
const aiService = new LangChainService();

export const seedMockConversation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const chatId = 'jon_raghav_vacation_2026';
    const mockSender = new mongoose.Types.ObjectId().toString();   // Raghav
    const mockReceiver = new mongoose.Types.ObjectId().toString(); // Jon

    const mockConversations = [
      "Hey Jon, have you thought about where we should go for our vacation trip this summer?",
      "Yeah Raghav! I was thinking either Japan or maybe a tropical beach like Hawaii.",
      "Hawaii sounds amazing. We could do snorkeling, surfing, and check out the volcanoes.",
      "Agreed! Let's book the flights for Hawaii next month. I found some good deals on accommodation.",
      "Perfect. Don't let me forget to pack my waterproof camera for the snorkeling reef tour.",
      "By the way, did you finish that Express middleware optimization refactor at the office?",
      "Yeah, I handled the route payload compression. Page loads dropped by 40 percent."
    ];

    const generated = [];
    for (const contextText of mockConversations) {
      const msg = await messageRepo.createMessage({
        chatId,
        sender: mockSender,
        receiver: mockReceiver,
        content: contextText,
      });
      generated.push(msg);
    }

    // Instantly invoke LangChain sync pipeline to embed mock texts into ChromaDB
    const embeddedCount = await aiService.syncMessagesToVectorStore();

    return res.status(201).json({
      status: 'success',
      message: 'Mock conversational transcripts generated and indexed successfully.',
      chatId,
      recordsCreated: generated.length,
      vectorsIndexed: embeddedCount
    });
  } catch (err) {
    next(err);
  }
};

export const getRoomHistory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { chatId } = req.params;
    const limit = parseInt(req.query.limit as string, 10) || 10;
    const skip = parseInt(req.query.skip as string, 10) || 0;

    if (!chatId) {
      return res.status(400).json({
        status: 'fail',
        message: 'Missing required route parameter: chatId.'
      });
    }

    console.log(`🗃️ [HISTORY FETCH]: Retrieving the last ${limit} historical messages for room: [${chatId}]`);
    
    const messages = await messageRepo.getChatHistory(chatId, limit, skip);

    return res.status(200).json({
      status: 'success',
      chatId,
      resultsCount: messages.length,
      // FIXED: Spread into a new array first so we don't corrupt the underlying reference
      messages: [...messages].reverse() 
    });
  } catch (err) {
    next(err);
  }
};