

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { text } = await request.json();
    console.log(text);
    const deepgramApiKey = process.env.DEEPGRAM_API_KEY;

    if (!deepgramApiKey || !text) {
      return NextResponse.json(
        { error: "Missing API key or text." },
        { status: 400 }
      );
    }

    const response = await fetch(
      "https://api.deepgram.com/v1/speak?model=aura-asteria-en&encoding=linear16&container=wav",
      {
        method: "POST",
        headers: {
          "Authorization": `Token ${deepgramApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("Deepgram TTS REST error:", errText);
      return NextResponse.json(
        { error: "Deepgram TTS failed" },
        { status: 500 }
      );
    }

    //  Stream audio back to client
    return new NextResponse(response.body, {
      headers: {
        "Content-Type": "audio/wav",
      },
    });

  } catch (error) {
    console.error("TTS error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}





