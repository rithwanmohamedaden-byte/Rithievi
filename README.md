# Rithievi

A small streaming platform: multiple profiles per account, browse and search, My List,
resumable watch progress, and personalized recommendations with a built-in A/B test.

Built to explore the engineering problems behind a streaming product at small scale:
caching, rate limiting, cursor pagination, recommendation ranking, and experimentation.

<!-- Add a screenshot or GIF here: docs/screenshot.png -->

## Architecture

```mermaid
flowchart LR
  Browser["React + Vite (TypeScript)"] -->|REST + JWT| API["Express API"]
  API --> PG[("PostgreSQL<br/>users, profiles, history, list")]
  API --> Redis[("Redis<br/>TMDB + genre-pool cache")]
  API -->|cache miss| TMDB["TMDB API"]
```

| Concern | Choice | Why |
| --- | --- | --- |
| API | Express + Zod | Small surface area; every request body and query is validated |
| Data | PostgreSQL + Prisma | Relational fit (accounts, profiles, per-profile history) and typed queries |
| Cache | Redis, memory fallback | Cache-aside for TMDB. Fails open, so a Redis outage never takes the API down |
| Auth | JWT (7 days) + bcrypt | Stateless and simple. See limitations for the tradeoffs |
| Recs | Content-based, genre cosine similarity | Works from day one with no other users' data |
| Experiments | Deterministic hash bucketing | No storage needed, and a profile always sees the same variant |

## Run it

You need Node 20+, Docker, and a free [TMDB API key](https://www.themoviedb.org/settings/api) (v3 "API Key").

**Everything in Docker (API, Postgres, Redis):**

```bash
export TMDB_API_KEY=your-key
docker compose up --build
cd frontend && npm install && npm run dev   # http://localhost:5173
```

**API locally with hot reload:**

```bash
docker compose up db redis -d
cd backend
cp .env.example .env        # add your TMDB key
npm install
npx prisma db push          # creates the tables
npm run dev
```

**Checks:**

```bash
cd backend && npm run lint && npm test
cd frontend && npm run build
```

## API

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | Rate limited to 20 per 15 min |
| GET | `/api/titles/trending`, `/search?q=`, `/:id` | Cached |
| GET, POST | `/api/profiles` | Max 5 per account |
| GET | `/api/profiles/:id/list` | |
| PUT, DELETE | `/api/profiles/:id/list/:tmdbId` | |
| GET | `/api/profiles/:id/history?cursor=&limit=` | Cursor-paginated |
| PUT | `/api/profiles/:id/history/:tmdbId` | Saves progress (0 to 100) |
| GET | `/api/profiles/:id/recommendations` | Returns the assigned variant |
| GET | `/health` | Liveness probe |

## Design decisions and tradeoffs

**Recommendations.** Each profile gets a genre-weight vector from its history (finished
titles count double) and My List. Candidates come from TMDB's top titles in the profile's three
strongest genres, are scored by cosine similarity, and already-seen titles are removed.
Content-based filtering needs no other users, which suits a new product. The cost is
that it can't discover taste that crosses genres. Collaborative filtering (for example matrix
factorization on MovieLens) would fix that once there is enough interaction data.

**A/B test.** `recommendationVariant(profileId)` hashes the profile id into variant A
(genre only) or B (genre plus a rating boost). Every recommendation response logs a
`recommendation_exposure` event. Joining exposures with later watch events gives a
click-through comparison. Missing for a real experiment: a sample-size calculation and a
significance test.

**Caching.** TMDB responses use cache-aside with TTLs by volatility: 1 hour for trending and
search, 24 hours for title details. TTL expiry is enough because the data is read-only to us.
User data (list, history) is never cached, so there is no invalidation problem.

**Pagination.** History uses cursor pagination on a stable `(updatedAt, id)` order. Offset
pagination would skip or repeat rows as new progress is saved while someone scrolls.

**Snapshotted metadata.** List and history rows store title, poster, and genres. That avoids a
TMDB call per row and keeps recommendations fast, but the data can go stale if TMDB changes it.

## Known limitations and what I'd do next

- **Rate limiting is per process.** With several API instances each keeps its own counter. Fix: a Redis-backed store.
- **JWT in localStorage.** Simple, but exposed to XSS and not revocable. Fix: short-lived access tokens with an httpOnly refresh cookie.
- **No real player.** "Play" advances progress by 25% as a stand-in. Fix: an HTML5 player reporting progress on an interval.
- **Recommendations are computed per request.** At scale, precompute them in a background job and cache per profile.
- **Schema is applied with `db push`.** Commit Prisma migrations and use `migrate deploy` in production.
- **Tests cover the ranking logic and API edges, not DB-backed flows.** Next: integration tests against a Postgres service container in CI.

## Data

Movie data and images come from [TMDB](https://www.themoviedb.org/). This product uses the
TMDB API but is not endorsed or certified by TMDB.
