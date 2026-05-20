import { Request, Response, NextFunction } from 'express';
import { LangChainService } from '../services/langchain.service';

const aiService = new LangChainService();

export const queryChatHistory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { chatId, question } = req.body;

    if (!chatId || !question) {
      return res.status(400).json({
        status: 'fail',
        message: 'Missing required payload inputs: chatId and question criteria.'
      });
    }

    console.log(`🤖 AI Pipeline active: Searching [${chatId}] for query: "${question}"`);
    
    const aiAnswer = await aiService.searchChatHistory(chatId, question);

    return res.status(200).json({
      status: 'success',
      chatId,
      query: question,
      response: aiAnswer
    });
  } catch (err) {
    next(err);
  }
};


export const streamQueryChatHistory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { chatId, question } = req.body;

    if (!chatId || !question) {
      return res.status(400).json({
        status: 'fail',
        message: 'Missing required payload inputs: chatId and question criteria.'
      });
    }

    // --- CONFIGURE SERVER-SENT EVENTS (SSE) HEADERS ---
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders(); // Instantly push empty buffer down the pipeline channel

    console.log(`📡 [STREAMING PIPELINE]: Streaming answers for room [${chatId}]`);

    // Fetch the asynchronous iterable stream from LangChain
    const tokenStream = await aiService.streamChatHistorySearch(chatId, question);

    // Consume chunk tokens as they emerge from your local Ollama CPU layers
    for await (const chunk of tokenStream) {
      // SSE format requires writing stringified objects prefixed with "data: " followed by two newlines
      res.write(`data: ${JSON.stringify({ token: chunk })}\n\n`);
    }

    // Inform the client device that the stream has completely finished text generation
    res.write('data: [DONE]\n\n');
    return res.end();

  } catch (err) {
    console.error('❌ Real-time controller streaming failure:', err);
    if (!res.headersSent) {
      res.status(500).json({ status: 'error', message: 'Token streaming runtime failed.' });
    } else {
      next(err);
    }
  }
};