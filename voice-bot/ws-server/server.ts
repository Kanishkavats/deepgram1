// /* eslint-disable @typescript-eslint/no-explicit-any */
// import dotenv from "dotenv";
// dotenv.config({ path: ".env.local" });

// import { Server } from "socket.io";
// import { createSTT, ttsSentence } from "../lib/deepgram";
// import { askLLM, evaluateInterview } from "../lib/openai";

// const io = new Server(4000, { cors: { origin: "*" } });

// io.on("connection", (socket) => {
//   console.log("Client connected:", socket.id);

//   let userContext: any = null;
//   let chatHistory: { role: string; content: string }[] = [];

//   // STT Service
//   const stt = createSTT(async (text: string) => {
//     chatHistory.push({ role: "user", content: text });
//     socket.emit("transcript", { role: "user", content: text });

//     const systemPrompt = userContext ? `
// You are an AI interviewer for ${userContext.company}.
// Role: ${userContext.role}
// Context: ${JSON.stringify(userContext)}
// Rules:
// - Ask ONE question at a time.
// - Be concise (max 2 sentences).
// - Evaluate complexity based on: ${userContext.difficulty}
// - Maintain a ${userContext.tone || "professional"} tone.
// ` : "You are a professional interviewer.";

//     let buffer = "";

//     // Promise queue to ensure TTS is sent sequentially but doesn't block LLM stream
//     let ttsQueue = Promise.resolve();
//     const addToTTSQueue = (textToSpeak: string) => {
//       ttsQueue = ttsQueue.then(() => ttsSentence(textToSpeak, socket));
//     };

//     const stream = await askLLM([
//       { role: "system", content: systemPrompt },
//       ...chatHistory,
//     ]);

//     for await (const chunk of stream) {
//       buffer += chunk;
//       socket.emit("transcript-chunk", { role: "assistant", content: chunk });

//       if (/[.!?]\s$/.test(buffer)) {
//         const sentence = buffer;
//         addToTTSQueue(sentence);
//         buffer = "";
//       }
//     }

//     if (buffer.trim()) {
//       addToTTSQueue(buffer);
//     }

//     chatHistory.push({ role: "assistant", content: buffer });
//     // We send transcript-done, but the audio might still be streaming from the queue.
//     // This is fine, client handles valid audio chunks.
//     socket.emit("transcript-done", { role: "assistant", content: buffer });
//     // socket.emit("audio-chunk", Buffer.from(mp3Chunk));

//   });

//   socket.on("join", async (data) => {
//     userContext = data;
//     console.log("Interview joined:", data);

//     // Initial Greeting
//     const greetingPrompt = `
//       The candidate '${data.name || "Candidate"}' has joined for the '${data.role}' role at '${data.company}'.
//       Tech Stack: ${data.technologies || "General"}.

//       Your task:
//       1. Greet them by name.
//       2. Mention you are starting the interview for the ${data.role} position.
//       3. Ask the first question specifically about ${data.technologies || "their experience"}.

//       Keep it conversational and professional.
//     `;

//     // Add to history so it's part of the context
//     chatHistory.push({ role: "system", content: greetingPrompt });

//     let buffer = "";

//     // Promise queue for greeting
//     let ttsQueue = Promise.resolve();
//     const addToTTSQueue = (textToSpeak: string) => {
//       ttsQueue = ttsQueue.then(() => ttsSentence(textToSpeak, socket));
//     };

//     const stream = await askLLM([
//       { role: "system", content: "You are a professional AI interviewer." },
//       { role: "user", content: greetingPrompt }
//     ]);

//     let fullReply = "";

//     for await (const chunk of stream) {
//       buffer += chunk;
//       fullReply += chunk;
//       socket.emit("transcript-chunk", { role: "assistant", content: chunk });

//       if (/[.!?]\s$/.test(buffer)) {
//         const sentence = buffer;
//         addToTTSQueue(sentence);
//         buffer = "";
//       }
//     }

//     if (buffer.trim()) {
//       addToTTSQueue(buffer);
//     }

//     // Save the AI's greeting to history
//     chatHistory.push({ role: "assistant", content: fullReply });
//     socket.emit("transcript-done", { role: "assistant", content: fullReply });
//   });

//   // 'blob' here is actually the raw Int16Array buffer sent from the client's AudioContext script processor
//   socket.on("audio-input", (blob) => {
//     stt.send(blob);
//   });


//   // socket.on("audio-input", (data: ArrayBuffer) => {
//   //if (!data) return;

//   // Convert ArrayBuffer → Node Buffer
//   //const audioBuffer = Buffer.from(data);

//   // Send raw PCM to Deepgram
//   // stt.send(audioBuffer);
//   //});


//   socket.on("end-session", async () => {
//     console.log("Generating report for:", socket.id);
//     const report = await evaluateInterview(userContext, chatHistory);

//     // Add ID to report
//     const sessionId = (socket.handshake.query.sessionId as string) || socket.id;
//     report.id = sessionId;
//     report.company = userContext?.company;
//     report.role = userContext?.role;
//     report.mode = userContext?.mode;
//     report.tone = userContext?.tone;
//     report.difficulty = userContext?.difficulty;

//     // Store in global memory (or database in prod)
//     (global as any).sessionStore = (global as any).sessionStore || {};
//     (global as any).sessionStore[sessionId] = report;

//     socket.emit("session-ended", report);
//   });

//   socket.on("disconnect", () => {
//     console.log("Disconnected:", socket.id);
//     stt.close();
//   });
// });

