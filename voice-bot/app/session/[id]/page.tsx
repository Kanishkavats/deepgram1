/* eslint-disable react-hooks/set-state-in-effect */
// /* eslint-disable react-hooks/purity */
// /* eslint-disable @typescript-eslint/no-explicit-any */
// /* eslint-disable react-hooks/immutability */
// "use client";

// import { useEffect, useState, useRef } from "react";
// import { useSearchParams, useRouter, useParams } from "next/navigation";
// import io, { Socket } from "socket.io-client";
// import { Mic, MicOff, PhoneOff, User, Bot, Volume2 } from "lucide-react";

// export default function SessionPage() {
//     const params = useParams();
//     const searchParams = useSearchParams();
//     const router = useRouter();
//     const [socket, setSocket] = useState<Socket | null>(null);
//     const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
//     const [isRecording, setIsRecording] = useState(false);
//     const [currentTranscript, setCurrentTranscript] = useState("");
//     const mediaRecorderRef = useRef<MediaRecorder | null>(null);
//     const audioContextRef = useRef<AudioContext | null>(null);
//     const sourceBufferQueue = useRef<Uint8Array[]>([]);
//     const isPlayingRef = useRef(false);
//     const lastPlayedTimeRef = useRef(0);

//     useEffect(() => {
//         // Get session config
//         const dataStr = searchParams.get("data");
//         let sessionConfig = {};
//         if (dataStr) {
//             try {
//                 sessionConfig = JSON.parse(decodeURIComponent(dataStr));
//             } catch (e) {
//                 console.error("Error parsing session data", e);
//             }
//         }

//         // Initialize Socket connection
//         const newSocket = io("http://localhost:4000", {
//             query: { sessionId: params.id }
//         });
//         setSocket(newSocket);

//         newSocket.on("connect", () => {
//             console.log("Connected to server");
//             newSocket.emit("join", sessionConfig);
//         });

//         newSocket.on("transcript", (data) => {
//             // User finished speaking, add to messages
//             setMessages((prev) => [...prev, data]);
//         });

//         newSocket.on("transcript-chunk", (data) => {
//             // Stream text chunk from bot
//             setCurrentTranscript((prev) => prev + data.content);
//         });

//         newSocket.on("transcript-done", (data) => {
//             // Bot finished speaking
//             setMessages((prev) => [...prev, data]);
//             setCurrentTranscript("");
//         });

//         newSocket.on("audio-chunk", async (chunk: ArrayBuffer) => {
//             playAudioChunk(chunk);
//         });

//         newSocket.on("session-ended", (report) => {
//             console.log("Session ended, report:", report);
//             router.push("/interview/report/" + params.id);
//         });

//         return () => {
//             newSocket.disconnect();
//             if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
//                 mediaRecorderRef.current.stop();
//             }
//             if (audioContextRef.current) {
//                 audioContextRef.current.close();
//             }
//         };
//     }, [searchParams, params.id]);

//     const playAudioChunk = async (chunk: ArrayBuffer) => {
//         if (!audioContextRef.current) {
//             audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
//         }
//         const ctx = audioContextRef.current;

//         try {
//             const audioBuffer = await ctx.decodeAudioData(chunk);
//             const source = ctx.createBufferSource();
//             source.buffer = audioBuffer;
//             source.connect(ctx.destination);

//             // Simple queueing mechanism
//             // If we want perfect sync with text, we should time it. 
//             // For now, let's just play sequentially.

//             const currentTime = ctx.currentTime;
//             const startTime = Math.max(currentTime, lastPlayedTimeRef.current);

//             source.start(startTime);
//             lastPlayedTimeRef.current = startTime + audioBuffer.duration;

//         } catch (e) {
//             console.error("Error decoding audio", e);
//         }
//     }

//     const startRecording = async () => {
//         try {
//             const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
//             const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" }); // Deepgram supports webm
//             mediaRecorderRef.current = mediaRecorder;

//             mediaRecorder.ondataavailable = (event) => {
//                 if (event.data.size > 0 && socket) {
//                     socket.emit("audio-input", event.data);
//                 }
//             };

//             mediaRecorder.start(250); // Send chunks every 250ms
//             setIsRecording(true);
//         } catch (err) {
//             console.error("Error accessing microphone:", err);
//         }
//     };

//     const stopRecording = () => {
//         if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
//             mediaRecorderRef.current.stop();
//             mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
//             setIsRecording(false);
//         }
//     };

