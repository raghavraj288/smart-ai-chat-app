// import { QueueService } from './queue.service';
// import { MessageModel } from '../models/message.model';
// import { LangChainService } from './langchain.service';
// import { Document } from '@langchain/core/documents';
// import { Chroma } from '@langchain/community/vectorstores/chroma';
// import { OllamaEmbeddings } from '@langchain/ollama';
// import { ENV } from '../config/env';
// import mongoose from 'mongoose';

// const embeddings = new OllamaEmbeddings({ 
//   baseUrl: ENV.OLLAMA_BASE_URL, 
//   model: ENV.EMBEDDING_MODEL 
// });

// export class MessageConsumerWorker {
//   public static async start(): Promise<void> {
//     console.log('👷 Background processing workers initialized and idling for queue payloads.');

//     await QueueService.consumeMessages(async (taskPayload) => {
//       const { messageId, chatId, sender, receiver, content, timestamp } = taskPayload;

//       console.log(`📦 [WORKER PROCESSING]: Received task for payload entry [${messageId}]`);

//       try {
//         // 1. Transactional Write Phase: Save to MongoDB
//         await MessageModel.create({
//           _id: new mongoose.Types.ObjectId(messageId),
//           chatId,
//           sender: new mongoose.Types.ObjectId(sender),
//           receiver: new mongoose.Types.ObjectId(receiver),
//           content,
//           vectorIndexed: true,
//           createdAt: new Date(timestamp)
//         });

//         // 2. Vectorization Write Phase: Embed text document chunk into ChromaDB
//         const chromaVectorStore = await Chroma.fromExistingCollection(embeddings, {
//           collectionName: 'chat_history_vectors',
//           url: ENV.CHROMA_URL,
//         });

//         const vectorDoc = new Document({
//           pageContent: content,
//           metadata: {
//             messageId,
//             chatId,
//             senderId: sender,
//             createdAt: timestamp,
//           }
//         });

//         await chromaVectorStore.addDocuments([vectorDoc]);
//         console.log(`✅ [WORKER COMPLETED]: Successfully indexed transaction [${messageId}] to MongoDB and ChromaDB.`);

//       } catch (innerError: any) {
//         // Log the full stack trace so we can see EXACTLY what is failing inside the container
//         console.error(`🚨 [CRITICAL WORKER TRANSACTION EXCEPTION Failure for ID ${messageId}]:`);
//         console.error(innerError.stack || innerError);
        
//         // We throw the error up so our queue service rejects it safely WITHOUT infinite requeue loops
//         throw innerError;
//       }
//     });
//   }
// }














import { QueueService } from './queue.service';
import { MessageModel } from '../models/message.model';
import { LangChainService } from './langchain.service';
import { Document } from '@langchain/core/documents';
import { Chroma } from '@langchain/community/vectorstores/chroma';
import { OllamaEmbeddings } from '@langchain/ollama';
import { ENV } from '../config/env';
import mongoose from 'mongoose';

const embeddings = new OllamaEmbeddings({ 
  baseUrl: ENV.OLLAMA_BASE_URL, 
  model: ENV.EMBEDDING_MODEL 
});

export class MessageConsumerWorker {
  public static async start(): Promise<void> {
    console.log('👷 Background processing workers initialized and idling for queue payloads.');

    await QueueService.consumeMessages(async (taskPayload) => {
      const { messageId, chatId, sender, receiver, content, timestamp } = taskPayload;

      console.log(`📦 [WORKER PROCESSING]: Received task for payload entry [${messageId}]`);

      try {
        // 1. Transactional Write Phase: Save to MongoDB
        await MessageModel.create({
          _id: new mongoose.Types.ObjectId(messageId),
          chatId,
          sender: new mongoose.Types.ObjectId(sender),
          receiver: new mongoose.Types.ObjectId(receiver),
          content,
          vectorIndexed: true,
          createdAt: new Date(timestamp)
        });

        // 2. Map strict hex IDs to friendly names for local AI consumption wrapper
        // Raghav's explicit profile hex identifier: "664b9a1e0f1b2c3d4e5f6a7b"
        const senderLabel = (sender === "664b9a1e0f1b2c3d4e5f6a7b") ? "Raghav" : "Jon";
        
        // Prepend the sender label directly into the core text page content string
        const enrichedTextContent = `${senderLabel}: ${content}`;

        // 3. Vectorization Write Phase: Embed marked text into ChromaDB
        const chromaVectorStore = await Chroma.fromExistingCollection(embeddings, {
          collectionName: 'chat_history_vectors',
          url: ENV.CHROMA_URL,
        });

        const vectorDoc = new Document({
          pageContent: enrichedTextContent, // Saved as "Jon: expecting to get..." or "Raghav: maybe around..."
          metadata: {
            messageId,
            chatId,
            senderId: sender,
            createdAt: timestamp,
          }
        });

        await chromaVectorStore.addDocuments([vectorDoc]);
        console.log(`✅ [WORKER COMPLETED]: Successfully indexed enriched entry [${messageId}] to MongoDB and ChromaDB.`);

      } catch (innerError: any) {
        console.error(`🚨 [CRITICAL WORKER TRANSACTION EXCEPTION]: ${innerError.stack || innerError}`);
        throw innerError;
      }
    });
  }
}