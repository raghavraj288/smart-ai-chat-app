import { MessageModel, IMessageDocument } from '../models/message.model';
import { Types } from 'mongoose';

export class MessageRepository {
  /**
   * Persists a real-time conversational exchange block to MongoDB
   */
  public async createMessage(data: {
    chatId: string;
    sender: string;
    receiver: string;
    content: string;
  }): Promise<IMessageDocument> { // Fixed from 'Bone' to 'Promise'
    return await MessageModel.create({
      chatId: data.chatId,
      sender: new Types.ObjectId(data.sender),
      receiver: new Types.ObjectId(data.receiver),
      content: data.content,
      vectorIndexed: false, // Needs to be processed by LangChain service later
    });
  }
  /**
   * Retrieves paginated chat history for a given room/chatId
   */
public async getChatHistory(chatId: string, limit: number, skip: number) {
  return await MessageModel.find({ chatId })
    .sort({ createdAt: -1 }) // 1. Grab the newest ones first
    .skip(skip)              // 2. Skip for pagination
    .limit(limit)            // 3. Cut off at your limit (e.g., 15)
    .exec();
}

  /**
   * Gathers unindexed documents so LangChain can batch-embed them into ChromaDB
   */
  public async getUnindexedMessages(limit = 100): Promise<IMessageDocument[]> {
    return await MessageModel.find({ vectorIndexed: false })
      .limit(limit)
      .exec();
  }

  /**
   * Updates tracking states once vectors have successfully hit ChromaDB storage targets
   */
  public async markAsIndexed(messageIds: string[]): Promise<void> {
    await MessageModel.updateMany(
      { _id: { $in: messageIds.map(id => new Types.ObjectId(id)) } },
      { $set: { vectorIndexed: true } }
    );
  }
}