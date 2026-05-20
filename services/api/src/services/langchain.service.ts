import { Ollama, OllamaEmbeddings } from '@langchain/ollama';
import { Chroma } from '@langchain/community/vectorstores/chroma';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';
import { Document } from '@langchain/core/documents';
import { ENV } from '../config/env';
import { MessageRepository } from '../repositories/message.repository';

export class LangChainService {
  private embeddings: OllamaEmbeddings;
  private llm: Ollama;
  private messageRepository: MessageRepository;
  // Connection Pooling Cache Reference
  private cachedVectorStore: Chroma | null = null;

  constructor() {
    this.embeddings = new OllamaEmbeddings({
      baseUrl: ENV.OLLAMA_BASE_URL,
      model: ENV.EMBEDDING_MODEL,
    });

    this.llm = new Ollama({
      baseUrl: ENV.OLLAMA_BASE_URL,
      model: ENV.LLM_MODEL,
      temperature: 0.1, // Lower temperature yields faster token generation
    });

    this.messageRepository = new MessageRepository();
  }

  /**
   * Reuses the existing vector store collection layout memory thread safely
   */
  private async getVectorStore(): Promise<Chroma> {
    if (!this.cachedVectorStore) {
      this.cachedVectorStore = await Chroma.fromExistingCollection(this.embeddings, {
        collectionName: 'chat_history_vectors',
        url: ENV.CHROMA_URL,
      });
      console.log('🎯 [AI SERVICE]: Connection pool established and cached for ChromaDB.');
    }
    return this.cachedVectorStore;
  }

  public async syncMessagesToVectorStore(): Promise<number> {
    const unindexed = await this.messageRepository.getUnindexedMessages(50);
    if (unindexed.length === 0) return 0;

    const vectorStore = await this.getVectorStore();
    
    const documents = unindexed.map((msg) => {
      return new Document({
        pageContent: msg.content,
        metadata: {
          messageId: msg._id.toString(),
          chatId: msg.chatId,
          senderId: msg.sender.toString(),
          createdAt: msg.createdAt?.toISOString(),
        },
      });
    });

    await vectorStore.addDocuments(documents);
    const processedIds = unindexed.map((msg) => msg._id.toString());
    await this.messageRepository.markAsIndexed(processedIds);

    return processedIds.length;
  }

  public async searchChatHistory(chatId: string, query: string): Promise<string> {
    const vectorStore = await this.getVectorStore();

    // 1. Query cached collection directly
    const relevantDocs = await vectorStore.similaritySearch(query, 5, { chatId });

    if (relevantDocs.length === 0) {
      return "No historical chat logs found referencing that topic context.";
    }

    const contextBlock = relevantDocs
      .map((doc, idx) => `[Record #${idx + 1}]: "${doc.pageContent}"`)
      .join('\n');

    const searchPrompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        `Summarize the user's past conversation briefly using ONLY these chat logs:
        {chat_context}`
      ],
      ['human', '{user_query}']
    ]);

    // LCEL Pipeline
    const chain = RunnableSequence.from([
      {
        chat_context: () => contextBlock,
        user_query: () => query,
      },
      searchPrompt,
      this.llm,
      new StringOutputParser(),
    ]);

    return await chain.invoke({});
  }

  public async streamChatHistorySearch(chatId: string, query: string) {
    const vectorStore = await this.getVectorStore();

    // 1. Query cached collection directly
    const relevantDocs = await vectorStore.similaritySearch(query, 5, { chatId });

    if (relevantDocs.length === 0) {
      // Return an async generator yielding a string if no logs exist
      return (async function* () {
        yield "No historical chat logs found referencing that topic context.";
      })();
    }

    const contextBlock = relevantDocs
      .map((doc, idx) => `[Record #${idx + 1}]: "${doc.pageContent}"`)
      .join('\n');

    const searchPrompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        `Summarize the user's past conversation briefly using ONLY these chat logs:
        {chat_context}`
      ],
      ['human', '{user_query}']
    ]);

    // LCEL Pipeline
    const chain = RunnableSequence.from([
      {
        chat_context: () => contextBlock,
        user_query: () => query,
      },
      searchPrompt,
      this.llm,
      new StringOutputParser(),
    ]);

    // Native LangChain Streaming Runtime call instead of .invoke()
    return await chain.stream({});
  }
}