//     const toggleRecording = () => {
//         if (isRecording) {
//             stopRecording();
//         } else {
//             startRecording();
//         }
//     };

//     const endInterview = () => {
//         stopRecording();
//         if (socket) {
//             socket.emit("end-session");
//         } else {
//             router.push("/interview/report/" + params.id);
//         }
//     }

//     return (
//         <div className="min-h-screen bg-gray-50 font-poppins flex flex-col items-center p-4">
//             <div className="w-full max-w-4xl bg-white rounded-xl shadow-lg overflow-hidden flex flex-col h-[80vh]">
//                 {/* Header */}
//                 <div className="p-4 border-b flex justify-between items-center bg-gray-800 text-white">
//                     <div className="flex items-center gap-2">
//                         <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
//                         <span className="font-medium">Live Interview Session</span>
//                     </div>
//                     <button
//                         onClick={endInterview}
//                         className="px-3 py-1 bg-red-500 hover:bg-red-600 rounded text-sm transition-colors flex items-center gap-1"
//                     >
//                         <PhoneOff size={14} /> End Call
//                     </button>
//                 </div>

//                 {/* Chat / Transcript Area */}
//                 <div className="flex-1 overflow-y-auto p-4 space-y-4">
//                     {messages.map((msg, idx) => (
//                         <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
//                             <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'}`}>
//                                 {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
//                             </div>
//                             <div className={`p-3 rounded-lg max-w-[80%] text-sm ${msg.role === 'user' ? 'bg-blue-50 text-blue-900 rounded-tr-none' : 'bg-gray-50 text-gray-800 rounded-tl-none'}`}>
//                                 {msg.content}
//                             </div>
//                         </div>
//                     ))}

//                     {/* Active Streaming Transcript */}
//                     {currentTranscript && (
//                         <div className="flex gap-3">
//                             <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-gray-100 text-gray-600">
//                                 <Bot size={16} />
//                             </div>
//                             <div className="p-3 rounded-lg max-w-[80%] text-sm bg-gray-50 text-gray-800 rounded-tl-none border-l-2 border-blue-400">
//                                 {currentTranscript}<span className="animate-pulse">|</span>
//                             </div>
//                         </div>
//                     )}
//                 </div>

//                 {/* Controls */}
//                 <div className="p-6 border-t bg-gray-50 flex flex-col items-center justify-center gap-4">
//                     {/* Visualizer Placeholder */}
//                     <div className="h-12 w-full max-w-md bg-gray-200 rounded-full overflow-hidden relative flex items-center justify-center">
//                         {isRecording ? (
//                             <div className="flex items-center gap-1 h-full">
//                                 {[...Array(10)].map((_, i) => (
//                                     <div key={i} className="w-1 bg-blue-500 rounded-full animate-pulse" style={{ height: `${Math.random() * 100}%`, animationDuration: `${0.5 + Math.random()}s` }}></div>
//                                 ))}
//                             </div>
//                         ) : (
//                             <span className="text-gray-400 text-xs">Microphone is off</span>
//                         )}
//                     </div>

//                     <div className="flex gap-4">
//                         <button
//                             onClick={toggleRecording}
//                             className={`w-14 h-14 rounded-full flex items-center justify-center text-white text-xl shadow-lg transition-all ${isRecording ? 'bg-red-500 hover:bg-red-600 animate-pulse' : 'bg-blue-600 hover:bg-blue-700'}`}
//                         >
//                             {isRecording ? <MicOff /> : <Mic />}
//                         </button>
//                     </div>

//                     <p className="text-xs text-center text-gray-500 max-w-xs">
//                         {isRecording ? "Listening... Speak clearly." : "Tap microphone to start speaking."}
//                     </p>
//                 </div>
//             </div>
//         </div>
//     );
// }









/* eslint-disable react-hooks/purity */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/immutability */
// "use client";

// import { useEffect, useState, useRef } from "react";
// import { useSearchParams, useRouter, useParams } from "next/navigation";
// import io, { Socket } from "socket.io-client";
// import { Mic, MicOff, PhoneOff, User, Bot } from "lucide-react";

// export default function SessionPage() {
//   const params = useParams();
//   const searchParams = useSearchParams();
//   const router = useRouter();

