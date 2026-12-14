import { aiGeneratedSource } from "./ai-generated.source";
import type { ContentSource } from "./content-source";
import { wikipediaSource } from "./wikipedia.source";

/** Registro de fuentes. Sumar una fuente es agregarla a esta lista. */
const REGISTRY: ContentSource[] = [aiGeneratedSource, wikipediaSource];

export const DEFAULT_SOURCE = aiGeneratedSource;

export function getSource(slug: string): ContentSource {
  return REGISTRY.find((source) => source.slug === slug) ?? DEFAULT_SOURCE;
}

export type { ContentSource, SourceMaterial, SourceRequest } from "./content-source";
