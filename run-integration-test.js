const { io } = require("socket.io-client");

const SERVER_URL = "http://localhost:5000";

// --- FIXED: Valid 24-Character Hexadecimal ObjectIds to satisfy BSON validators ---
const RAGHAV_ID = "664b9a1e0f1b2c3d4e5f6a7b"; 
const JON_ID    = "664b9a250f1b2c3d4e5f6a7c"; 
const ROOM_CHAT_ID = [RAGHAV_ID, JON_ID].sort().join("_");

console.log("🚀 Initializing Monolithic Cluster Integration Flow Harness...");

// Establish Parallel Streaming Pipe Connections for Both Devices
const raghavSocket = io(SERVER_URL);
const jonSocket = io(SERVER_URL);

let liveMessagesDeliveredCount = 0;

// ==========================================
// 👤 CLIENT DEVICE 1: RAGHAV FLOW PROFILE
// ==========================================
raghavSocket.on("connect", () => {
  console.log(`👤 [RAGHAV]: Connected online. Socket Transport Link ID: ${raghavSocket.id}`);
  raghavSocket.emit("session_register", { userId: RAGHAV_ID });
  raghavSocket.emit("join_room", { userId: RAGHAV_ID, targetId: JON_ID });
});

raghavSocket.on("receive_message", (data) => {
  console.log(`📥 [RAGHAV DEVICE SCREEN - LIVE FEED]: Message Intercepted! -> "${data.content}"`);
  liveMessagesDeliveredCount++;
});

// ==========================================
// 👤 CLIENT DEVICE 2: JON FLOW PROFILE
// ==========================================
jonSocket.on("connect", () => {
  console.log(`👤 [JON]: Connected online. Socket Transport Link ID: ${jonSocket.id}`);
  jonSocket.emit("session_register", { userId: JON_ID });
  jonSocket.emit("join_room", { userId: JON_ID, targetId: RAGHAV_ID });
});

jonSocket.on("receive_message", (data) => {
  console.log(`📥 [JON DEVICE SCREEN - LIVE FEED]: Message Intercepted! -> "${data.content}"`);
  liveMessagesDeliveredCount++;
});

// ==========================================
// ⚡ THE CONVERSATIONAL TIMELINE SEQUENCE
// ==========================================

setTimeout(() => {
  console.log("\n¼ [ACTION]: Raghav types and sends message #1...");
  raghavSocket.emit("send_message", {
    sender: RAGHAV_ID,
    receiver: JON_ID,
    content: "Hey Jon! For our upcoming vacation trip, I am going to bring my 4K drone camera."
  });
}, 1000);

setTimeout(() => {
  console.log("\n¼ [ACTION]: Jon replies back directly in real-time...");
  jonSocket.emit("send_message", {
    sender: JON_ID,
    receiver: RAGHAV_ID,
    content: "Awesome Raghav! I will make sure to pack my high-speed memory cards then."
  });
}, 2500);

setTimeout(() => {
  console.log("\n¼ [ACTION]: Raghav types and sends message #3...");
  raghavSocket.emit("send_message", {
    sender: RAGHAV_ID,
    receiver: JON_ID,
    content: "Perfect. Let's capture some great aerial videos over the Hawaii coastlines."
  });
}, 4000);

// ==========================================
// ¼ ANALYSIS AND CLEANUP FALLBACK
// ==========================================
setTimeout(() => {
  console.log("\n--- CONVERSATIONAL SESSION SUMMARY ---");
  console.log(`› Live real-time socket packet updates processed by devices: ${liveMessagesDeliveredCount}`);
  console.log("¼ Closing link pools. Tearing down integration test connection frames.");
  
  raghavSocket.disconnect();
  jonSocket.disconnect();
}, 6000);