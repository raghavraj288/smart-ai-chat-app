import { Server, Socket } from 'socket.io';
import { SocketService } from '../services/socket.service';
import { QueueService } from '../services/queue.service';
import mongoose from 'mongoose';

function generateChatId(userA: string, userB: string): string {
  return [userA, userB].sort().join('_');
}

export const registerChatSocketHandlers = (io: Server) => {
  io.on('connection', (socket: Socket) => {
    
    socket.on('session_register', (data: { userId: string }) => {
      if (!data.userId) return;
      SocketService.registerUser(data.userId, socket.id);
    });

    socket.on('join_room', (data: { userId: string; targetId: string }) => {
      const chatId = generateChatId(data.userId, data.targetId);
      socket.join(chatId);
    });

    socket.on('send_message', (data: { sender: string; receiver: string; content: string }) => {
      const { sender, receiver, content } = data;
      const chatId = generateChatId(sender, receiver);
      
      // Generate standard ID parameters proactively on the socket layer
      const optimizedMsgId = new mongoose.Types.ObjectId();
      const generatedTimestamp = new Date();

      const socketTransmissionPayload = {
        _id: optimizedMsgId,
        chatId,
        sender,
        receiver,
        content,
        createdAt: generatedTimestamp
      };

      // --- FLOW PHASE 1: INSTANT BROADCAST ---
      // Send directly to the active room channel participants immediately
      io.to(chatId).emit('receive_message', socketTransmissionPayload);

      // Trigger standard cross-room notification fallback if destination user is online
      const receiverSocketId = SocketService.getSocketIdByUserId(receiver);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('new_chat_notification', {
          sender,
          chatId,
          messagePreview: content.substring(0, 40)
        });
      }

      // --- FLOW PHASE 2: OFFLOAD TO QUEUE ---
      // Offload the heavy database and embedding processing to the RabbitMQ queue broker
      QueueService.publishMessage({
        messageId: optimizedMsgId.toString(),
        chatId,
        sender,
        receiver,
        content,
        timestamp: generatedTimestamp.toISOString()
      });

      console.log(`⚡ [SOCKET PIPE]: Broadcasted instantly to client devices. Offloaded trace payload to RabbitMQ.`);
    });

    socket.on('disconnect', () => {
      SocketService.removeUserBySocket(socket.id);
    });
  });
};