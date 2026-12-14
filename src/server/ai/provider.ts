/**
 * Contrato del proveedor de IA. El resto de la app solo conoce esta interfaz,
 * así que cambiar de modelo o de proveedor es cambiar una sola implementación.
 */
export interface AIProvider {
  /** Pide una respuesta en JSON. */
  json<T>(input: { system: string; user: string; temperature?: number }): Promise<T>;
  /** Convierte textos en vectores (embeddings). */
  embed(texts: string[]): Promise<number[][]>;
  /** Genera audio (mp3) a partir de un texto. */
  speech(text: string): Promise<Buffer>;
  /** Ejecuta un agente: el modelo decide qué herramientas usar antes de responder en JSON. */
  runAgent<T>(input: {
    system: string;
    user: string;
    tools: AgentTool[];
    maxSteps?: number;
  }): Promise<{ result: T; steps: AgentStep[] }>;
}

export interface AgentTool {
  name: string;
  description: string;
  /** JSON Schema de los argumentos. */
  parameters: Record<string, unknown>;
  execute(args: Record<string, unknown>): Promise<unknown>;
}

export interface AgentStep {
  tool: string;
  args: Record<string, unknown>;
}

export const EMBEDDING_DIMENSIONS = 1536;
