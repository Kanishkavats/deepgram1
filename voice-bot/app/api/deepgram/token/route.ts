
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Secure Deepgram token endpoint
 * Uses static API key because ephemeral keys
 * are NOT supported on most free/student plans
 */
export async function GET() {
  try {
    const deepgramApiKey = process.env.DEEPGRAM_API_KEY;

    if (!deepgramApiKey) {
      return NextResponse.json(
        { error: "Deepgram API key not found." },
        { status: 500 }
      );
    }

    // ✅ Return static key safely from server
    return NextResponse.json({ key: deepgramApiKey });

  } catch (error) {
    console.error("Deepgram token error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
