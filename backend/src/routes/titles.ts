import { Router } from "express";
import { z } from "zod";
import * as tmdb from "../tmdb";
import { wrap } from "../errors";

export const titlesRouter = Router();

titlesRouter.get(
  "/trending",
  wrap(async (_req, res) => {
    res.json({ items: await tmdb.trending() });
  }),
);

titlesRouter.get(
  "/search",
  wrap(async (req, res) => {
    const { q, page } = z
      .object({ q: z.string().trim().min(1).max(100), page: z.coerce.number().int().min(1).max(50).default(1) })
      .parse(req.query);
    res.json(await tmdb.search(q, page));
  }),
);

titlesRouter.get(
  "/:id",
  wrap(async (req, res) => {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    res.json(await tmdb.details(id));
  }),
);
