import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { protect, authorize, AuthRequest } from '../middleware/auth';
import { AuthUser, branchFilter, canAccessBranch, dateLike, forbid, id, isSuper, optId, optStr, parseBody, posMoney } from '../lib/guard';

const router = Router();

router.use(protect);

const paymentSchema = z.object({
  instructorId: id,
  amount: posMoney,
  type: z.enum(['avans', 'salary', 'bonus']).default('avans'),
  date: dateLike,
  note: optStr(500),
  branchId: optId,
});

// Barcha instruktorlar bo'yicha umumiy hisob
router.get('/summary', authorize('superadmin', 'admin'), async (req: AuthRequest, res: Response) => {
  try {
    const instructors = await prisma.user.findMany({
      where: { role: 'instructor', ...branchFilter(req.user as AuthUser) },
      select: { id: true, name: true, studentPrice: true, branchId: true },
    });
    const ids = instructors.map(i => i.id);

    const students = await prisma.student.findMany({
      where: { instructorId: { in: ids }, practiceGroupId: { not: null } },
      select: { instructorId: true },
    });
    const payments = await prisma.instructorPayment.findMany({
      where: { instructorId: { in: ids }, type: 'avans' },
      select: { instructorId: true, amount: true },
    });

    const summary = instructors.map(instructor => {
      const studentCount = students.filter(s => s.instructorId === instructor.id).length;
      const pricePerStudent = Number(instructor.studentPrice) || 200000;
      const totalEarned = studentCount * pricePerStudent;
      const totalAdvances = payments.filter(p => p.instructorId === instructor.id).reduce((sum, p) => sum + Number(p.amount), 0);
      return {
        instructorId: instructor.id,
        name: instructor.name,
        branchId: instructor.branchId,
        studentCount,
        pricePerStudent,
        totalEarned,
        totalAdvances,
        balance: totalEarned - totalAdvances,
      };
    });

    res.json(summary);
  } catch (error) {
    console.error('Error fetching instructor summary:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Bitta instruktor to'lovlari: admin (o'z filiali) yoki instruktorning o'zi
router.get('/instructor/:id', async (req: AuthRequest, res: Response) => {
  try {
    const me = req.user as AuthUser;
    const instructorId = String(req.params.id);
    if (me.role === 'teacher' || (me.role === 'instructor' && me.id !== instructorId)) return forbid(res);

    const payments = await prisma.instructorPayment.findMany({
      where: { instructorId, ...branchFilter(me) },
      include: { adder: { select: { id: true, name: true, login: true, role: true } } },
      orderBy: { date: 'desc' },
    });
    res.json(payments);
  } catch (error) {
    console.error('Error fetching instructor payments:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Yangi to'lov (avans va h.k.) — faqat admin/superadmin
router.post('/', authorize('superadmin', 'admin'), async (req: AuthRequest, res: Response) => {
  try {
    const body = parseBody(paymentSchema, req.body, res);
    if (!body) return;
    const me = req.user as AuthUser;

    const instructor = await prisma.user.findUnique({ where: { id: body.instructorId }, select: { role: true, branchId: true } });
    if (!instructor || instructor.role !== 'instructor' || !instructor.branchId) {
      return res.status(400).json({ message: 'Instruktor topilmadi' });
    }
    if (!canAccessBranch(me, instructor.branchId)) return forbid(res);

    const payment = await prisma.instructorPayment.create({
      data: {
        amount: body.amount,
        type: body.type,
        date: new Date(body.date),
        note: body.note ?? null,
        instructorId: body.instructorId,
        branchId: isSuper(me) && body.branchId ? body.branchId : instructor.branchId,
        addedBy: me.id,
      },
      include: { adder: { select: { id: true, name: true, login: true, role: true } } },
    });

    res.status(201).json(payment);
  } catch (error) {
    console.error('Error adding instructor payment:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// To'lovni o'chirish — faqat admin/superadmin, o'z filiali
router.delete('/:id', authorize('superadmin', 'admin'), async (req: AuthRequest, res: Response) => {
  try {
    const paymentId = String(req.params.id);
    const payment = await prisma.instructorPayment.findUnique({ where: { id: paymentId } });
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    if (!canAccessBranch(req.user as AuthUser, payment.branchId)) return forbid(res);

    await prisma.instructorPayment.delete({ where: { id: paymentId } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting instructor payment:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
