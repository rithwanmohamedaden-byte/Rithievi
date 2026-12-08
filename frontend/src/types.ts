export interface Title {
  id: number;
  title: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  year: number | null;
  rating: number;
  genreIds: number[];
}

export interface Profile {
  id: string;
  name: string;
}

/** What a card needs. Titles, list items and history entries all map to this. */
export interface CardData {
  id: number;
  title: string;
  posterPath: string | null;
  genreIds: number[];
  progress?: number;
}

export interface Snapshot {
  title: string;
  posterPath: string | null;
  genreIds: number[];
}
