import amqp, { Connection, Channel } from 'amqplib';

export class QueueService {
  private static connection: any = null;
  private static channel: Channel | null = null;
  private static readonly QUEUE_NAME = 'chat_processing_queue';

  /**
   * Connects to the RabbitMQ container broker
   */
  public static async init(): Promise<void> {
    const rmqUrl = process.env.RABBITMQ_URL || 'amqp://rabbitmq:5672';
    let attempts = 5;

    while (attempts > 0) {
      try {
        const rawConnection = await amqp.connect(rmqUrl);
        QueueService.connection = rawConnection as unknown as Connection;
        QueueService.channel = await QueueService.connection.createChannel();
        
        // Assert a durable queue (survives broker crashes/restarts)
        await QueueService.channel!.assertQueue(QueueService.QUEUE_NAME, { durable: true });
        
        console.log('🐇 RabbitMQ channel connection established securely.');
        return;
      } catch (err) {
        console.warn(`⚠️ RabbitMQ connection pending... Retrying in 3s (${attempts} attempts left)`);
        attempts--;
        await new Promise((res) => setTimeout(res, 3000));
      }
    }
    throw new Error('❌ Failed to establish link to RabbitMQ Broker.');
  }

  /**
   * Pushes a payload cleanly into the processing queue buffer
   */
  public static publishMessage(payload: any): void {
    if (!QueueService.channel) throw new Error('❌ Queue channel uninitialized.');
    
    const buffer = Buffer.from(JSON.stringify(payload));
    QueueService.channel.sendToQueue(QueueService.QUEUE_NAME, buffer, { persistent: true });
  }

  /**
   * Consumer worker handler attachment point
   */
  public static async consumeMessages(workerCallback: (msgPayload: any) => Promise<void>): Promise<void> {
    // 1. Capture a local immutable reference to clear the null check error
    const activeChannel = QueueService.channel;
    if (!activeChannel) throw new Error('❌ Queue channel uninitialized.');

    // 2. Prefetch distributes tasks evenly among processing workers
    await activeChannel.prefetch(1);

    // 3. Bind the message channel safely using our local variable snapshot
    await activeChannel.consume(QueueService.QUEUE_NAME, async (msg) => {
      if (!msg) return;
      
      try {
        const payload = JSON.parse(msg.content.toString());
        await workerCallback(payload);
        activeChannel.ack(msg); // Safe execution guaranteed
      } catch (err) {
        console.error('🚨 [WORKER PROCESSOR ERROR]: Failing task.', err);
        activeChannel.nack(msg, false, true); // Safe error recovery fallback
      }
    });
  }
}