//   const [socket, setSocket] = useState<Socket | null>(null);
//   const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
//   const [isRecording, setIsRecording] = useState(false);
//   const [currentTranscript, setCurrentTranscript] = useState("");

//   const mediaRecorderRef = useRef<MediaRecorder | null>(null);



//   const playAudioChunk = async (chunk: any) => {
//     try {
//       let blob: Blob;

//       if (chunk instanceof Blob) {
//         blob = chunk;
//       } else if (chunk?.type === "Buffer") {
//         blob = new Blob([new Uint8Array(chunk.data)], { type: "audio/mpeg" });
//       } else {
//         blob = new Blob([chunk], { type: "audio/mpeg" });
//       }

//       const url = URL.createObjectURL(blob);
//       const audio = new Audio(url);
//       await audio.play();
//     } catch (err) {
//       console.error("Audio play error:", err);
//     }
//   };


//   /* ===================== SOCKET SETUP ===================== */

//   useEffect(() => {
//     const dataStr = searchParams.get("data");
//     let sessionConfig = {};

//     if (dataStr) {
//       try {
//         sessionConfig = JSON.parse(decodeURIComponent(dataStr));
//       } catch (e) {
//         console.error("Session config parse error", e);
//       }
//     }

//     const s = io("http://localhost:4000", {
//       query: { sessionId: params.id },
//     });

//     setSocket(s);

//     s.on("connect", () => {
//       console.log("Socket connected");
//       s.emit("join", sessionConfig);
//     });

//     s.on("transcript", (data) => {
//       setMessages((prev) => [...prev, data]);
//     });

//     s.on("transcript-chunk", (data) => {
//       setCurrentTranscript((prev) => prev + data.content);
//     });

//     s.on("transcript-done", (data) => {
//       setMessages((prev) => [...prev, data]);
//       setCurrentTranscript("");
//     });

//     // 🔥 WAV AUDIO
//     s.on("audio-chunk", (chunk) => {
//       playAudioChunk(chunk);
//     });

//     s.on("session-ended", () => {
//       router.push("/interview/report/" + params.id);
//     });

//     return () => {
//       s.disconnect();
//       if (mediaRecorderRef.current?.state !== "inactive") {
//         mediaRecorderRef.current?.stop();
//       }
//     };
//   }, [params.id, searchParams]);

//   /* ===================== MIC STREAMING (Linear16) ===================== */

//   const audioContextRef = useRef<AudioContext | null>(null);
//   const processorRef = useRef<ScriptProcessorNode | null>(null);
//   const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

//   const floatTo16BitPCM = (input: Float32Array) => {
//     const output = new Int16Array(input.length);
//     for (let i = 0; i < input.length; i++) {
//       const s = Math.max(-1, Math.min(1, input[i]));
//       output[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
//     }
//     return output.buffer;
//   };

//   const startRecording = async () => {
//     try {
//       const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

//       if (!window.AudioContext) return;

//       const audioContext = new window.AudioContext({ sampleRate: 16000 });
//       const source = audioContext.createMediaStreamSource(stream);
//       const processor = audioContext.createScriptProcessor(4096, 1, 1);

//       source.connect(processor);
//       processor.connect(audioContext.destination);

//       processor.onaudioprocess = (e) => {
//         const inputData = e.inputBuffer.getChannelData(0);
//         const buffer = floatTo16BitPCM(inputData);
//         // Socket ref is not needed because 'socket' from closure is stable enough 
//         // or we can use a ref if we really wanted to be safe, but this works usually.
//         // However, checking if recording is active is good.
//         // Since we disconnect on stop, this callback shouldn't fire after stop.
//         socket?.emit("audio-input", buffer);
//       };

//       audioContextRef.current = audioContext;
//       sourceRef.current = source;
//       processorRef.current = processor;

//       setIsRecording(true);
//     } catch (err) {
//       console.error("Mic error:", err);
//     }
//   };

//   const stopRecording = () => {
//     setIsRecording(false);

//     if (sourceRef.current) sourceRef.current.disconnect();
//     if (processorRef.current) processorRef.current.disconnect();
//     if (audioContextRef.current) audioContextRef.current.close();

//     audioContextRef.current = null;
//     processorRef.current = null;
//     sourceRef.current = null;
//   };

//   const toggleRecording = async () => {
//     if (isRecording) {
//       stopRecording();
//     } else {
//       await startRecording();
//     }
//   };

//   const endInterview = () => {
//     stopRecording();
//     socket?.emit("end-session");
//   };

