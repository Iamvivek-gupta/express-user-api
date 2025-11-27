import express, { Request, Response } from "express";
import cors from "cors";
import bodyParser from "body-parser";
import { User } from "./types";
import { LRUCache } from "./lruCache";
import { AsyncQueue } from "./asyncQueue";
import { rateLimiter } from "./rateLimiter";

const mockUsers: Record<number, User> = {
  1: { id: 1, name: "John Doe", email: "john@example.com" },
  2: { id: 2, name: "Jane Smith", email: "jane@example.com" },
  3: { id: 3, name: "Alice Johnson", email: "alice@example.com" }
};

const app = express();
app.use(cors());
app.use(bodyParser.json());

const cache = new LRUCache(1000, 60, 10);
const queue = new AsyncQueue(3, mockUsers);
const inFlight = new Map<number, Promise<User | null>>();

let totalRequests = 0;
let totalLatencyMs = 0;

function recordLatency(ms: number) {
  totalRequests++;
  totalLatencyMs += ms;
}

app.use(rateLimiter({ maxPerMinute: 10, burstLimitIn10s: 5 }));

app.get("/users/:id", async (req: Request, res: Response) => {
  const start = Date.now();
  const id = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid user id" });

  const cached = cache.get(id);
  if (cached) {
    recordLatency(Date.now() - start);
    return res.json({ source: "cache", user: cached });
  }

  let promise = inFlight.get(id);
  if (!promise) {
    promise = queue.enqueue(id);
    inFlight.set(id, promise);
    promise.then((user) => {
      inFlight.delete(id);
      if (user && !cache.has(id)) {
        cache.set(id, user);
      }
    }).catch(() => inFlight.delete(id));
  }

  try {
    const user = await promise;
    const latency = Date.now() - start;
    recordLatency(latency);
    if (!user) {
      return res.status(404).json({ error: `User with id ${id} not found` });
    }
    return res.json({ source: "db", user });
  } catch (err) {
    const latency = Date.now() - start;
    recordLatency(latency);
    return res.status(500).json({ error: "Internal error fetching user" });
  }
});

app.post("/users", (req: Request, res: Response) => {
  const body = req.body;
  if (!body || !body.name || !body.email) {
    return res.status(400).json({ error: "Missing name or email in body" });
  }
  const newId = Math.max(0, ...Object.keys(mockUsers).map((k) => Number(k))) + 1;
  const user: User = { id: newId, name: String(body.name), email: String(body.email) };
  queue.addUser(user);
  cache.set(user.id, user);
  res.status(201).json({ message: "User created", user });
});

app.delete("/cache", (req: Request, res: Response) => {
  cache.deleteAll();
  res.json({ message: "Cache cleared" });
});

app.get("/cache-status", (req: Request, res: Response) => {
  const stats = cache.getStats();
  const avgResponseTime = totalRequests === 0 ? 0 : totalLatencyMs / totalRequests;
  res.json({ cache: stats, avgResponseTimeMs: avgResponseTime });
});

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
  console.log(`Try GET http://localhost:${PORT}/users/1`);
});
