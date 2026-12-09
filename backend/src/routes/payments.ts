import express from 'express';
import { prisma } from '../prisma';
import { protect, authorize } from '../middleware/auth';
import { z } from 'zod';
import { branchFilter, canAccessBranch, dateLike, forbid, id, optStr, parseBody, posMoney } from '../lib/guard';

const paymentSchema = z.object({
  amount: posMoney,
  date: dateLike,
  note: optStr(500),
  studentId: id,
  method: z.enum(['naqd', 'karta', 'hisob']).optional(),
});

const router = express.Router();

router.use(protect);

router.get('/', async (req: any, res: any) => {
  try {
    const payments = await prisma.payment.findMany({ where: branchFilter(req.user) });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', authorize('superadmin', 'admin'), async (req, res) => {
  try {
    const body = parseBody(paymentSchema, req.body, res);
    if (!body) return;
    const { date, note, studentId } = body;
    // Filial body'dan emas, o'quvchining o'zidan olinadi
    const student = await prisma.student.findUnique({ where: { id: studentId }, select: { branchId: true } });
    if (!student) return res.status(404).json({ message: "O'quvchi topilmadi" });
    if (!canAccessBranch((req as any).user, student.branchId)) return forbid(res);
    const branchId = student.branchId;
    const addedBy = (req as any).user.id;
    const paymentAmount = body.amount;
    const paymentMethod = body.method || 'naqd';
    
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Payment
      const payment = await tx.payment.create({
        data: {
          amount: paymentAmount,
          date: new Date(date),
          note: note ?? null,
          studentId,
          branchId,
          addedBy,
          method: paymentMethod
        }
      });

      // 2. Update Student paidAmount
      await tx.student.update({
        where: { id: studentId },
        data: {
          paidAmount: {
            increment: paymentAmount
          }
        }
      });

      // Kassa hisoboti bu yerda yaratilmaydi: to'lov admin "Kassani yopish"
      // bosgunicha ochiq (cashReportId = null) turadi. Avval har to'lovda kunlik
      // hisobot ham yaratilardi va yopilganda tushum ikki marta sanalardi.

      return payment;
    });

    res.status(201).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', authorize('superadmin', 'admin'), async (req, res) => {
  try {
    const paymentId = req.params.id as string;
    const user = (req as any).user;
    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    const userName = dbUser?.name || 'Noma\'lum xodim';

    const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }
    if (!canAccessBranch(user, payment.branchId)) return forbid(res);

    const report = payment.cashReportId
      ? await prisma.cashReport.findUnique({ where: { id: payment.cashReportId } })
      : null;
    // Superadmin tasdiqlagan kassadagi to'lovni admin o'chira olmaydi
    if (report && report.status === 'approved' && user.role !== 'superadmin') {
      return res.status(400).json({ message: "Bu to'lov tasdiqlangan kassa hisobotida. O'chirish uchun superadminga murojaat qiling." });
    }

    await prisma.$transaction(async (tx) => {
      // 1. Delete payment
      await tx.payment.delete({ where: { id: paymentId } });

      // 2. Decrement student paidAmount
      await tx.student.update({
        where: { id: payment.studentId },
        data: {
          paidAmount: { decrement: payment.amount }
        }
      });

      // 3. To'lov qaysi kassa hisobotiga kirgan bo'lsa, o'shani kamaytiramiz
      if (report) {
        await tx.cashReport.update({
          where: { id: report.id },
          data: {
            totalAmount: { decrement: payment.amount },
            cashAmount: payment.method === 'naqd' ? { decrement: payment.amount } : undefined,
            cardAmount: payment.method === 'karta' ? { decrement: payment.amount } : undefined,
            bankAmount: payment.method === 'hisob' ? { decrement: payment.amount } : undefined,
          }
        });
      }

      // 4. Log the deletion
      await tx.activityLog.create({
        data: {
          action: 'DELETED_PAYMENT',
          details: `To'lov o'chirildi: ${payment.amount} so'm (${payment.method})`,
          userId: user.id,
          userName: userName,
          branchId: payment.branchId
        }
      });
    });

    res.json({ message: 'Payment deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
