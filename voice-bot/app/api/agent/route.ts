/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server";
import OpenAI from "openai";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { text } = await request.json();
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey || !text) {
      return NextResponse.json(
        { error: "Missing API key or text input." },
        { status: 400 }
      );
    }

    const openai = new OpenAI({ apiKey });

    const response = await openai.responses.create({
      model: "gpt-4-turbo",
      input: [
        {
          role: "system",
          content:
            "You are a concise voice assistant. Reply in 1 short sentence suitable for speech.",
        },
        {
          role: "user",
          content: text,
        },
      ],
      max_output_tokens: 100,
    });

    // ✅ Type-safe parsing
    const responseText =
      response.output?.[0]?.type === "message" &&
        "content" in response.output[0] &&
        response.output[0].content?.[0]?.type === "output_text"
        ? response.output[0].content[0].text
        : "";
    console.log(responseText);
    return NextResponse.json({ text: responseText });

  } catch (error: any) {
    console.error("LLM ERROR FULL:", error);

    return NextResponse.json(
      {
        error: error?.message || "Unknown OpenAI error",
        stack: error?.stack,
      },
      { status: 500 }
    );
  }
}