//   /* ===================== UI ===================== */

//   return (
//     <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
//       <div className="w-full max-w-4xl bg-white rounded-xl shadow-lg flex flex-col h-[80vh]">
//         {/* Header */}
//         <div className="p-4 bg-gray-800 text-white flex justify-between items-center">
//           <span className="font-medium">Live Interview</span>
//           <button
//             onClick={endInterview}
//             className="bg-red-500 px-3 py-1 rounded flex items-center gap-1"
//           >
//             <PhoneOff size={14} /> End
//           </button>
//         </div>

//         {/* Messages */}
//         <div className="flex-1 overflow-y-auto p-4 space-y-4">
//           {messages.map((m, i) => (
//             <div
//               key={i}
//               className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""
//                 }`}
//             >
//               <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
//                 {m.role === "user" ? <User size={16} /> : <Bot size={16} />}
//               </div>
//               <div className="bg-gray-50 p-3 rounded-lg text-sm max-w-[75%]">
//                 {m.content}
//               </div>
//             </div>
//           ))}

//           {currentTranscript && (
//             <div className="flex gap-3">
//               <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
//                 <Bot size={16} />
//               </div>
//               <div className="bg-gray-50 p-3 rounded-lg text-sm border-l-2 border-blue-400">
//                 {currentTranscript}
//                 <span className="animate-pulse">|</span>
//               </div>
//             </div>
//           )}
//         </div>

//         {/* Controls */}
//         <div className="p-6 border-t flex flex-col items-center gap-4">
//           <button
//             onClick={toggleRecording}
//             className={`w-14 h-14 rounded-full text-white flex items-center justify-center ${isRecording ? "bg-red-500" : "bg-blue-600"
//               }`}
//           >
//             {isRecording ? <MicOff /> : <Mic />}
//           </button>

//           <p className="text-xs text-gray-500">
//             {isRecording ? "Listening…" : "Tap mic to speak"}
//           </p>
//         </div>
//       </div>
//     </div>
//   );
// }




/* eslint-disable @typescript-eslint/no-explicit-any */
// "use client";

// import { useEffect, useRef, useState } from "react";
// import { useParams, useRouter, useSearchParams } from "next/navigation";
// import io, { Socket } from "socket.io-client";
// import { Mic, MicOff, PhoneOff, User, Bot } from "lucide-react";

// type Msg = {
//   role: "user" | "assistant";
//   content: string;
// };

// export default function SessionPage() {
//   const params = useParams();
//   const router = useRouter();
//   const searchParams = useSearchParams();

//   /* ===================== STATE ===================== */

//   const [socket, setSocket] = useState<Socket | null>(null);
//   const [messages, setMessages] = useState<Msg[]>([]);
//   const [partial, setPartial] = useState("");
//   const [recording, setRecording] = useState(false);

//   /* ===================== AUDIO REFS ===================== */

//   const audioCtxRef = useRef<AudioContext | null>(null);
//   const processorRef = useRef<ScriptProcessorNode | null>(null);
//   const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

//   /* ===================== HELPERS ===================== */

//   const floatTo16PCM = (input: Float32Array) => {
//     const pcm = new Int16Array(input.length);
//     for (let i = 0; i < input.length; i++) {
//       const s = Math.max(-1, Math.min(1, input[i]));
//       pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
//     }
//     return pcm.buffer;
//   };

//   const playAudioChunk = async (chunk: any) => {
//     try {
//       let blob: Blob;

//       if (chunk instanceof Blob) {
//         blob = chunk;
//       } else if (chunk?.type === "Buffer") {
//         blob = new Blob([new Uint8Array(chunk.data)], {
//           type: "audio/mpeg",
//         });
//       } else {
//         blob = new Blob([chunk], { type: "audio/mpeg" });
//       }

//       const url = URL.createObjectURL(blob);
//       const audio = new Audio(url);
//       await audio.play();
//     } catch (err) {
//       console.error("TTS play error:", err);
//     }
//   };



//   /* ===================== SOCKET SETUP ===================== */

//   useEffect(() => {
//     let config: any = {};
//     const data = searchParams.get("data");
//     if (data) {
//       try {
//         config = JSON.parse(decodeURIComponent(data));
//       } catch { }
//     }

//     const s = io("http://localhost:4000", {
//       transports: ["websocket"],
//       query: { sessionId: params.id },
//     });

