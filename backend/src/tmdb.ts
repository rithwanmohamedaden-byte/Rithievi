import { cached } from "./cache";
import { config } from "./config";
import { HttpError } from "./errors";

export interface Title {
  id: number;
  title: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  year: number | null;
  rating: number; // 0-10
  genreIds: number[];
}

interface RawMovie {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  vote_average: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
}

const BASE = "https://api.themoviedb.org/3";

function normalise(m: RawMovie): Title {
  return {
    id: m.id,
    title: m.title,
    overview: m.overview,
    posterPath: m.poster_path,
    backdropPath: m.backdrop_path,
    year: m.release_date ? Number(m.release_date.slice(0, 4)) || null : null,
    rating: Math.round(m.vote_average * 10) / 10,
    genreIds: m.genre_ids ?? m.genres?.map((g) => g.id) ?? [],
  };
}

async function tmdb<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  if (!config.tmdbKey) throw new HttpError(503, "TMDB_API_KEY is not configured on the server");
  const url = new URL(BASE + path);
  url.searchParams.set("api_key", config.tmdbKey);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url);
  if (res.status === 404) throw new HttpError(404, "Title not found");
  if (!res.ok) throw new HttpError(502, "The movie database is unavailable right now");
  return (await res.json()) as T;
}

const HOUR = 3600;

export const trending = () =>
  cached("tmdb:trending", HOUR, async () => {
    const data = await tmdb<{ results: RawMovie[] }>("/trending/movie/week");
    return data.results.map(normalise);
  });

export const search = (query: string, page = 1) =>
  cached(`tmdb:search:${query.toLowerCase()}:${page}`, HOUR, async () => {
    const data = await tmdb<{ results: RawMovie[]; total_pages: number }>("/search/movie", { query, page });
    return { items: data.results.map(normalise), totalPages: data.total_pages };
  });

export const details = (id: number) =>
  cached(`tmdb:title:${id}`, 24 * HOUR, async () => normalise(await tmdb<RawMovie>(`/movie/${id}`)));

export const byGenre = (genreId: number) =>
  cached(`tmdb:genre:${genreId}`, 6 * HOUR, async () => {
    const data = await tmdb<{ results: RawMovie[] }>("/discover/movie", {
      with_genres: genreId,
      sort_by: "popularity.desc",
      "vote_count.gte": 200,
    });
    return data.results.map(normalise);
  });
