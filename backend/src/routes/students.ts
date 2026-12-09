import express from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { protect, authorize } from '../middleware/auth';
import { branchFilter, canAccessBranch, forbid, id, isSuper, money, notFound, optId, optStr, parseBody, resolveBranch, str } from '../lib/guard';

const router = express.Router();

router.use(protect);

const hoursNum = z.coerce.number().finite().min(0).max(500);
const STATUS = z.enum(['active', 'completed', 'stopped', 'archived']);

const baseFields = {
  firstName: str(80).min(1),
  lastName: str(80).min(1),
  phone: str(30),
  groupId: id,
  branchId: optId,
  instructorId: optId,
  coursePrice: money,
  paidAmount: money.optional(),
  status: STATUS.optional(),
  providedDocuments: z.record(z.any()).nullable().optional(),
  drivingHoursRequired: hoursNum.optional(),
  drivingHoursDone: hoursNum.optional(),
  transmissionPreference: optStr(20),
  pinfl: optStr(20),
  passport: optStr(20),
  additionalPhone: optStr(30),
  practiceGroupId: optId,
};
const createSchema = z.object(baseFields);
const updateSchema = z.object({
  ...baseFields,
  practiceStatus: z.enum(['not_started', 'waiting', 'in_progress', 'completed']).nullable().optional(),
}).partial();

/** Bog'langan yozuvlar shu filialga tegishli ekanini tekshiradi */
const checkRelations = async (branchId: string, b: { groupId?: string; instructorId?: string | null; practiceGroupId?: string | null }) => {
  if (b.groupId) {
    const g = await prisma.group.findUnique({ where: { id: b.groupId }, select: { branchId: true } });
    if (!g || g.branchId !== branchId) return 'Guruh bu filialga tegishli emas';
  }
  if (b.instructorId) {
    const u = await prisma.user.findUnique({ where: { id: b.instructorId }, select: { role: true, branchId: true } });
    if (!u || u.role !== 'instructor' || u.branchId !== branchId) return 'Instruktor bu filialga tegishli emas';
  }
  if (b.practiceGroupId) {
    const p = await prisma.practiceGroup.findUnique({ where: { id: b.practiceGroupId }, select: { branchId: true } });
    if (!p || p.branchId !== branchId) return 'Amaliyot guruhi bu filialga tegishli emas';
  }
  return null;
};

router.get('/', async (req: any, res: any) => {
  try {
    const students = await prisma.student.findMany({
      where: branchFilter(req.user),
      include: { group: true },
    });
    res.json(students);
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
    const relErr = await checkRelations(branchId, body);
    if (relErr) return res.status(400).json({ message: relErr });

    const student = await prisma.student.create({
      data: {
        firstName: body.firstName,
        lastName: body.lastName,
        phone: body.phone,
        groupId: body.groupId,
        branchId,
        coursePrice: body.coursePrice,
        paidAmount: body.paidAmount ?? 0,
        status: body.status || 'active',
        drivingHoursRequired: body.drivingHoursRequired ?? 20,
        drivingHoursDone: body.drivingHoursDone ?? 0,
        createdBy: req.user.id,
        instructorId: body.instructorId || null,
        transmissionPreference: body.transmissionPreference ?? null,
        providedDocuments: body.providedDocuments ?? undefined,
        practiceGroupId: body.practiceGroupId ?? null,
        pinfl: body.pinfl ?? null,
        passport: body.passport ?? null,
        additionalPhone: body.additionalPhone ?? null,
      },
    });

    res.status(201).json(student);
  } catch (error) {
    console.error('Error creating student:', (error as any)?.message);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', authorize('superadmin', 'admin'), async (req: any, res) => {
  try {
    const body = parseBody(updateSchema, req.body, res);
    if (!body) return;
    const existing = await prisma.student.findUnique({ where: { id: String(req.params.id) }, select: { id: true, branchId: true } });
    if (!existing) return notFound(res, "O'quvchi");
    if (!canAccessBranch(req.user, existing.branchId)) return forbid(res);

    // Boshqa filialga ko'chirish faqat superadmin uchun
    let branchId = existing.branchId;
    if (body.branchId && body.branchId !== existing.branchId) {
      if (!isSuper(req.user)) return forbid(res);
      branchId = body.branchId;
    }
    const relErr = await checkRelations(branchId, body);
    if (relErr) return res.status(400).json({ message: relErr });

    const data: any = { ...body, branchId };
    if ('instructorId' in body) data.instructorId = body.instructorId || null;
    if (data.providedDocuments === null) data.providedDocuments = undefined;
    for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k];

    const student = await prisma.student.update({ where: { id: existing.id }, data });
    res.json(student);
  } catch (error) {
    console.error('Error updating student:', (error as any)?.message);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', authorize('superadmin', 'admin'), async (req: any, res) => {
  try {
    const existing = await prisma.student.findUnique({ where: { id: String(req.params.id) }, select: { id: true, branchId: true } });
    if (!existing) return notFound(res, "O'quvchi");
    if (!canAccessBranch(req.user, existing.branchId)) return forbid(res);
    await prisma.student.delete({ where: { id: existing.id } });
    res.json({ message: 'Student deleted successfully' });
  } catch (error) {
    console.error('Error deleting student:', (error as any)?.message);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
