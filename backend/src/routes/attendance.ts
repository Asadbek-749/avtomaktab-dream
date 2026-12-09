import express from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { protect, authorize } from '../middleware/auth';
import { canAccessBranch, forbid, id, isSuper, parseBody } from '../lib/guard';

const router = express.Router();

router.use(protect);

const attendanceSchema = z.object({
  groupId: id,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Sana YYYY-MM-DD formatida bo‘lishi kerak'),
  teacherId: id.optional(),
  records: z.array(z.object({ studentId: id, present: z.boolean() })).max(500),
});

// Davomatlar: faqat foydalanuvchi filialidagi guruhlar; o'qituvchi — faqat o'z guruhlari
router.get('/', authorize('superadmin', 'admin', 'teacher'), async (req: any, res) => {
  try {
    const user = req.user;
    const { groupId } = req.query;
    const groupWhere: any = isSuper(user) ? {} : { branchId: user.branchId || '__no_branch__' };
    if (user.role === 'teacher') groupWhere.teacherId = user.id;

    const attendances = await prisma.attendance.findMany({
      where: {
        ...(groupId ? { groupId: String(groupId) } : {}),
        group: groupWhere,
      },
      include: {
        records: true,
        teacher: { select: { name: true, id: true } },
      },
      orderBy: { date: 'desc' },
    });

    res.json(attendances);
  } catch (error) {
    console.error('Error fetching attendances:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Davomatni qo'shish yoki yangilash
router.post('/', authorize('superadmin', 'admin', 'teacher'), async (req: any, res) => {
  try {
    const body = parseBody(attendanceSchema, req.body, res);
    if (!body) return;
    const user = req.user;

    const group = await prisma.group.findUnique({ where: { id: body.groupId }, select: { branchId: true, teacherId: true } });
    if (!group) return res.status(404).json({ message: 'Guruh topilmadi' });
    if (!canAccessBranch(user, group.branchId)) return forbid(res);
    if (user.role === 'teacher' && group.teacherId !== user.id) return forbid(res);

    // Kelajakdagi sana uchun davomat olinmaydi (1 kun zaxira — vaqt mintaqasi uchun)
    if (new Date(body.date).getTime() > Date.now() + 24 * 3600 * 1000) {
      return res.status(400).json({ message: 'Kelajakdagi sana uchun davomat olib bo‘lmaydi' });
    }

    // Faqat shu guruh o'quvchilari belgilanadi
    const roster = await prisma.student.findMany({ where: { groupId: body.groupId }, select: { id: true } });
    const allowed = new Set(roster.map(s => s.id));
    const records = body.records.filter(r => allowed.has(r.studentId));
    if (records.length !== body.records.length) {
      return res.status(400).json({ message: "Ba'zi o'quvchilar bu guruhga tegishli emas" });
    }

    const teacherId = user.role === 'teacher' ? user.id : body.teacherId || group.teacherId;

    const attendance = await prisma.$transaction(async (tx) => {
      const existing = await tx.attendance.findUnique({
        where: { groupId_date: { groupId: body.groupId, date: body.date } },
      });
      if (existing) {
        await tx.attendanceRecord.deleteMany({ where: { attendanceId: existing.id } });
        return tx.attendance.update({
          where: { id: existing.id },
          data: { records: { create: records.map(r => ({ studentId: r.studentId, present: r.present })) } },
          include: { records: true },
        });
      }
      return tx.attendance.create({
        data: {
          groupId: body.groupId,
          date: body.date,
          teacherId,
          records: { create: records.map(r => ({ studentId: r.studentId, present: r.present })) },
        },
        include: { records: true },
      });
    });

    res.status(201).json(attendance);
  } catch (error) {
    console.error('Error saving attendance:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
