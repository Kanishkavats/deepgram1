/* eslint-disable @typescript-eslint/no-explicit-any */
// /* eslint-disable @typescript-eslint/no-explicit-any */
// import client from "openai";
import OpenAI from "openai";
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function askLLM(messages: any[]) {
  const stream = await openai.chat.completions.create({
    //  const stream= await client.responses.create({
    // model: "gpt-4o-mini",
    model: "gpt-4-turbo",

    messages: messages,
    stream: true,
  });

  async function* generator() {
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || "";
      if (content) yield content;
    }
  }

  return generator();

  // async function* generator() {
  //    for await (const event of stream) {
  //      if (event.type === "response.output_text.delta") {
  //        yield event.delta;
  //      }
  //    }
  //  }
  //  console.log(stream);


  // return generator();
}


//import client from "openai";
// import OpenAI from "openai";
// const client = new OpenAI({
//   apiKey: process.env.OPENAI_API_KEY,
// });

/**
 * STREAMING LLM
 * Replacement for chat.completions(stream: true)
 */
//import OpenAI from "openai";

//const client = new OpenAI({
// apiKey: process.env.OPENAI_API_KEY!,
//});

/**
 * askLLM(messages)
 * Returns an async generator (same as old chat.completions)
 */
// export async function streamLLM(messages: any[]) {
//   const stream = await client.responses.create({
//     model: "gpt-4.1-mini", // ✅ best streaming model (2025)
//     stream: true,

//     // 🔴 IMPORTANT: input format
//     input: messages.map((m: any) => ({
//       role: m.role,
//       content: [{ type: "text", text: m.content }],
//     })),
//   });

//   async function* generator() {
//     for await (const event of stream) {
//       if (event.type === "response.output_text.delta") {
//         yield event.delta;
//       }
//     }
//   }
//   console.log(stream);

//   return generator();
// }

export async function evaluateInterview(context: any, history: any[]) {
  const schema = {
    evaluation: {
      overallScore: 0,
      dimensions: {
        communication: 0,
        technical: 0,
        problemSolving: 0,
        cultureFit: 0,
      },
      strengths: ["string"],
      weaknesses: ["string"],
      summary: "string",
    },
    answers: [
      {
        question: "string",
        answer: "string",
        feedback: "string",
        score: 0,
      },
    ],
  };

  const res = await client.chat.completions.create({
    model: "gpt-4-turbo",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `Evaluate the interview based on the context and history. 
        Return a valid JSON object matching this schema: ${JSON.stringify(schema)}.

        - 'answers' array should extract the Q&A pairs from history.
        - Scores should be 0-100 for overall/dimensions, 0-10 for individual answers.
        - Be constructive in feedback.`,
      },
      {
        role: "user",
        content: JSON.stringify({ context, history }),
      },
    ],
  });

  return JSON.parse(res.choices[0].message.content!);
}


// export async function evaluateInterview(context: any, history: any[]) {
//   const schema = {
//     evaluation: {
//       overallScore: 0,
//       dimensions: {
//         communication: 0,
//         technical: 0,
//         problemSolving: 0,
//         cultureFit: 0,
//       },
//       strengths: ["string"],
//       weaknesses: ["string"],
//       summary: "string",
//     },
//     answers: [
//       {
//         question: "string",
//         answer: "string",
//         feedback: "string",
//         score: 0,
//       },
//     ],
//   };

//   const prompt = `
// You are an interview evaluator AI.

// Evaluate the interview using the given context and conversation history.

// Return ONLY a valid JSON object that strictly matches this schema:
// ${JSON.stringify(schema, null, 2)}

// Rules:
// - Extract Q&A pairs from history into "answers"
// - Overall & dimension scores: 0–100
// - Individual answer score: 0–10
// - Be constructive, concise, and professional
// `;

//   const res = await client.responses.create({
//     model: "gpt-4o-mini",
//     input: [
//       {
//         role: "system",
//         content: prompt,
//       },
//       {
//         role: "user",
//         content: JSON.stringify({ context, history }),
//       },
//     ],
//   });

//   // ✅ Safely extract JSON text
//   const outputText = res.output_text;

//   try {
//     return JSON.parse(outputText);
//   } catch (err) {
//     console.error("Invalid JSON from LLM:", outputText);
//     throw new Error("LLM did not return valid JSON");
//   }
// }
