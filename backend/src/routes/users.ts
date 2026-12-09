import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../prisma';
import { protect, authorize } from '../middleware/auth';
import { ROLES, branchFilter, forbid, isSuper, notFound, optId, optStr, parseBody, str } from '../lib/guard';

const router = express.Router();

router.use(protect);

const SAFE_SELECT = {
  id: true, name: true, login: true, phone: true, role: true, branchId: true, isActive: true, isDeleted: true,
  carModel: true, carNumber: true, transmission: true, studentPrice: true,
  createdAt: true, updatedAt: true,
} as const;

const loginStr = z.string().trim().min(3).max(50).regex(/^\S+$/, "Loginda bo'sh joy bo'lmasligi kerak");
const password = z.string().min(6, "Parol kamida 6 belgi bo'lishi kerak").max(200);
const priceOpt = z.preprocess(v => (v === '' ? null : v), z.coerce.number().finite().min(0).max(1e10).nullable().optional());

const createSchema = z.object({
  name: str(120).min(1),
  login: loginStr,
  phone: str(30),
  role: z.enum(ROLES),
  branchId: optId,
  password,
  carModel: optStr(80),
  carNumber: optStr(30),
  transmission: optStr(20),
  studentPrice: priceOpt,
});

const updateSchema = z.object({
  name: str(120).min(1).optional(),
  login: loginStr.optional(),
  phone: str(30).optional(),
  role: z.enum(ROLES).optional(),
  branchId: optId,
  password: z.preprocess(v => (v === '' ? undefined : v), password.optional()),
  currentPassword: z.string().max(200).optional(),
  isActive: z.boolean().optional(),
  isDeleted: z.boolean().optional(),
  carModel: optStr(80),
  carNumber: optStr(30),
  transmission: optStr(20),
  studentPrice: priceOpt,
});

const isPrivileged = (role?: string) => role === 'superadmin' || role === 'admin';

