import mongoose from 'mongoose';
import { ENV } from './env';

export class DatabaseConnection {
  /**
   * Configures structural settings and initializes connection streams to MongoDB
   */
  public static async connect(): Promise<void> {
    mongoose.connection.on('connected', () => {
      console.log('🍃 Mongoose transaction stream connected safely to MongoDB clusters.');
    });

    mongoose.connection.on('error', (err) => {
      console.error(`❌ Mongoose transactional link dropped with error context: ${err}`);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️ MongoDB cluster lost transport link. Re-attempting connection fallback...');
    });

    try {
      await mongoose.connect(ENV.MONGO_URI, {
        autoIndex: true, // Auto-build compound search schemas during dev cycles
      });
    } catch (error) {
      console.error('❌ Failed to establish target linkage during bootstrap connection pool:', error);
      process.exit(1);
    }
  }

  /**
   * Cleanly closes database threads when the application shuts down
   */
  public static async disconnect(): Promise<void> {
    await mongoose.connection.close();
    console.log('🍃 Mongoose thread pools released via graceful application termination.');
  }
}