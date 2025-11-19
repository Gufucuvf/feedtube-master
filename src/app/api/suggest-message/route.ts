import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { NextResponse } from 'next/server';

export const maxDuration = 30;

export const runtime = 'edge';

const groq = createOpenAI({
  baseURL: 'https://api.groq.com/openai/v1',
  apiKey: process.env.GROQ_API_KEY,
});

export async function POST(req: Request) {
  try {
    // Validate the API key
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: "GROQ_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const timestamp = new Date().toISOString();
    const prompt = `Generate three open-ended, engaging questions for an anonymous social messaging platform like Qooh.me. Each question must be under 20 words, formatted as a single string, separated by '||'. Focus on universal, friendly themes that encourage positive interaction, avoiding personal or sensitive topics. Example: 'What’s a hobby you’ve recently started?||If you could have dinner with any historical figure, who would it be?||What’s a simple thing that makes you happy?'. Ensure questions are unique, intriguing, and foster curiosity. Output only the questions in the specified format, no additional text. Request timestamp: ${timestamp}`;

    const result = await streamText({
      model: { ...(groq('llama-3.3-70b-versatile') as any), supportedUrls: ['https://api.groq.com/openai/v1'] },
      prompt,
      temperature: 0.9,
      maxOutputTokens: 100,
      seed: Math.floor(Math.random() * 1000000),
    });

    return toTextStreamResponse(result);
  } catch (error) {
    console.error("Error in /api/suggest-message:", error);
    return NextResponse.json(
      { error: "Failed to generate message suggestions" },
      { status: 500 }
    );
  }
}

function toTextStreamResponse(streamResult: any) {
  // Accept several possible stream shapes returned by streamText and convert to a Response

  // If it's already a ReadableStream
  if (typeof ReadableStream !== 'undefined' && streamResult instanceof ReadableStream) {
    return new Response(streamResult, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }

  // If it has a .body that's a ReadableStream
  if (streamResult?.body && typeof ReadableStream !== 'undefined' && streamResult.body instanceof ReadableStream) {
    return new Response(streamResult.body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }

  // If it's an async iterable (common for streaming helpers)
  if (streamResult && typeof streamResult[Symbol.asyncIterator] === 'function') {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamResult) {
            controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });
    return new Response(stream, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }

  // Fallback: if it's already a string or object, return as JSON or text
  if (typeof streamResult === 'string') {
    return new Response(streamResult, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }

  return NextResponse.json({ error: 'Unsupported stream result' }, { status: 500 });
}