//     setSocket(s);

//     s.on("connect", () => {
//       console.log("✅ socket connected");
//       s.emit("join", config);
//     });

//     s.on("transcript", (msg: Msg) => {
//       setMessages((p) => [...p, msg]);
//     });

//     s.on("transcript-chunk", (d) => {
//       setPartial((p) => p + d.content);
//     });

//     s.on("transcript-done", (msg: Msg) => {
//       setMessages((p) => [...p, msg]);
//       setPartial("");
//     });

//     s.on("audio-chunk", playAudioChunk);

//     s.on("session-ended", () => {
//       stopRecording();
//       router.push(`/interview/report/${params.id}`);
//     });

//     return () => {
//       s.disconnect();
//       stopRecording();
//     };
//   }, [params.id]);

//   /* ===================== MIC STREAMING ===================== */

//   const startRecording = async () => {
//     if (!socket) return;

//     const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

//     const ctx = new AudioContext({ sampleRate: 16000 });
//     const source = ctx.createMediaStreamSource(stream);
//     const processor = ctx.createScriptProcessor(4096, 1, 1);

//     source.connect(processor);
//     processor.connect(ctx.destination);

//     processor.onaudioprocess = (e) => {
//       if (!recording) return;
//       const pcm = floatTo16PCM(e.inputBuffer.getChannelData(0));
//       socket.emit("audio-input", pcm);
//     };

//     audioCtxRef.current = ctx;
//     sourceRef.current = source;
//     processorRef.current = processor;

//     setRecording(true);
//   };

//   const stopRecording = () => {
//     setRecording(false);

//     processorRef.current?.disconnect();
//     sourceRef.current?.disconnect();
//     audioCtxRef.current?.close();

//     processorRef.current = null;
//     sourceRef.current = null;
//     audioCtxRef.current = null;
//   };

//   const toggleMic = async () => {
//     if (recording) stopRecording();
//     else await startRecording();
//   };

//   const endInterview = () => {
//     stopRecording();
//     socket?.emit("end-session");
//   };

//   /* ===================== UI ===================== */

//   return (
//     <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
//       <div className="w-full max-w-4xl bg-white rounded-xl shadow-lg flex flex-col h-[80vh]">
//         {/* Header */}
//         <div className="px-4 py-3 bg-gray-800 text-white flex justify-between">
//           <span>Live Interview</span>
//           <button
//             onClick={endInterview}
//             className="bg-red-500 px-3 py-1 rounded flex items-center gap-1"
//           >
//             <PhoneOff size={14} /> End
//           </button>
//         </div>

//         {/* Chat */}
//         <div className="flex-1 overflow-y-auto p-4 space-y-3">
//           {messages.map((m, i) => (
//             <div
//               key={i}
//               className={`flex gap-2 ${m.role === "user" ? "flex-row-reverse" : ""
//                 }`}
//             >
//               <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
//                 {m.role === "user" ? <User size={16} /> : <Bot size={16} />}
//               </div>
//               <div className="bg-gray-50 p-3 rounded-lg text-sm max-w-[75%]">
//                 {m.content}
//               </div>
//             </div>
//           ))}

//           {partial && (
//             <div className="flex gap-2">
//               <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
//                 <Bot size={16} />
//               </div>
//               <div className="bg-gray-50 p-3 rounded-lg text-sm border-l-2 border-blue-400">
//                 {partial}
//                 <span className="animate-pulse">|</span>
//               </div>
//             </div>
//           )}
//         </div>

//         {/* Controls */}
//         <div className="p-6 border-t flex flex-col items-center gap-3">
//           <button
//             onClick={toggleMic}
//             className={`w-14 h-14 rounded-full flex items-center justify-center text-white ${recording ? "bg-red-500" : "bg-blue-600"
//               }`}
//           >
//             {recording ? <MicOff /> : <Mic />}
//           </button>

//           <p className="text-xs text-gray-500">
//             {recording ? "Listening…" : "Tap mic to speak"}
//           </p>
//         </div>
//       </div>
//     </div>
//   );
// }



"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import io from "socket.io-client";
import { Mic, MicOff, PhoneOff, User, Bot } from "lucide-react";

