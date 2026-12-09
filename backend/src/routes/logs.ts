import express from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { protect, authorize } from '../middleware/auth';
import { branchFilter, parseBody } from '../lib/guard';

const router = express.Router();

router.use(protect);

router.get('/', authorize('superadmin', 'admin'), async (req: any, res) => {
  try {
    const logs = await prisma.activityLog.findMany({
      where: branchFilter(req.user),
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

const logSchema = z.object({
  action: z.string().trim().min(1).max(60),
  details: z.string().trim().max(1000).nullable().optional(),
});

router.post('/', async (req: any, res) => {
  try {
    const body = parseBody(logSchema, req.body, res);
    if (!body) return;
    // Kim, qaysi filialdan — faqat serverdagi ma'lumotdan olinadi (soxtalashtirib bo'lmaydi)
    const me = await prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true } });
    const log = await prisma.activityLog.create({
      data: {
        action: body.action,
        details: body.details ?? null,
        userId: req.user.id,
        userName: me?.name || "Noma'lum xodim",
        branchId: req.user.branchId || null,
      },
    });
    res.status(201).json(log);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
