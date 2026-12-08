import Redis from "ioredis";
import { config } from "./config";
import { logger } from "./logger";

interface Cache {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

/** In-memory fallback so the app runs without Redis (dev and tests). */
class MemoryCache implements Cache {
  private store = new Map<string, { value: string; expires: number }>();
  async get(key: string) {
    const hit = this.store.get(key);
    if (!hit) return null;
    if (hit.expires < Date.now()) {
      this.store.delete(key);
      return null;
    }
    return hit.value;
  }
  async set(key: string, value: string, ttlSeconds: number) {
    this.store.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
  }
}

class RedisCache implements Cache {
  private client: Redis;
  constructor(url: string) {
    this.client = new Redis(url, { maxRetriesPerRequest: 2, lazyConnect: false });
    this.client.on("error", (err) => logger.warn({ err }, "redis error"));
  }
  async get(key: string) {
    try {
      return await this.client.get(key);
    } catch {
      return null; // fail open: a cache outage should never take the API down
    }
  }
  async set(key: string, value: string, ttlSeconds: number) {
    try {
      await this.client.set(key, value, "EX", ttlSeconds);
    } catch {
      /* ignore */
    }
  }
}

const cache: Cache = config.redisUrl ? new RedisCache(config.redisUrl) : new MemoryCache();

/** Cache-aside: return the cached value, or compute, store, and return it. */
export async function cached<T>(key: string, ttlSeconds: number, compute: () => Promise<T>): Promise<T> {
  const hit = await cache.get(key);
  if (hit) return JSON.parse(hit) as T;
  const value = await compute();
  await cache.set(key, JSON.stringify(value), ttlSeconds);
  return value;
}
