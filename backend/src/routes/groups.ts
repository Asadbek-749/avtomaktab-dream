import express from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { protect, authorize } from '../middleware/auth';
import { branchFilter, canAccessBranch, forbid, id, notFound, optId, parseBody, resolveBranch, str } from '../lib/guard';

const router = express.Router();

router.use(protect);

const nullableDate = z.preprocess(v => (v === '' ? null : v), z.union([z.string(), z.date()]).nullable().optional())
  .refine(v => v == null || !Number.isNaN(new Date(v as any).getTime()), "Sana noto'g'ri");

const createSchema = z.object({
  name: str(120).min(1),
  teacherId: id,
  branchId: optId,
  status: z.enum(['active', 'completed']).optional(),
  schedule: z.array(z.any()).max(50).default([]),
});
const updateSchema = z.object({
  name: str(120).min(1).optional(),
  teacherId: id.optional(),
  branchId: optId,
  status: z.enum(['active', 'completed']).optional(),
  schedule: z.array(z.any()).max(50).optional(),
  completedAt: nullableDate,
});

/** O'qituvchi shu filialdagi haqiqiy o'qituvchi ekanini tekshiradi */
const teacherOk = async (teacherId: string, branchId: string) => {
  const t = await prisma.user.findUnique({ where: { id: teacherId }, select: { role: true, branchId: true } });
  return !!t && t.role === 'teacher' && t.branchId === branchId;
};

router.get('/', async (req: any, res: any) => {
  try {
    const groups = await prisma.group.findMany({ where: branchFilter(req.user) });
    res.json(groups);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', authorize('superadmin', 'admin'), async (req: any, res) => {
  try {
    const body = parseBody(createSchema, req.body, res);
    if (!body) return;
    const branchId = resolveBranch(req.user, body.branchId);
    if (!branchId) return res.status(400).json({ message: 'Filial tanlanishi shart' });
    if (!(await teacherOk(body.teacherId, branchId))) {
      return res.status(400).json({ message: "O'qituvchi bu filialga tegishli emas" });
    }

    const group = await prisma.group.create({
      data: { name: body.name, teacherId: body.teacherId, branchId, status: body.status || 'active', schedule: body.schedule },
    });
    res.status(201).json(group);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', authorize('superadmin', 'admin'), async (req: any, res) => {
  try {
    const body = parseBody(updateSchema, req.body, res);
    if (!body) return;
    const existing = await prisma.group.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return notFound(res, 'Guruh');
    if (!canAccessBranch(req.user, existing.branchId)) return forbid(res);

    const branchId = req.user.role === 'superadmin' && body.branchId ? body.branchId : existing.branchId;
    const teacherId = body.teacherId ?? existing.teacherId;
    if ((body.teacherId || branchId !== existing.branchId) && !(await teacherOk(teacherId, branchId))) {
      return res.status(400).json({ message: "O'qituvchi bu filialga tegishli emas" });
    }

    const data: any = { branchId, teacherId };
    if (body.name !== undefined) data.name = body.name;
    if (body.status !== undefined) data.status = body.status;
    if (body.schedule !== undefined) data.schedule = body.schedule;
    if (body.completedAt !== undefined) data.completedAt = body.completedAt ? new Date(body.completedAt as any) : null;

    const group = await prisma.group.update({ where: { id: existing.id }, data });
    res.json(group);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
