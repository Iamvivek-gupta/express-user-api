import { User } from "./types";

type CacheEntry = {
  value: User;
  expiresAt: number;
};

export class LRUCache {
  private capacity: number;
  private ttlMs: number;
  private map: Map<number, CacheEntry>;
  private hits = 0;
  private misses = 0;
  private cleanupIntervalMs: number;
  private cleaner?: NodeJS.Timeout;

  constructor(capacity = 1000, ttlSeconds = 60, cleanupIntervalSeconds = 10) {
    this.capacity = capacity;
    this.ttlMs = ttlSeconds * 1000;
    this.map = new Map();
    this.cleanupIntervalMs = cleanupIntervalSeconds * 1000;
    this.startCleaner();
  }

  private startCleaner() {
    this.stopCleaner();
    this.cleaner = setInterval(() => this.cleanup(), this.cleanupIntervalMs);
  }

  private stopCleaner() {
    if (this.cleaner) {
      clearInterval(this.cleaner);
      this.cleaner = undefined;
    }
  }

  public getStats() {
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.map.size
    };
  }

  public set(key: number, value: User) {
    const now = Date.now();
    const entry: CacheEntry = { value, expiresAt: now + this.ttlMs };

    if (this.map.has(key)) {
      this.map.delete(key); // refresh position
    }

    this.map.set(key, entry);

    if (this.map.size > this.capacity) {
      const iter = this.map.keys().next();
      if (!iter.done) {
        this.map.delete(iter.value); // guaranteed number
      }
    }
  }


  public get(key: number): User | undefined {
    const entry = this.map.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      this.misses++;
      return undefined;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    this.hits++;
    return entry.value;
  }

  public has(key: number) {
    return this.get(key) !== undefined;
  }

  public deleteAll() {
    this.map.clear();
  }

  private cleanup() {
    const now = Date.now();
    const keysToDelete: number[] = [];
    for (const [k, v] of this.map.entries()) {
      if (v.expiresAt <= now) keysToDelete.push(k);
    }
    for (const k of keysToDelete) this.map.delete(k);
  }

  public close() {
    this.stopCleaner();
  }
}
