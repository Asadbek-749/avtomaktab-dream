import express from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { authorize, protect } from '../middleware/auth';
import { canAccessBranch, forbid, id, isSuper, notFound, optId, parseBody, str } from '../lib/guard';

const router = express.Router();

router.use(protect);

const createSchema = z.object({ name: str(120).min(1), instructorId: id, branchId: optId });
const updateSchema = z.object({ name: str(120).min(1).optional(), status: z.enum(['active', 'completed']).optional() });

// Amaliyot guruhlari: superadmin — hammasi (yoki ?branchId), admin — o'z filiali, instruktor — o'ziniki
router.get('/', authorize('superadmin', 'admin', 'instructor'), async (req: any, res) => {
  try {
    const { branchId, instructorId } = req.query;
    const user = req.user;

    const where: any = {};
    if (!isSuper(user)) where.branchId = user.branchId || '__no_branch__';
    else if (branchId) where.branchId = String(branchId);
    if (instructorId) where.instructorId = String(instructorId);
    if (user.role === 'instructor') where.instructorId = user.id;

    const practiceGroups = await prisma.practiceGroup.findMany({
      where,
      include: { instructor: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    res.json(practiceGroups);
  } catch (error) {
    console.error('Error fetching practice groups:', error);
    res.status(500).json({ error: 'Failed to fetch practice groups' });
  }
});

router.post('/', authorize('superadmin', 'admin'), async (req: any, res) => {
  try {
    const body = parseBody(createSchema, req.body, res);
    if (!body) return;

    // Filial har doim instruktorning o'z filialidan olinadi
    const instructor = await prisma.user.findUnique({ where: { id: body.instructorId }, select: { role: true, branchId: true } });
    if (!instructor || instructor.role !== 'instructor' || !instructor.branchId) {
      return res.status(400).json({ error: 'Instruktor topilmadi' });
    }
    if (!canAccessBranch(req.user, instructor.branchId)) return forbid(res);
    if (body.branchId && body.branchId !== instructor.branchId) {
      return res.status(400).json({ error: 'Instruktor boshqa filialga tegishli' });
    }

    const group = await prisma.practiceGroup.create({
      data: { name: body.name, instructorId: body.instructorId, branchId: instructor.branchId },
    });

    res.status(201).json(group);
  } catch (error) {
    console.error('Error creating practice group:', error);
    res.status(500).json({ error: 'Failed to create practice group' });
  }
});

router.put('/:id', authorize('superadmin', 'admin'), async (req: any, res) => {
  try {
    const body = parseBody(updateSchema, req.body, res);
    if (!body) return;
    const existing = await prisma.practiceGroup.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return notFound(res, 'Amaliyot guruhi');
    if (!canAccessBranch(req.user, existing.branchId)) return forbid(res);

    const data: any = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.status !== undefined) {
      data.status = body.status;
      data.completedAt = body.status === 'completed' ? new Date() : null;
    }

    const group = await prisma.practiceGroup.update({ where: { id: existing.id }, data });
    res.json(group);
  } catch (error) {
    console.error('Error updating practice group:', error);
    res.status(500).json({ error: 'Failed to update practice group' });
  }
});

router.delete('/:id', authorize('superadmin', 'admin'), async (req: any, res) => {
  try {
    const existing = await prisma.practiceGroup.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return notFound(res, 'Amaliyot guruhi');
    if (!canAccessBranch(req.user, existing.branchId)) return forbid(res);

    await prisma.$transaction([
      prisma.student.updateMany({
        where: { practiceGroupId: existing.id },
        data: { practiceGroupId: null, practiceStatus: 'not_started' },
      }),
      prisma.practiceGroup.delete({ where: { id: existing.id } }),
    ]);

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting practice group:', error);
    res.status(500).json({ error: 'Failed to delete practice group' });
  }
});

export default router;
