import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { signToken } from "../auth";
import { prisma } from "../db";
import { HttpError, wrap } from "../errors";

const credentials = z.object({
  email: z.string().email().max(254).transform((e) => e.toLowerCase()),
  password: z.string().min(8, "Use at least 8 characters").max(128),
});

export const authRouter = Router();

authRouter.post(
  "/register",
  wrap(async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    if (await prisma.user.findUnique({ where: { email } })) {
      throw new HttpError(409, "An account with this email already exists");
    }
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 12),
        profiles: { create: { name: email.split("@")[0].slice(0, 20) } },
      },
    });
    res.status(201).json({ token: signToken(user.id) });
  }),
);

authRouter.post(
  "/login",
  wrap(async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    // Same message for both failures so we don't reveal which emails exist.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new HttpError(401, "Email or password is incorrect");
    }
    res.json({ token: signToken(user.id) });
  }),
);
