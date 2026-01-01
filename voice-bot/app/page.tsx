/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prefer-const */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2, Sparkles, AlertCircle } from "lucide-react";
import clsx from "clsx";

/**
 * GEN Z-FRIENDLY VOICE AGENT
 * 
 * Stack:
 * - Direct Microphone Stream (Linear16)
 * - Deepgram Live WebSocket
 * - Next.js Server Actions/Routes
 */

export default function Home() {
  const [active, setActive] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [assistantText, setAssistantText] = useState("Tap to start chatting...");
  const [status, setStatus] = useState("disconnected"); // disconnected, connecting, listening, thinking, speaking
  const [error, setError] = useState<string | null>(null);

  // Refs
  const wsRef = useRef<WebSocket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const audioQueueRef = useRef<string[]>([]); // Queue for TTS audio URLs
  const isPlayingRef = useRef(false);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopEverything();
    };
  }, []);

  const startConversation = async () => {
    try {
      setError(null);
      setStatus("connecting");
      setActive(true);

      // 1. Get Ephemeral Key
      const tokenRes = await fetch("/api/deepgram/token");
      if (!tokenRes.ok) throw new Error("Failed to get Deepgram token");
      const { key } = await tokenRes.json();

      // 2. Setup WebSocket
      const deepgramWS = new WebSocket(
        "wss://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&interim_results=true&encoding=linear16&sample_rate=16000"
        , ["token", key]
      );

      // Note: Deepgram WS Auth is usually Header "Authorization: Token <key>" OR query param "token=<key>"?
      // JS WebSocket doesn't support custom headers easily in browser.
      // Protocol arg `["token", key]` is one trick, but Deepgram supports `access_token` query param?
      // Let's use the protocol trick if supported, or subprotocol? 
      // ACTUALLY, Deepgram docs say sending 'Authorization' header is best, but browser WebSocket API forbids it.
      // Protocols: ['token', 'YOUR_TOKEN'] works for Deepgram specifically!

      deepgramWS.onopen = async () => {
        console.log("WebSocket connected");
        setStatus("listening");

        // 3. Start Mic
        await startMicrophone(deepgramWS);
      };

      deepgramWS.onmessage = (message) => {
        const received = JSON.parse(message.data);
        const alt = received?.channel?.alternatives?.[0];

        if (alt?.transcript) {
          setTranscript(alt.transcript);

          if (received.is_final) {
            // Speech segment finished.
            // Wait a moment or check if user paused? 
            // For now, let's treat every "final" result as a turn if it's substantial.
            // OR accumulate?
            // "interim_results" gives us flow. "is_final" means pause.
            // We can send to LLM on "is_final" if enough time passed?
            // Simple approach: Send on is_final.
            if (alt.transcript.length > 2) {
              handleTurn(alt.transcript);
            }
          }
        }
      };

      deepgramWS.onerror = (err) => {
        console.error("WS Error", err);
        setError("Connection error");
        stopEverything();
      };

      deepgramWS.onclose = () => {
        console.log("WS Closed");
        stopEverything();
      }

      wsRef.current = deepgramWS;

    } catch (err: any) {
      console.error(err);
      setError(err.message);
      stopEverything();
    }
  };

  const startMicrophone = async (ws: WebSocket) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      if (!AudioContext) return;

      const audioContext = new window.AudioContext({ sampleRate: 16000 });
      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);

      source.connect(processor);
      processor.connect(audioContext.destination);

      processor.onaudioprocess = (e) => {
        if (ws.readyState === WebSocket.OPEN) {
          const inputData = e.inputBuffer.getChannelData(0);

          // Downsample or convert Float32 to Int16
          // We set context to 16000 so we just need Float32 -> Int16
          const buffer = floatTo16BitPCM(inputData);
          ws.send(buffer);
        }
      };

      audioContextRef.current = audioContext;
      sourceRef.current = source;
      processorRef.current = processor;
      mediaRecorderRef.current = null; // We are using ScriptProcessor, not MediaRecorder for streaming raw PCM

    } catch (err) {
      console.error("Mic Error", err);
      setError("Microphone access denied");
      stopEverything();
    }
  };

  const floatTo16BitPCM = (input: Float32Array) => {
    let output = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      let s = Math.max(-1, Math.min(1, input[i]));
      output[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return output.buffer;
  }

  const handleTurn = async (userText: string) => {
    setStatus("thinking");
    setAssistantText("Thinking...");

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ text: userText })
      });

      const data = await res.json();
      setAssistantText(data.text);
      setStatus("speaking");

      await playTTS(data.text);
      setStatus("listening");
      setTranscript("");

    } catch (err) {
      console.error("Agent Error", err);
    }
  }

  const playTTS = async (text: string) => {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      const audio = new Audio(url);
      await audio.play();

      return new Promise((resolve) => {
        audio.onended = () => resolve(true);
      });

    } catch (err) {
      console.error("TTS Error", err);
    }
  }

  const stopEverything = () => {
    setActive(false);
    setStatus("disconnected");
    wsRef.current?.close();
    audioContextRef.current?.close();
    processorRef.current?.disconnect();
    sourceRef.current?.disconnect();
  };

  return (
    <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 relative overflow-hidden">

      {/* Background Gradient Blob */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-purple-600/20 blur-[100px] rounded-full pointer-events-none" />

      {/* Main Card */}
      <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-8">

        {/* Status Indicator */}
        <div className={clsx(
          "px-4 py-1.5 rounded-full text-sm font-medium border transition-all duration-300",
          status === "disconnected" ? "bg-zinc-900 border-zinc-800 text-zinc-400" :
            status === "listening" ? "bg-green-500/10 border-green-500/20 text-green-400 animate-pulse" :
              status === "thinking" ? "bg-blue-500/10 border-blue-500/20 text-blue-400" :
                "bg-purple-500/10 border-purple-500/20 text-purple-400"
        )}>
          {status.toUpperCase()}
        </div>

        {/* Visualizer Circle */}
        <div className="relative group">
          <div className={clsx(
            "w-40 h-40 rounded-full flex items-center justify-center transition-all duration-500",
            status === "speaking" ? "shadow-[0_0_80px_rgba(168,85,247,0.5)] scale-110" :
              status === "listening" ? "shadow-[0_0_40px_rgba(34,197,94,0.3)]" :
                "shadow-[0_0_0px_rgba(0,0,0,0)] grayscale opacity-50"
          )}>
            <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 rounded-full opacity-80" />

            {/* Icon */}
            <div className="relative z-10 text-white">
              {status === "thinking" ? <Sparkles className="w-12 h-12 animate-spin-slow" /> :
                status === "speaking" ? <Volume2 className="w-12 h-12" /> :
                  <Mic className="w-12 h-12" />
              }
            </div>
          </div>

          {/* Ripple Effects */}
          {active && (
            <>
              <div className="absolute inset-0 rounded-full border border-white/20 animate-ping-slow" />
              <div className="absolute inset-[-10px] rounded-full border border-white/10 animate-ping-slower" />
            </>
          )}
        </div>

        {/* Chat Text */}
        <div className="text-center space-y-4 max-w-sm">
          <p className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-white/60">
            {assistantText}
          </p>
          <p className="text-zinc-500 h-6 text-sm font-mono">
            {transcript || (active ? "Listening..." : "")}
          </p>
        </div>

        {/* Controls */}
        <div className="flex gap-4">
          {!active ? (
            <button
              onClick={startConversation}
              className="px-8 py-3 rounded-2xl bg-white text-black font-semibold hover:bg-zinc-200 transition-colors flex items-center gap-2"
            >
              <Mic className="w-5 h-5" /> Start Chat
            </button>
          ) : (
            <button
              onClick={stopEverything}
              className="px-8 py-3 rounded-2xl bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors flex items-center gap-2"
            >
              <MicOff className="w-5 h-5" /> End Chat
            </button>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 text-red-400 text-sm mt-4 bg-red-500/10 px-4 py-2 rounded-lg">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}

      </div>
    </main>
  );
}
