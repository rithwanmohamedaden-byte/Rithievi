import type { Title } from "../tmdb";

/**
 * Variant A "genre":        rank purely by genre similarity to what the profile watched.
 * Variant B "genre_rating": same, plus a boost for highly rated titles.
 * The route picks a variant per profile so the two can be compared (A/B test).
 */
export type Variant = "genre" | "genre_rating";

export interface WatchedItem {
  genreIds: number[];
  weight?: number; // e.g. higher for finished titles
}

export function buildGenreProfile(watched: WatchedItem[]): Map<number, number> {
  const profile = new Map<number, number>();
  for (const item of watched) {
    const w = item.weight ?? 1;
    for (const g of item.genreIds) profile.set(g, (profile.get(g) ?? 0) + w);
  }
  return profile;
}

export function topGenres(profile: Map<number, number>, n: number): number[] {
  return [...profile.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([g]) => g);
}

/** Cosine similarity between the profile vector and a title's binary genre vector. */
function similarity(profile: Map<number, number>, genreIds: number[]): number {
  if (genreIds.length === 0 || profile.size === 0) return 0;
  let dot = 0;
  for (const g of genreIds) dot += profile.get(g) ?? 0;
  let norm = 0;
  for (const v of profile.values()) norm += v * v;
  return dot / (Math.sqrt(norm) * Math.sqrt(genreIds.length));
}

export function recommend(
  watched: WatchedItem[],
  candidates: Title[],
  variant: Variant,
  excludeIds: Set<number> = new Set(),
  limit = 20,
): Title[] {
  const profile = buildGenreProfile(watched);
  const unique = new Map<number, Title>();
  for (const c of candidates) if (!excludeIds.has(c.id)) unique.set(c.id, c);

  return [...unique.values()]
    .map((title) => {
      const sim = similarity(profile, title.genreIds);
      const boost = variant === "genre_rating" ? (title.rating / 10) * 0.5 : 0;
      return { title, score: sim + boost };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.title);
}
