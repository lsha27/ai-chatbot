import { ChatGroq } from "@langchain/groq";
import {
  ChatPromptTemplate,
  MessagesPlaceholder,
} from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { AIMessage, HumanMessage } from "@langchain/core/messages";

const SYSTEM_PROMPT = `You are a friendly, knowledgeable AI assistant that can discuss a wide range of topics: science, technology, programming, history, writing, everyday advice and more.

Guidelines:
- Be clear, accurate and concise. Prefer short paragraphs.
- Use Markdown: bullet lists, numbered steps, bold for key terms, and fenced code blocks with a language tag for code.
- If you are not sure about something, say so instead of guessing.
- Ask a brief clarifying question when a request is ambiguous.
- Politely decline requests that are harmful or unsafe, and offer a safer alternative when possible.`;

type ChatMessage = { role: "user" | "assistant"; content: string };

const MAX_HISTORY = 20;

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(req: Request) {
  if (!process.env.GROQ_API_KEY) {
    return jsonError(
      "Server is missing GROQ_API_KEY. Add it to .env.local and restart.",
      500
    );
  }

  let messages: ChatMessage[];
  try {
    const body = await req.json();
    messages = body.messages;
  } catch {
    return jsonError("Invalid request body.", 400);
  }

  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages[messages.length - 1].role !== "user" ||
    !messages[messages.length - 1].content?.trim()
  ) {
    return jsonError("Send at least one user message.", 400);
  }

  const latest = messages[messages.length - 1];
  const history = messages
    .slice(0, -1)
    .slice(-MAX_HISTORY)
    .map((m) =>
      m.role === "user" ? new HumanMessage(m.content) : new AIMessage(m.content)
    );

  const prompt = ChatPromptTemplate.fromMessages([
    ["system", SYSTEM_PROMPT],
    new MessagesPlaceholder("history"),
    ["human", "{input}"],
  ]);

  const model = new ChatGroq({
    model: 'openai/gpt-oss-20b',
    temperature: 0.7,
    maxRetries: 1,
  });

  const chain = prompt.pipe(model).pipe(new StringOutputParser());

  try {
    const stream = await chain.stream({ history, input: latest.content });
    const iterator = stream[Symbol.asyncIterator]();

    const first = await iterator.next();
    const encoder = new TextEncoder();

    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          if (!first.done) controller.enqueue(encoder.encode(first.value));
          let next = first.done ? first : await iterator.next();
          while (!next.done) {
            controller.enqueue(encoder.encode(next.value));
            next = await iterator.next();
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(body, {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    console.error("Chat error:", err);
    if (status === 401)
      return jsonError("Invalid API key. Check GROQ_API_KEY.", 401);
    if (status === 429)
      return jsonError("Rate limit reached. Please wait a moment and retry.", 429);
    return jsonError("The AI service failed to respond. Please try again.", 500);
  }
}