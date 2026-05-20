import { Schema, model, Document, Types } from 'mongoose';
import { IMessage } from '../types';

export interface IMessageDocument extends IMessage, Document {
  _id: Types.ObjectId;
}

const MessageSchema = new Schema<IMessageDocument>(
  {
    chatId: { type: String, required: true, index: true }, // Unified hash of sorted user IDs
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    receiver: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    content: { type: String, required: true },
    vectorIndexed: { type: Boolean, default: false, index: true }, // Trait for LangChain sync workers
  },
  {
    timestamps: true,
  }
);

// Compound index to guarantee rapid lookups when loading historical logs between users
MessageSchema.index({ chatId: 1, createdAt: -1 });

export const MessageModel = model<IMessageDocument>('Message', MessageSchema);