import type { Profile, Snapshot, Title } from "./types";
const API_URL = import.meta.env.VITE_API_URL ?? "";

let token: string | null = localStorage.getItem("token");

export function setToken(next: string | null) {
  token = next;
  if (next) localStorage.setItem("token", next);
  else localStorage.removeItem("token");
}
export const hasToken = () => token !== null;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) setToken(null);
    throw new ApiError(res.status, body.error ?? "Request failed");
  }
  return body as T;
}

const json = (method: string, data?: unknown): RequestInit => ({
  method,
  body: data === undefined ? undefined : JSON.stringify(data),
});

export interface ListItem extends Snapshot { tmdbId: number }
export interface HistoryItem extends ListItem { progress: number }

export const api = {
  register: (email: string, password: string) =>
    request<{ token: string }>("/auth/register", json("POST", { email, password })),
  login: (email: string, password: string) =>
    request<{ token: string }>("/auth/login", json("POST", { email, password })),

  profiles: () => request<{ items: Profile[] }>("/profiles"),
  createProfile: (name: string) => request<Profile>("/profiles", json("POST", { name })),

  trending: () => request<{ items: Title[] }>("/titles/trending"),
  search: (q: string) => request<{ items: Title[] }>(`/titles/search?q=${encodeURIComponent(q)}`),
  details: (id: number) => request<Title>(`/titles/${id}`),

  list: (p: string) => request<{ items: ListItem[] }>(`/profiles/${p}/list`),
  addToList: (p: string, id: number, s: Snapshot) => request(`/profiles/${p}/list/${id}`, json("PUT", s)),
  removeFromList: (p: string, id: number) => request<void>(`/profiles/${p}/list/${id}`, json("DELETE")),

  history: (p: string) => request<{ items: HistoryItem[]; nextCursor: string | null }>(`/profiles/${p}/history`),
  saveProgress: (p: string, id: number, s: Snapshot, progress: number) =>
    request(`/profiles/${p}/history/${id}`, json("PUT", { ...s, progress })),

  recommendations: (p: string) =>
    request<{ variant: string; items: Title[] }>(`/profiles/${p}/recommendations`),
};