export default function SessionPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const refs = useRef<{
    audioContext?: AudioContext;
    workletNode?: AudioWorkletNode;
    stream?: MediaStream;
  } | null>(null);

  const [socket, setSocket] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [partial, setPartial] = useState("");
  const [recording, setRecording] = useState(false);

  /* ========== AUDIO STREAM PLAYER ========== */
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaSourceRef = useRef<MediaSource | null>(null);
  const sourceBufferRef = useRef<SourceBuffer | null>(null);
  const queueRef = useRef<Uint8Array[]>([]);
  const initRef = useRef(false);

  const initAudio = () => {
    if (initRef.current) return;
    initRef.current = true;

    const audio = new Audio();
    const ms = new MediaSource();
    audio.src = URL.createObjectURL(ms);
    audio.autoplay = true;

    ms.addEventListener("sourceopen", () => {
      const sb = ms.addSourceBuffer("audio/mpeg");
      sb.addEventListener("updateend", () => {
        if (queueRef.current.length && !sb.updating) {
          sb.appendBuffer(queueRef.current.shift()!);
        }
      });
      sourceBufferRef.current = sb;
    });

    audio.play();
    audioRef.current = audio;
    mediaSourceRef.current = ms;
  };

  useEffect(() => {
    const s = io("http://localhost:4000", {
      transports: ["websocket"],
      query: { sessionId: params.id },
    });

    setSocket(s);

    s.on("connect", () => {
      const data = searchParams.get("data");
      if (data) s.emit("join", JSON.parse(decodeURIComponent(data)));
    });


    s.on("transcript", (m) => setMessages((p) => [...p, m]));
    s.on("transcript-chunk", (d) => setPartial((p) => p + d.content));
    s.on("transcript-done", (m) => {
      setMessages((p) => [...p, m]);
      setPartial("");
    });
    //  s.on("transcript", (data) => {
    //       setMessages((prev) => [...prev, data]);
    //     });

    //     s.on("transcript-chunk", (data) => {
    //       setCurrentTranscript((prev) => prev + data.content);
    //     });

    //     s.on("transcript-done", (data) => {
    //       setMessages((prev) => [...prev, data]);
    //       setCurrentTranscript("");
    //     });
    s.on("audio-chunk", (chunk: ArrayBuffer) => {
      initAudio();
      const data = new Uint8Array(chunk);
      const sb = sourceBufferRef.current;

      if (!sb || sb.updating) queueRef.current.push(data);
      else sb.appendBuffer(data);
    });

    // s.on("session-ended", () => router.push(`/interview/report/${params.id}`));

    // return () => s.disconnect();


    s.on("session-ended", () => {
      router.push("/interview/report/" + params.id);
    });

    return () => {
      s.disconnect();
      stopRecording();

    };
  }, [params.id, searchParams]);

  /* ========== MIC ========== */

  async function startRecording() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    const audioContext = new AudioContext({
      sampleRate: 16000, // Deepgram compatible
    });

    await audioContext.audioWorklet.addModule("/audio-worklet-processor.js");

    const source = audioContext.createMediaStreamSource(stream);
    const workletNode = new AudioWorkletNode(audioContext, "pcm-processor");

    workletNode.port.onmessage = (event) => {
      socket.emit("audio-input", event.data);
    };

    source.connect(workletNode);
    workletNode.connect(audioContext.destination); // optional

    refs.current = {
      audioContext,
      workletNode,
      stream,
    };

    setRecording(true);
  }


  function stopRecording() {
    refs.current?.workletNode?.disconnect();
    refs.current?.audioContext?.close();
    refs.current?.stream?.getTracks().forEach(t => t.stop());
    setRecording(false);
  }


  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <div className="w-full max-w-3xl bg-white rounded-xl shadow h-[80vh] flex flex-col">
        <div className="bg-gray-800 text-white p-3 flex justify-between">
          <span>Live Interview</span>
          <button
            onClick={() => socket.emit("end-session")}
            className="bg-red-500 px-3 rounded"
          >
            <PhoneOff size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {messages.map((m, i) => (
            <div key={i} className="flex gap-2">
              {m.role === "assistant" ? <Bot /> : <User />}
              <div>{m.content}</div>
            </div>
          ))}
          {partial && <div className="italic text-gray-500">{partial}</div>}
        </div>

        <div className="p-4 flex justify-center">
          <button
            onClick={startRecording}
            className="bg-blue-600 text-white w-14 h-14 rounded-full"
          >
            {recording ? <MicOff /> : <Mic />}
          </button>
        </div>
      </div>
    </div>
  );
}











