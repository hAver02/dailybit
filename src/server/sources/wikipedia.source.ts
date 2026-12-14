import type { ContentSource, SourceMaterial, SourceRequest } from "./content-source";

interface WikiPage {
  title: string;
  extract?: string;
  fullurl?: string;
}

/** Artículo real de Wikipedia: después la IA lo adapta al nivel del usuario. */
export const wikipediaSource: ContentSource = {
  slug: "wikipedia",
  async fetch({ category, topic }: SourceRequest): Promise<SourceMaterial> {
    const query = topic ?? category.replace("-", " ");
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      generator: "search",
      gsrsearch: query,
      gsrlimit: "8",
      prop: "extracts|info",
      exintro: "1",
      explaintext: "1",
      inprop: "url",
    });
    const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, {
      headers: { "User-Agent": "reading-practice-app/0.1" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Wikipedia respondió ${response.status}`);

    const data = (await response.json()) as { query?: { pages?: Record<string, WikiPage> } };
    const pages = Object.values(data.query?.pages ?? {}).filter(
      (page) => (page.extract?.length ?? 0) > 200,
    );
    if (pages.length === 0) throw new Error("Wikipedia no devolvió artículos");

    const page = pages[Math.floor(Math.random() * pages.length)];
    return {
      topic: page.title,
      material: page.extract!.slice(0, 2500),
      url: page.fullurl,
    };
  },
};
