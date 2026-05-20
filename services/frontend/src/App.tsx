import React, { useState, useEffect, useRef, FormEvent } from "react";
import { io, Socket } from "socket.io-client";

const SERVER_URL = "http://localhost:5000";

interface UserProfile {
  id: string;
  name: string;
  avatar: string;
}

interface ChatMessage {
  _id?: string;
  chatId: string;
  sender: string;
  receiver: string;
  content: string;
  createdAt?: string;
}

const USERS: Record<string, UserProfile> = {
  RAGHAV: { id: "664b9a1e0f1b2c3d4e5f6a7b", name: "Raghav", avatar: "R" },
  JON: { id: "664b9a250f1b2c3d4e5f6a7c", name: "Jon", avatar: "J" }
};

const CHAT_ID = [USERS.RAGHAV.id, USERS.JON.id].sort().join("_");

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile>(USERS.RAGHAV);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState<string>("");
  
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [aiStreamingOutput, setAiStreamingOutput] = useState<string>("");
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);

  const socketRef = useRef<Socket | null>(null);
  const messageEndRef = useRef<HTMLDivElement | null>(null);

  const targetReceiverId = currentUser.id === USERS.RAGHAV.id ? USERS.JON.id : USERS.RAGHAV.id;

  useEffect(() => {
    // 1. Fetch historical message archives out of MongoDB
    fetch(`${SERVER_URL}/api/chats/${CHAT_ID}?limit=20`)
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "success" && data.messages) {
          setMessages(data.messages);
        }
      })
      .catch((err) => console.error("❌ History recovery failure:", err));

    // 2. Establish Socket.io Link channel
    socketRef.current = io(SERVER_URL);

    socketRef.current.on("connect", () => {
      socketRef.current?.emit("session_register", { userId: currentUser.id });
      socketRef.current?.emit("join_room", { userId: currentUser.id, targetId: targetReceiverId });
    });

    socketRef.current.on("receive_message", (incomingMsg: ChatMessage) => {
      if (incomingMsg.chatId === CHAT_ID) {
        setMessages((prev) => [...prev, incomingMsg]);
      }
    });

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, [currentUser]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, aiStreamingOutput]);

  const handleSendMessage = (e: FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    socketRef.current?.emit("send_message", {
      sender: currentUser.id,
      receiver: targetReceiverId,
      content: inputValue.trim()
    });

    setInputValue("");
  };

  const handleTriggerAiSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setAiStreamingOutput("");
    setIsAiLoading(true);

    try {
      const response = await fetch(`${SERVER_URL}/api/diagnostics/search/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatId: CHAT_ID,
          question: searchQuery.trim()
        })
      });

      if (!response.body) throw new Error("ReadableStream interface missing.");
      
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let finished = false;

      while (!finished) {
        const { value, done } = await reader.read();
        finished = done;
        if (value) {
          const textChunk = decoder.decode(value, { stream: !done });
          const lines = textChunk.split("\n");
          
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const cleanJSONString = line.replace("data: ", "").trim();
              
              if (cleanJSONString === "[DONE]") {
                finished = true;
                break;
              }

              try {
                const parsedToken = JSON.parse(cleanJSONString);
                if (parsedToken.token) {
                  setAiStreamingOutput((prev) => prev + parsedToken.token);
                }
              } catch (err) {
                // Skip partial buffer split lines gracefully
              }
            }
          }
        }
      }
    } catch (err) {
      console.error("❌ Streaming query failure:", err);
      setAiStreamingOutput("Critical connectivity error querying memory neurons.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const toggleIdentityProfile = () => {
    setCurrentUser(currentUser.id === USERS.RAGHAV.id ? USERS.JON : USERS.RAGHAV);
  };

  return (
    <div className="flex h-screen w-screen bg-[#0f172a] text-[#f8fafc] overflow-hidden antialiased">
      
      {/* LEFT COMPONENT LAYER: CHAT AREA CONTAINER */}
      <div className="flex flex-col flex-1 h-full border-r border-slate-800 bg-[#0b0f19]">
        
        {/* Navigation session tracking layout top header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0f172a]/80 backdrop-blur-md border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 text-white font-bold tracking-wider shadow-lg shadow-indigo-500/20">
              {currentUser.avatar}
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-[#0b0f19] rounded-full animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-wide text-slate-200">Active Profile Terminal</h2>
              <p className="text-xs text-indigo-400 font-medium">Logged as: <span className="text-white font-semibold">{currentUser.name}</span></p>
            </div>
          </div>
          <button 
            onClick={toggleIdentityProfile}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-300 border border-slate-700/60 transition-all duration-200"
          >
            🔄 Switch Identity Session
          </button>
        </div>

        {/* Dynamic chat thread message boxes logs scroll view section */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 space-y-2 animate-fade-in">
              <span className="text-3xl">🗃️</span>
              <p className="text-xs tracking-wide">No conversational packets captured inside MongoDB storage volumes yet.</p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const isMe = msg.sender === currentUser.id;
              const senderName = msg.sender === USERS.RAGHAV.id ? "Raghav" : "Jon";
              
              return (
                <div key={msg._id || index} className={`flex ${isMe ? "justify-end" : "justify-start"} items-end space-x-2 animate-slide-up`}>
                  {!isMe && (
                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300">
                      {senderName[0]}
                    </div>
                  )}
                  <div className="flex flex-col max-w-[75%]">
                    <span className={`text-[10px] mb-1 font-medium tracking-wide px-1 text-slate-500 ${isMe ? "text-right" : "text-left"}`}>
                      {senderName}
                    </span>
                    <div className={`px-4 py-2.5 text-sm leading-relaxed rounded-2xl shadow-md ${
                      isMe 
                        ? "bg-gradient-to-br from-indigo-600 to-indigo-700 text-white rounded-br-none" 
                        : "bg-slate-800/90 border border-slate-700/50 text-slate-100 rounded-bl-none"
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messageEndRef} />
        </div>

        {/* Input Text Form Submission Panel */}
        <form onSubmit={handleSendMessage} className="p-4 bg-[#0f172a]/60 border-t border-slate-800 flex items-center space-x-3">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={`Type streaming packet content as ${currentUser.name}...`}
            className="flex-1 px-4 py-3 text-sm bg-slate-900/90 border border-slate-700/60 rounded-xl focus:outline-none focus:border-indigo-500 text-slate-100 transition-all placeholder:text-slate-500 shadow-inner"
          />
          <button 
            type="submit"
            className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-semibold text-xs tracking-wider transition-all duration-200 flex items-center space-x-2 shadow-lg shadow-indigo-600/20"
          >
            <span>Transmit</span>
            <span>🚀</span>
          </button>
        </form>
      </div>

      {/* =========================================================
          RIGHT PANEL: REAL-TIME VECTOR GENERATIVE COPILOT
         ========================================================= */}
      <div className="w-[420px] h-full bg-[#0f172a]/40 backdrop-blur-xl flex flex-col border-l border-slate-800">
        
        <div className="p-5 border-b border-slate-800 bg-[#0f172a]/80 flex items-center space-x-2.5">
          <div className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">🧠</div>
          <div>
            <h2 className="text-sm font-bold tracking-wide text-slate-100">ChromaDB Neural Memory Copilot</h2>
            <p className="text-[11px] text-slate-400">Isolated vector embedding extraction system</p>
          </div>
        </div>

        <div className="p-5 border-b border-slate-800/60 bg-slate-900/20">
          <form onSubmit={handleTriggerAiSearch} className="space-y-3">
            <label className="text-[11px] uppercase tracking-widest font-bold text-indigo-400 block">Query Neural Context</label>
            <div className="flex flex-col space-y-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ask e.g. How much appraisal hike is Jon expecting?"
                className="w-full px-3.5 py-2.5 text-xs bg-slate-950/80 border border-slate-800 rounded-lg focus:outline-none focus:border-purple-500 text-slate-200 placeholder:text-slate-600 transition-all"
              />
              <button
                type="submit"
                disabled={isAiLoading || !searchQuery.trim()}
                className="w-full py-2.5 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed font-semibold text-xs tracking-wider transition-all duration-200 text-white shadow-md shadow-indigo-900/10"
              >
                {isAiLoading ? "🧠 Calculating Neurons..." : "🔍 Query Vector Database"}
              </button>
            </div>
          </form>
        </div>

        <div className="flex-1 p-5 flex flex-col overflow-hidden">
          <span className="text-[11px] uppercase tracking-widest font-bold text-purple-400 block mb-2">Live Token Generation Streams</span>
          <div className="flex-1 p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 font-mono text-xs leading-relaxed text-slate-300 overflow-y-auto shadow-inner relative select-text">
            {isAiLoading && !aiStreamingOutput && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs">
                <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            {aiStreamingOutput ? (
              <p className="whitespace-pre-wrap m-0 animate-fade-in">{aiStreamingOutput}</p>
            ) : (
              <div className="text-slate-600 italic flex items-center justify-center h-full text-center px-4 select-none">
                Enter an analytics inquiry above to stream semantic matrix insights word-by-word from Llama3 CPU core layers.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}