import { describe, expect, it } from "vitest";
import { recommendationVariant } from "../src/flags";
import { recommend } from "../src/recommend/contentBased";
import type { Title } from "../src/tmdb";

const t = (id: number, genreIds: number[], rating = 7): Title => ({
  id,
  title: `Title ${id}`,
  overview: "",
  posterPath: null,
  backdropPath: null,
  year: 2020,
  rating,
  genreIds,
});

const ACTION = 28;
const ADVENTURE = 12;
const COMEDY = 35;

describe("recommend()", () => {
  const watched = [{ genreIds: [ACTION, ADVENTURE] }, { genreIds: [ACTION] }];

  it("ranks titles matching watched genres above unrelated ones", () => {
    const result = recommend(watched, [t(1, [COMEDY]), t(2, [ACTION, ADVENTURE]), t(3, [ACTION])], "genre");
    expect(result.map((r) => r.id)[0]).toBe(2);
    expect(result.map((r) => r.id).at(-1)).toBe(1);
  });

  it("excludes titles the profile has already seen", () => {
    const result = recommend(watched, [t(1, [ACTION]), t(2, [ACTION])], "genre", new Set([1]));
    expect(result.map((r) => r.id)).toEqual([2]);
  });

  it("de-duplicates candidates that appear in several genre pools", () => {
    const result = recommend(watched, [t(1, [ACTION]), t(1, [ACTION])], "genre");
    expect(result).toHaveLength(1);
  });

  it("respects the limit", () => {
    const many = Array.from({ length: 30 }, (_, i) => t(i + 1, [ACTION]));
    expect(recommend(watched, many, "genre", new Set(), 5)).toHaveLength(5);
  });

  it("rating variant lifts a highly rated title among equal genre matches", () => {
    const result = recommend(watched, [t(1, [ACTION], 5), t(2, [ACTION], 9)], "genre_rating");
    expect(result[0].id).toBe(2);
  });
});

describe("recommendationVariant()", () => {
  it("is deterministic for a given profile", () => {
    expect(recommendationVariant("profile-1")).toBe(recommendationVariant("profile-1"));
  });

  it("splits profiles across both variants", () => {
    const variants = new Set(Array.from({ length: 50 }, (_, i) => recommendationVariant(`p-${i}`)));
    expect(variants.size).toBe(2);
  });
});
