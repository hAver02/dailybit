import OpenAI from "openai";
import { ConfigError } from "@/lib/supabase/admin";
import type { AIProvider, AgentStep, AgentTool } from "./provider";

const CHAT_MODEL = "gpt-4o-mini";
const EMBEDDING_MODEL = "text-embedding-3-small";
const SPEECH_MODEL = "gpt-4o-mini-tts";

type Message = OpenAI.Chat.Completions.ChatCompletionMessageParam;

export class OpenAIProvider implements AIProvider {
  private client: OpenAI | null = null;

  private get openai(): OpenAI {
    if (!this.client) {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) throw new ConfigError("Falta OPENAI_API_KEY en .env.local");
      this.client = new OpenAI({ apiKey });
    }
    return this.client;
  }

  async json<T>(input: { system: string; user: string; temperature?: number }): Promise<T> {
    const completion = await this.openai.chat.completions.create({
      model: CHAT_MODEL,
      temperature: input.temperature ?? 0.7,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: input.system },
        { role: "user", content: input.user },
      ],
    });
    return JSON.parse(completion.choices[0].message.content ?? "{}") as T;
  }

  async embed(texts: string[]): Promise<number[][]> {
    const response = await this.openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: texts,
    });
    return response.data.map((item) => item.embedding);
  }

  async speech(text: string): Promise<Buffer> {
    const response = await this.openai.audio.speech.create({
      model: SPEECH_MODEL,
      voice: "alloy",
      input: text,
      response_format: "mp3",
    });
    return Buffer.from(await response.arrayBuffer());
  }

  async runAgent<T>(input: {
    system: string;
    user: string;
    tools: AgentTool[];
    maxSteps?: number;
  }): Promise<{ result: T; steps: AgentStep[] }> {
    const maxSteps = input.maxSteps ?? 4;
    const steps: AgentStep[] = [];
    const messages: Message[] = [
      { role: "system", content: input.system },
      { role: "user", content: input.user },
    ];
    const tools = input.tools.map((tool) => ({
      type: "function" as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      },
    }));

    for (let step = 0; step <= maxSteps; step++) {
      // En la última vuelta no se ofrecen herramientas: el modelo tiene que responder.
      const lastTurn = step === maxSteps;
      const completion = await this.openai.chat.completions.create({
        model: CHAT_MODEL,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages,
        ...(lastTurn ? {} : { tools }),
      });
      const message = completion.choices[0].message;
      const calls = message.tool_calls ?? [];

      if (calls.length === 0) {
        return { result: JSON.parse(message.content ?? "{}") as T, steps };
      }

      messages.push(message);
      for (const call of calls) {
        if (call.type !== "function") continue;
        const tool = input.tools.find((t) => t.name === call.function.name);
        let output: unknown;
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
          output = tool ? await tool.execute(args) : { error: "Herramienta desconocida" };
        } catch (error) {
          output = { error: error instanceof Error ? error.message : "Falló la herramienta" };
        }
        steps.push({ tool: call.function.name, args });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(output),
        });
      }
    }
    throw new Error("El agente no llegó a una respuesta");
  }
}