router.get('/', async (req: any, res: any) => {
  try {
    const users = await prisma.user.findMany({ where: branchFilter(req.user), select: SAFE_SELECT });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', authorize('superadmin', 'admin'), async (req: any, res: any) => {
  try {
    const body = parseBody(createSchema, req.body, res);
    if (!body) return;
    const me = req.user;

    let branchId = body.branchId || null;
    if (!isSuper(me)) {
      if (isPrivileged(body.role)) {
        return res.status(403).json({ message: 'Admins cannot create superadmins or other admins' });
      }
      if (branchId && branchId !== me.branchId) {
        return res.status(403).json({ message: 'Admins can only create users in their own branch' });
      }
      branchId = me.branchId || null;
    }
    if (body.role !== 'superadmin' && !branchId) {
      return res.status(400).json({ message: 'Filial tanlanishi shart' });
    }
    if (body.role === 'superadmin') branchId = null;
    if (branchId && !(await prisma.branch.findUnique({ where: { id: branchId } }))) {
      return res.status(400).json({ message: 'Filial topilmadi' });
    }

    const exists = await prisma.user.findUnique({ where: { login: body.login } });
    if (exists) return res.status(400).json({ message: 'Login already exists' });

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        name: body.name, login: body.login, phone: body.phone, role: body.role, branchId, passwordHash, isActive: true,
        carModel: body.carModel ?? null, carNumber: body.carNumber ?? null, transmission: body.transmission ?? null,
        studentPrice: body.studentPrice ?? 200000,
      },
      select: SAFE_SELECT,
    });

    res.status(201).json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', async (req: any, res: any) => {
  try {
    const body = parseBody(updateSchema, req.body, res);
    if (!body) return;
    const me = req.user;

    const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return res.status(404).json({ message: 'User not found' });

    const isSelf = me.id === existing.id;
    const superMe = isSuper(me);

    // O'qituvchi va instruktor faqat o'z profilini (ism, telefon, login, parol) tahrirlaydi
    if (!isPrivileged(me.role)) {
      if (!isSelf) return forbid(res);
      for (const k of ['role', 'branchId', 'isActive', 'isDeleted', 'carModel', 'carNumber', 'transmission', 'studentPrice'] as const) {
        delete (body as any)[k];
      }
    }

    if (!superMe && !isSelf) {
      if (isPrivileged(existing.role)) {
        return res.status(403).json({ message: 'Admins cannot edit superadmins or other admins' });
      }
      if (existing.branchId !== me.branchId) {
        return res.status(403).json({ message: 'You can only edit users in your own branch' });
      }
      if (body.role && isPrivileged(body.role)) {
        return res.status(403).json({ message: 'Admins cannot change role to superadmin or admin' });
      }
      if (body.branchId && body.branchId !== me.branchId) {
        return res.status(403).json({ message: 'Admins cannot change branch assignment to another branch' });
      }
    }
    // Superadmin o'zining rolini tushirib, tizimni egasiz qoldirmasin
    if (superMe && isSelf && body.role && body.role !== 'superadmin') {
      return res.status(400).json({ message: "Superadmin o'z rolini o'zgartira olmaydi" });
    }

    const data: any = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.phone !== undefined) data.phone = body.phone;
    if (body.login !== undefined && body.login !== existing.login) {
      const taken = await prisma.user.findUnique({ where: { login: body.login } });
      if (taken) return res.status(400).json({ message: 'Login already exists' });
      data.login = body.login;
    }
    // O'z roli/filiali/holatini faqat superadmin o'zgartira oladi
    if (body.role !== undefined && (!isSelf || superMe)) data.role = body.role;
    if (body.branchId !== undefined && (!isSelf || superMe)) data.branchId = body.branchId || null;
    if (body.isActive !== undefined && !isSelf) data.isActive = body.isActive;
    if (body.isDeleted !== undefined && superMe && !isSelf) data.isDeleted = body.isDeleted;
    if (body.carModel !== undefined) data.carModel = body.carModel;
    if (body.carNumber !== undefined) data.carNumber = body.carNumber;
    if (body.transmission !== undefined) data.transmission = body.transmission;
    if (body.studentPrice !== undefined) data.studentPrice = body.studentPrice;

    if (body.password) {
      // O'z parolini almashtirganda eski parol majburiy
      if (isSelf) {
        if (!body.currentPassword || !(await bcrypt.compare(body.currentPassword, existing.passwordHash))) {
          return res.status(400).json({ message: "Eski parol noto'g'ri kiritildi" });
        }
      }
      data.passwordHash = await bcrypt.hash(body.password, 10);
    }

    const user = await prisma.user.update({ where: { id: existing.id }, data, select: SAFE_SELECT });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', authorize('superadmin', 'admin'), async (req: any, res: any) => {
  try {
    const me = req.user;
    const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return res.status(404).json({ message: 'User not found' });
    if (existing.id === me.id) return res.status(400).json({ message: "O'zingizni arxivlay olmaysiz" });

    if (!isSuper(me)) {
      if (isPrivileged(existing.role)) {
        return res.status(403).json({ message: 'Admins cannot delete superadmins or other admins' });
      }
      if (existing.branchId !== me.branchId) {
        return res.status(403).json({ message: 'You can only delete users in your own branch' });
      }
    } else if (existing.role === 'superadmin') {
      return forbid(res);
    }

    await prisma.user.update({ where: { id: existing.id }, data: { isDeleted: true, isActive: false } });
    res.json({ message: 'User archived (soft deleted)' });
  } catch (error) {
    console.error('SOFT DELETE USER ERROR:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id/hard', authorize('superadmin'), async (req: any, res: any) => {
  try {
    const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return notFound(res, 'Xodim');
    if (existing.role === 'superadmin') {
      return res.status(403).json({ message: 'Cannot hard delete a superadmin' });
    }

    await prisma.user.delete({ where: { id: existing.id } });
    res.json({ message: 'User permanently removed' });
  } catch (error: any) {
    console.error('HARD DELETE USER ERROR:', error);
    const msg = String(error?.message || '');
    if (error?.code === 'P2003' || msg.includes('23001') || msg.includes('23503') || msg.includes('RESTRICT')) {
      return res.status(400).json({ message: "Ushbu xodimga tegishli ba'zi ma'lumotlar o'chib ketishidan himoyalangan (masalan, o'quvchilar yoki to'lovlar yaratgan bo'lishi mumkin). Hard delete amalga oshmadi." });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
