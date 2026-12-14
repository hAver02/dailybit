import type { ContentSource, SourceMaterial, SourceRequest } from "./content-source";

const ANGLES = [
  "a surprising fact",
  "a short story about a person",
  "a practical tip for everyday life",
  "something that changed recently",
  "a common mistake people make",
  "a comparison between past and present",
];

/** Texto original: solo define el tema y un enfoque para que no se repitan. */
export const aiGeneratedSource: ContentSource = {
  slug: "ai-generated",
  async fetch({ category, topic }: SourceRequest): Promise<SourceMaterial> {
    if (topic) return { topic };
    const angle = ANGLES[Math.floor(Math.random() * ANGLES.length)];
    return { topic: `${angle} related to ${category.replace("-", " ")}` };
  },
};
