import { createHash } from "node:crypto";
import type { Variant } from "./recommend/contentBased";

/**
 * Deterministic bucketing: the same profile always gets the same variant,
 * with no storage needed. Log the assignment to analyse results later.
 */
export function recommendationVariant(profileId: string): Variant {
  const byte = createHash("sha1").update(`rec-v1:${profileId}`).digest()[0];
  return byte % 2 === 0 ? "genre" : "genre_rating";
}
