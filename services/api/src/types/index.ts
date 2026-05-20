import { Types } from 'mongoose';

export interface IUser {
  username: string;
  email: string;
  password?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IMessage {
  chatId: string;
  sender: Types.ObjectId | string;
  receiver: Types.ObjectId | string;
  content: string;
  vectorIndexed: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}