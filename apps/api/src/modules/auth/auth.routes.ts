import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { AppError } from '../../middleware/error.middleware';

export const authRouter = Router();

const registerSchema = z.object({
  organizationName: z.string().min(2),
  trn: z.string().optional(),
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function signToken(user: { id: string; organizationId: string; email: string; role: UserRole }) {
  return jwt.sign(
    {
      userId: user.id,
      organizationId: user.organizationId,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

authRouter.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const { organizationName, trn, fullName, email, password } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError('Email is already registered', 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: { name: organizationName, trn, currency: 'AED', vatRate: 5.0 },
      });
      const user = await tx.user.create({
        data: {
          organizationId: org.id,
          email,
          passwordHash,
          fullName,
          role: UserRole.ADMIN,
        },
      });
      return { org, user };
    });

    const token = signToken(result.user);
    res.status(201).json({
      token,
      user: {
        id: result.user.id,
        fullName: result.user.fullName,
        email: result.user.email,
        role: result.user.role,
        organization: { id: result.org.id, name: result.org.name, trn: result.org.trn },
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });
    if (!user || !user.isActive) {
      throw new AppError('Invalid email or password', 401);
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401);
    }

    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        organization: {
          id: user.organization.id,
          name: user.organization.name,
          trn: user.organization.trn,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// One-click demo login for recruiters reviewing the live portfolio app
authRouter.post('/demo', async (_req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { email: 'admin@freightflow.ae' },
      include: { organization: true },
    });
    if (!user) {
      throw new AppError('Demo account not seeded yet. Run npm run db:seed.', 404);
    }

    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        organization: {
          id: user.organization.id,
          name: user.organization.name,
          trn: user.organization.trn,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        organization: { select: { id: true, name: true, trn: true, currency: true, vatRate: true } },
      },
    });
    if (!user) throw new AppError('User not found', 404);
    res.json(user);
  } catch (err) {
    next(err);
  }
});