// // Setup HTTP server integration for serving reports if needed
// // (But since io is standalone here, we might need a separate express app or attach to existing http??)
// // The previous code had a manual HTTP handler. Let's keep it for report fetching.
// const httpServer = io.httpServer; // Access underlying http server
// const originalHandler = httpServer.listeners('request')[0];
// httpServer.removeAllListeners('request');

// httpServer.on('request', (req, res) => {
//   // CORS
//   res.setHeader('Access-Control-Allow-Origin', '*');
//   res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
//   res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

//   if (req.method === 'OPTIONS') {
//     res.writeHead(204);
//     res.end();
//     return;
//   }

//   if (req.url?.startsWith('/api/interview/session/') && req.method === 'GET') {
//     const id = req.url.split('/').pop();
//     const store = (global as any).sessionStore || {};
//     const data = store[id || ""];

//     if (data) {
//       res.writeHead(200, { 'Content-Type': 'application/json' });
//       res.end(JSON.stringify(data));
//     } else {
//       res.writeHead(404, { 'Content-Type': 'application/json' });
//       res.end(JSON.stringify({ error: "Report not found" }));
//     }
//   } else {
//     if (originalHandler) {
//       (originalHandler as any).call(httpServer, req, res);
//     }
//   }
// });

// console.log(" Socket server running on :4000");








/* eslint-disable @typescript-eslint/no-explicit-any */
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { Server } from "socket.io";
import { createSTT, ttsSentence } from "../lib/deepgram";
import { askLLM, evaluateInterview } from "../lib/openai";

const io = new Server(4000, { cors: { origin: "*" } });

io.on("connection", (socket) => {
  console.log("✅ Client connected:", socket.id);

  let userContext: any = null;
  let chatHistory: { role: string; content: string }[] = [];

  const stt = createSTT(async (text: string) => {
    chatHistory.push({ role: "user", content: text });
    socket.emit("transcript", { role: "user", content: text });

    const systemPrompt = userContext
      ? `
You are an AI interviewer for ${userContext.company}.
Role: ${userContext.role}
Rules:
- Ask ONE question at a time
- Max 2 sentences
- Difficulty: ${userContext.difficulty}
`
      : "You are a professional interviewer.";

    let buffer = "";
    let ttsQueue = Promise.resolve();

    const addToQueue = (s: string) => {
      ttsQueue = ttsQueue.then(() => ttsSentence(s, socket));
    };

    const stream = await askLLM([
      { role: "system", content: systemPrompt },
      ...chatHistory,
    ]);

    for await (const chunk of stream) {
      buffer += chunk;
      socket.emit("transcript-chunk", { role: "assistant", content: chunk });

      if (/[.!?]\s$/.test(buffer)) {
        addToQueue(buffer);
        buffer = "";
      }
    }

    if (buffer.trim()) addToQueue(buffer);

    chatHistory.push({ role: "assistant", content: buffer });
    socket.emit("transcript-done", { role: "assistant", content: buffer });
  });

  socket.on("join", async (data) => {
    userContext = data;

    const greeting = `
Greet ${data.name}.
Say interview for ${data.role}.
Ask first question about ${data.technologies}.
`;

    const stream = await askLLM([
      { role: "system", content: "You are a professional interviewer." },
      { role: "user", content: greeting },
    ]);

    let full = "";
    let buffer = "";
    let ttsQueue = Promise.resolve();

    const addToQueue = (s: string) => {
      ttsQueue = ttsQueue.then(() => ttsSentence(s, socket));
    };

    for await (const chunk of stream) {
      buffer += chunk;
      full += chunk;
      socket.emit("transcript-chunk", { role: "assistant", content: chunk });

      if (/[.!?]\s$/.test(buffer)) {
        addToQueue(buffer);
        buffer = "";
      }
    }

    if (buffer.trim()) addToQueue(buffer);

    chatHistory.push({ role: "assistant", content: full });
    socket.emit("transcript-done", { role: "assistant", content: full });
  });

  socket.on("audio-input", (pcm) => {
    stt.send(pcm);
    // });

    // const buffer = Buffer.from(pcm); // ⭐ MAIN FIX
    // stt.send(buffer);
  })

  socket.on("end-session", async () => {
    const report = await evaluateInterview(userContext, chatHistory);
    // socket.emit("session-ended", report);
    // Add ID to report
    const sessionId = (socket.handshake.query.sessionId as string) || socket.id;
    report.id = sessionId;
    report.company = userContext?.company;
    report.role = userContext?.role;
    report.mode = userContext?.mode;
    report.tone = userContext?.tone;
    report.difficulty = userContext?.difficulty;

    // Store in global memory (or database in prod)
    (global as any).sessionStore = (global as any).sessionStore || {};
    (global as any).sessionStore[sessionId] = report;

    socket.emit("session-ended", report);

  });

  socket.on("disconnect", () => {
    stt.close();
    console.log("🔴 Disconnected:", socket.id);
  });
});





// Setup HTTP server integration for serving reports if needed
// (But since io is standalone here, we might need a separate express app or attach to existing http??)
// The previous code had a manual HTTP handler. Let's keep it for report fetching.
const httpServer = io.httpServer; // Access underlying http server
const originalHandler = httpServer.listeners('request')[0];
httpServer.removeAllListeners('request');

httpServer.on('request', (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url?.startsWith('/api/interview/session/') && req.method === 'GET') {
    const id = req.url.split('/').pop();
    const store = (global as any).sessionStore || {};
    const data = store[id || ""];

    if (data) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: "Report not found" }));
    }
  } else {
    if (originalHandler) {
      (originalHandler as any).call(httpServer, req, res);
    }
  }
});


console.log("🚀 Socket server running on :4000");
