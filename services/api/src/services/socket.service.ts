import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';

export class SocketService {
  private static io: Server | null = null;
  // Tracks connection maps using memory lookups for rapid horizontal notification alerts
  private static connectedUsers: Map<string, string> = new Map(); // userId -> socketId

  /**
   * Initializes the monolithic Socket.io container layer
   */
  public static init(server: HttpServer): Server {
    this.io = new Server(server, {
      cors: {
        origin: '*', // Adjust to specific frontend domain headers during production stages
        methods: ['GET', 'POST']
      }
    });

    console.log('⚡ Real-time Socket.io engine container attached successfully.');
    return this.io;
  }

  /**
   * Safe getter block to guarantee thread safety when triggering real-time alerts across models
   */
  public static getIO(): Server {
    if (!this.io) {
      throw new Error('❌ SOCKET CONFIGURATION FAULT: Attempted retrieval before init loop completion.');
    }
    return this.io;
  }

  /**
   * Registers an active socket session descriptor linked to a specific user hash
   */
  public static registerUser(userId: string, socketId: string): void {
    this.connectedUsers.set(userId, socketId);
  }

  /**
   * Cleans up memory space maps when connections drop
   */
  public static removeUserBySocket(socketId: string): void {
    for (const [userId, id] of this.connectedUsers.entries()) {
      if (id === socketId) {
        this.connectedUsers.delete(userId);
        break;
      }
    }
  }

  /**
   * Returns the targets socket handle to allow instant packet routing paths
   */
  public static getSocketIdByUserId(userId: string): string | undefined {
    return this.connectedUsers.get(userId);
  }
}