import express from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { protect, authorize } from '../middleware/auth';
import { isSuper, notFound, parseBody, str } from '../lib/guard';

const router = express.Router();

router.use(protect);

const createSchema = z.object({ name: str(120).min(1), address: str(300) });
const updateSchema = z.object({ name: str(120).min(1).optional(), address: str(300).optional(), isDeleted: z.boolean().optional() });

router.get('/', async (req: any, res) => {
  try {
    // Superadmin barcha filiallarni, qolganlar faqat o'z filialini ko'radi
    const where = isSuper(req.user) ? {} : { id: req.user.branchId || '__no_branch__' };
    const branches = await prisma.branch.findMany({ where });
    res.json(branches);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', authorize('superadmin'), async (req, res) => {
  try {
    const body = parseBody(createSchema, req.body, res);
    if (!body) return;
    const branch = await prisma.branch.create({ data: body });
    res.status(201).json(branch);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', authorize('superadmin'), async (req, res) => {
  try {
    const body = parseBody(updateSchema, req.body, res);
    if (!body) return;
    const exists = await prisma.branch.findUnique({ where: { id: String(req.params.id) } });
    if (!exists) return notFound(res, 'Filial');
    const branch = await prisma.branch.update({ where: { id: exists.id }, data: body });
    res.json(branch);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', authorize('superadmin'), async (req, res) => {
  try {
    const exists = await prisma.branch.findUnique({ where: { id: String(req.params.id) } });
    if (!exists) return notFound(res, 'Filial');
    await prisma.branch.update({ where: { id: exists.id }, data: { isDeleted: true } });
    res.json({ message: 'Branch archived (soft deleted)' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id/hard', authorize('superadmin'), async (req, res) => {
  try {
    const exists = await prisma.branch.findUnique({ where: { id: String(req.params.id) } });
    if (!exists) return notFound(res, 'Filial');
    await prisma.branch.delete({ where: { id: exists.id } });
    res.json({ message: 'Branch permanently removed' });
  } catch (error: any) {
    console.error('HARD DELETE BRANCH ERROR:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
