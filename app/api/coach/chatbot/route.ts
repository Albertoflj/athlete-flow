import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import Anthropic from "@anthropic-ai/sdk";
import {
  CHATBOT_SYSTEM_PROMPT,
  TOOL_DEFINITIONS,
  executeTool,
} from "@/lib/chatbot-tools";

const MAX_TOOL_ROUNDS = 5;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_MESSAGES = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 15;

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }

  entry.count++;
  return true;
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
    });
  }

  const coach = await prisma.coach.findUnique({
    where: { userId: session.user.id },
  });
  if (!coach) {
    return new Response(JSON.stringify({ error: "Not a coach" }), {
      status: 403,
    });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "AI assistant not configured" }),
      { status: 503 }
    );
  }

  if (!checkRateLimit(session.user.id)) {
    return new Response(
      JSON.stringify({ error: "Too many requests. Please wait a minute." }),
      { status: 429 }
    );
  }

  const { messages } = await req.json();
  if (!Array.isArray(messages) || messages.length === 0) {
    return new Response(JSON.stringify({ error: "messages required" }), {
      status: 400,
    });
  }

  const sanitizedMessages: Anthropic.MessageParam[] = messages.slice(-MAX_MESSAGES).map((m: { role: string; content: string }) => ({
    role: m.role as "user" | "assistant",
    content: typeof m.content === "string" ? m.content.slice(0, MAX_MESSAGE_LENGTH) : "",
  }));

  const client = new Anthropic({ apiKey });
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      };

      try {
        let currentMessages: Anthropic.MessageParam[] = sanitizedMessages;
        let toolRounds = 0;

        while (toolRounds < MAX_TOOL_ROUNDS) {
          const response = await client.messages.create({
            model: "claude-sonnet-4-6",
            max_tokens: 2048,
            system: CHATBOT_SYSTEM_PROMPT,
            tools: TOOL_DEFINITIONS,
            messages: currentMessages,
          });

          let hasToolUse = false;
          const toolResults: Anthropic.ToolResultBlockParam[] = [];

          for (const block of response.content) {
            if (block.type === "text") {
              send("text", { content: block.text });
            } else if (block.type === "tool_use") {
              hasToolUse = true;
              send("tool_call", { name: block.name });

              const result = await executeTool(
                block.name,
                block.input as Record<string, unknown>,
                coach.id
              );

              toolResults.push({
                type: "tool_result",
                tool_use_id: block.id,
                content: result,
              });
            }
          }

          if (!hasToolUse) break;

          currentMessages = [
            ...currentMessages,
            { role: "assistant", content: response.content },
            { role: "user", content: toolResults },
          ];
          toolRounds++;
        }

        send("done", {});
      } catch (err) {
        send("error", {
          message: err instanceof Error ? err.message : "Unknown error",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
