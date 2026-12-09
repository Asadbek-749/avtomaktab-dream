import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../prisma';
import { parseBody } from '../lib/guard';

const router = express.Router();

const generateToken = (id: string, role: string, branchId?: string | null) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not defined');
  return jwt.sign({ id, role, branchId }, secret, { expiresIn: '30d' });
};

/* ---- Parol tanlashga qarshi oddiy cheklov (xotirada) ---- */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 8;
const fails = new Map<string, { n: number; until: number }>();
const keyOf = (ip: string, login: string) => `${ip}|${login.toLowerCase()}`;
const isLocked = (k: string) => {
  const f = fails.get(k);
  if (!f) return false;
  if (Date.now() > f.until) { fails.delete(k); return false; }
  return f.n >= MAX_FAILS;
};
const addFail = (k: string) => {
  const f = fails.get(k);
  if (!f || Date.now() > f.until) fails.set(k, { n: 1, until: Date.now() + WINDOW_MS });
  else f.n += 1;
};

// Bir xil vaqt sarflash uchun (login topilmasa ham bcrypt ishlaydi)
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

const loginSchema = z.object({
  login: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});

router.post('/login', async (req, res) => {
  try {
    const body = parseBody(loginSchema, req.body, res);
    if (!body) return;
    const k = keyOf(req.ip || 'unknown', body.login);
    if (isLocked(k)) {
      return res.status(429).json({ message: "Juda ko'p urinish. 15 daqiqadan keyin qayta urinib ko'ring." });
    }

    const user = await prisma.user.findUnique({ where: { login: body.login } });
    const ok = await bcrypt.compare(body.password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !ok || user.isDeleted) {
      addFail(k);
      return res.status(401).json({ message: 'Invalid login or password' });
    }
    if (!user.isActive) {
      return res.status(401).json({ message: 'Account is blocked' });
    }
    fails.delete(k);

    res.json({
      id: user.id,
      name: user.name,
      login: user.login,
      role: user.role,
      branchId: user.branchId,
      phone: user.phone,
      carModel: user.carModel,
      carNumber: user.carNumber,
      transmission: user.transmission,
      token: generateToken(user.id, user.role, user.branchId),
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Eslatma: avvalgi ochiq POST /auth/seed olib tashlandi.
// Boshlang'ich superadmin `npx prisma db seed` (prisma/seed.ts) orqali yaratiladi.

export default router;
