import { Router } from "express";
import { z } from "zod";
import { ownProfile } from "../auth";
import { prisma } from "../db";
import { HttpError, wrap } from "../errors";
import { recommendationVariant } from "../flags";
import { logger } from "../logger";
import { recommend, buildGenreProfile, topGenres } from "../recommend/contentBased";
import * as tmdb from "../tmdb";

export const profilesRouter = Router();

const MAX_PROFILES = 5;

const snapshot = z.object({
  title: z.string().min(1).max(300),
  posterPath: z.string().max(200).nullable(),
  genreIds: z.array(z.number().int()).max(20),
});

const tmdbId = z.coerce.number().int().positive();

// ---------- profiles ----------

profilesRouter.get(
  "/",
  wrap(async (req, res) => {
    const items = await prisma.profile.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: "asc" },
    });
    res.json({ items });
  }),
);

profilesRouter.post(
  "/",
  wrap(async (req, res) => {
    const { name } = z.object({ name: z.string().trim().min(1).max(20) }).parse(req.body);
    const count = await prisma.profile.count({ where: { userId: req.userId } });
    if (count >= MAX_PROFILES) throw new HttpError(409, `You can have up to ${MAX_PROFILES} profiles`);
    res.status(201).json(await prisma.profile.create({ data: { name, userId: req.userId! } }));
  }),
);

// ---------- My List ----------

profilesRouter.get(
  "/:profileId/list",
  wrap(async (req, res) => {
    await ownProfile(req.userId, req.params.profileId);
    const items = await prisma.listItem.findMany({
      where: { profileId: req.params.profileId },
      orderBy: { addedAt: "desc" },
    });
    res.json({ items });
  }),
);

profilesRouter.put(
  "/:profileId/list/:tmdbId",
  wrap(async (req, res) => {
    await ownProfile(req.userId, req.params.profileId);
    const data = snapshot.parse(req.body);
    const id = tmdbId.parse(req.params.tmdbId);
    const item = await prisma.listItem.upsert({
      where: { profileId_tmdbId: { profileId: req.params.profileId, tmdbId: id } },
      create: { profileId: req.params.profileId, tmdbId: id, ...data },
      update: data,
    });
    res.json(item);
  }),
);

profilesRouter.delete(
  "/:profileId/list/:tmdbId",
  wrap(async (req, res) => {
    await ownProfile(req.userId, req.params.profileId);
    await prisma.listItem.deleteMany({
      where: { profileId: req.params.profileId, tmdbId: tmdbId.parse(req.params.tmdbId) },
    });
    res.status(204).end();
  }),
);

// ---------- Watch history (cursor-paginated) ----------

profilesRouter.get(
  "/:profileId/history",
  wrap(async (req, res) => {
    await ownProfile(req.userId, req.params.profileId);
    const { cursor, limit } = z
      .object({
        cursor: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      })
      .parse(req.query);

    const rows = await prisma.watchEntry.findMany({
      where: { profileId: req.params.profileId },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: limit + 1, // fetch one extra to know if there's another page
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const items = rows.slice(0, limit);
    res.json({ items, nextCursor: rows.length > limit ? items[items.length - 1].id : null });
  }),
);

profilesRouter.put(
  "/:profileId/history/:tmdbId",
  wrap(async (req, res) => {
    await ownProfile(req.userId, req.params.profileId);
    const data = snapshot.extend({ progress: z.number().int().min(0).max(100) }).parse(req.body);
    const id = tmdbId.parse(req.params.tmdbId);
    const entry = await prisma.watchEntry.upsert({
      where: { profileId_tmdbId: { profileId: req.params.profileId, tmdbId: id } },
      create: { profileId: req.params.profileId, tmdbId: id, ...data },
      update: data,
    });
    res.json(entry);
  }),
);

// ---------- Recommendations ----------

profilesRouter.get(
  "/:profileId/recommendations",
  wrap(async (req, res) => {
    const profileId = req.params.profileId;
    await ownProfile(req.userId, profileId);

    const [history, list] = await Promise.all([
      prisma.watchEntry.findMany({ where: { profileId }, orderBy: { updatedAt: "desc" }, take: 50 }),
      prisma.listItem.findMany({ where: { profileId }, take: 50 }),
    ]);

    const watched = [
      ...history.map((h) => ({ genreIds: h.genreIds, weight: h.progress >= 90 ? 2 : 1 })),
      ...list.map((l) => ({ genreIds: l.genreIds, weight: 1 })),
    ];

    // Cold start: nothing to learn from yet, so show what's popular.
    if (watched.length === 0) {
      return res.json({ variant: "cold_start", items: (await tmdb.trending()).slice(0, 20) });
    }

    const variant = recommendationVariant(profileId);
    const genres = topGenres(buildGenreProfile(watched), 3);
    const pools = await Promise.all(genres.map((g) => tmdb.byGenre(g)));

    const seen = new Set([...history.map((h) => h.tmdbId), ...list.map((l) => l.tmdbId)]);
    const items = recommend(watched, pools.flat(), variant, seen);

    // Exposure log: join this with later watch events to compare variants.
    logger.info({ event: "recommendation_exposure", profileId, variant, count: items.length });
    res.json({ variant, items });
  }),
);
