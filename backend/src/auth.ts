import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "./config";
import { prisma } from "./db";
import { HttpError } from "./errors";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const signToken = (userId: string) =>
  jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: "7d" });

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(new HttpError(401, "Sign in to continue"));
  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret) as { sub: string };
    req.userId = payload.sub;
    next();
  } catch {
    next(new HttpError(401, "Your session has expired. Sign in again"));
  }
}

/** Every profile route must check the profile belongs to the signed-in user. */
export async function ownProfile(userId: string | undefined, profileId: string) {
  const profile = await prisma.profile.findFirst({ where: { id: profileId, userId } });
  if (!profile) throw new HttpError(404, "Profile not found");
  return profile;
}
