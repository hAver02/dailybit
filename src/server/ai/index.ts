import { OpenAIProvider } from "./openai.provider";
import type { AIProvider } from "./provider";

/** Único lugar donde se elige el proveedor de IA. */
export const ai: AIProvider = new OpenAIProvider();

export type { AIProvider, AgentStep, AgentTool } from "./provider";
