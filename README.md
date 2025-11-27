# Express User API (TypeScript) — LRU Cache + Rate Limiting + Async Queue

## Overview
This Express application demonstrates:
- TypeScript-based Express server
- LRU in-memory cache with TTL 60s and background cleanup
- Cache statistics (hits, misses, size)
- Concurrent-request coalescing for identical IDs
- Async queue to simulate DB calls (200ms) with worker concurrency
- Rate limiting: 10 requests/min and burst limit 5 requests per 10 seconds
- Endpoints for user retrieval, creation, cache management, and cache status

## Setup
1. Install dependencies:
```bash
npm install
```

2. Run development server:
```bash
npm run dev
```

3. Or build and run:
```bash
npm run build
npm start
```

Server default: `http://localhost:3000`

## Endpoints
- `GET /users/:id`  
  - Gets user by ID. Returns `{ source: 'cache'|'db', user }`

- `POST /users`  
  - Body: `{ name: string, email: string }`

- `DELETE /cache`  
  - Clears the cache.

- `GET /cache-status`  
  - Returns `{ cache: { hits, misses, size }, avgResponseTimeMs }`

## Notes
See `src/` for implementation details.
