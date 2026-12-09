import express from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { protect, authorize } from '../middleware/auth';
import { canAccessBranch, dateLike, forbid, hhmm, id, isSuper, notFound, optId, optStr, parseBody } from '../lib/guard';

const router = express.Router();

router.use(protect);

const hours = z.coerce.number().finite().positive().max(10);
const STATUS = z.enum(['scheduled', 'completed', 'cancelled']);

const createSchema = z.object({
  date: dateLike,
  startTime: hhmm,
  endTime: hhmm,
  hours,
  status: STATUS.optional(),
  notes: optStr(2000),
  studentId: id,
  instructorId: optId,
});
const updateSchema = z.object({
  status: STATUS.optional(),
  notes: optStr(2000),
  startTime: hhmm.optional(),
  endTime: hhmm.optional(),
  hours: hours.optional(),
});

/** Dars ustida amal qilish huquqi: instruktor — faqat o'zi, admin — o'z filiali */
const canTouch = (user: any, lesson: { instructorId: string; student: { branchId: string } }) =>
  user.role === 'instructor' ? lesson.instructorId === user.id : canAccessBranch(user, lesson.student.branchId);

// Darslar ro'yxati (filial va rol bo'yicha cheklangan)
router.get('/', authorize('superadmin', 'admin', 'instructor'), async (req: any, res) => {
  try {
    const user = req.user;
    const { studentId, instructorId } = req.query;

    const where: any = {};
    if (studentId) where.studentId = String(studentId);
    if (instructorId) where.instructorId = String(instructorId);
    if (user.role === 'instructor') where.instructorId = user.id;
    if (!isSuper(user)) where.student = { branchId: user.branchId || '__no_branch__' };

    const lessons = await prisma.drivingLesson.findMany({
      where,
      include: {
        student: { select: { firstName: true, lastName: true } },
        instructor: { select: { name: true } },
      },
      orderBy: { date: 'desc' },
    });

    res.json(lessons);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Yangi dars (instruktor yoki admin)
router.post('/', authorize('superadmin', 'admin', 'instructor'), async (req: any, res) => {
  try {
    const body = parseBody(createSchema, req.body, res);
    if (!body) return;
    const user = req.user;
    if (body.endTime <= body.startTime) return res.status(400).json({ message: "Tugash vaqti boshlanishdan keyin bo'lishi kerak" });

    const student = await prisma.student.findUnique({ where: { id: body.studentId }, select: { branchId: true } });
    if (!student) return notFound(res, "O'quvchi");
    if (!canAccessBranch(user, student.branchId)) return forbid(res);

    // Instruktor faqat o'zi nomidan dars yozadi
    const instructorId = user.role === 'instructor' ? user.id : body.instructorId;
    if (!instructorId) return res.status(400).json({ message: 'Instruktor tanlanishi shart' });
    if (user.role !== 'instructor') {
      const ins = await prisma.user.findUnique({ where: { id: instructorId }, select: { role: true, branchId: true } });
      if (!ins || ins.role !== 'instructor' || ins.branchId !== student.branchId) {
        return res.status(400).json({ message: 'Instruktor bu filialga tegishli emas' });
      }
    }

    const status = body.status || 'completed';
    const lesson = await prisma.$transaction(async (tx) => {
      const created = await tx.drivingLesson.create({
        data: {
          date: new Date(body.date),
          startTime: body.startTime,
          endTime: body.endTime,
          hours: body.hours,
          status,
          notes: body.notes ?? null,
          studentId: body.studentId,
          instructorId,
        },
      });
      if (status === 'completed') {
        await tx.student.update({ where: { id: body.studentId }, data: { drivingHoursDone: { increment: body.hours } } });
      }
      return created;
    });

    res.status(201).json(lesson);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Darsni yangilash
router.put('/:id', authorize('superadmin', 'admin', 'instructor'), async (req: any, res) => {
  try {
    const body = parseBody(updateSchema, req.body, res);
    if (!body) return;
    const lessonId = String(req.params.id);

    const prev = await prisma.drivingLesson.findUnique({ where: { id: lessonId }, include: { student: { select: { branchId: true } } } });
    if (!prev) return res.status(404).json({ message: 'Lesson not found' });
    if (!canTouch(req.user, prev)) return forbid(res);

    const nextStatus = body.status ?? prev.status;
    const nextHours = body.hours ?? prev.hours;
    const start = body.startTime ?? prev.startTime;
    const end = body.endTime ?? prev.endTime;
    if (end <= start) return res.status(400).json({ message: "Tugash vaqti boshlanishdan keyin bo'lishi kerak" });

    // O'quvchining haydash soatlarini holat o'zgarishiga qarab moslash
    const before = prev.status === 'completed' ? prev.hours : 0;
    const after = nextStatus === 'completed' ? nextHours : 0;
    const delta = after - before;

    const lesson = await prisma.$transaction(async (tx) => {
      const updated = await tx.drivingLesson.update({
        where: { id: lessonId },
        data: {
          status: nextStatus,
          ...(body.notes !== undefined && { notes: body.notes }),
          startTime: start,
          endTime: end,
          hours: nextHours,
        },
      });
      if (delta !== 0) {
        await tx.student.update({ where: { id: prev.studentId }, data: { drivingHoursDone: { increment: delta } } });
      }
      return updated;
    });

    res.json(lesson);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Darsni o'chirish (faqat admin)
router.delete('/:id', authorize('superadmin', 'admin'), async (req: any, res) => {
  try {
    const lessonId = String(req.params.id);
    const lesson = await prisma.drivingLesson.findUnique({ where: { id: lessonId }, include: { student: { select: { branchId: true } } } });
    if (!lesson) return notFound(res, 'Dars');
    if (!canAccessBranch(req.user, lesson.student.branchId)) return forbid(res);

    await prisma.$transaction(async (tx) => {
      if (lesson.status === 'completed') {
        await tx.student.update({ where: { id: lesson.studentId }, data: { drivingHoursDone: { decrement: lesson.hours } } });
      }
      await tx.drivingLesson.delete({ where: { id: lessonId } });
    });
    res.json({ message: 'Lesson removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
