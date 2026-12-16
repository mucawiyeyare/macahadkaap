import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { getFeeRecords } from '../services/financeService.js';

const router = express.Router();

// GET /api/payments — a student's own fee history (finance staff use /api/institute/finance).
router.get(
  '/',
  protect,
  authorize('student'),
  asyncHandler(async (req, res) => {
    if (!req.student) return res.status(404).json({ message: 'Student profile not found.' });
    const payments = await getFeeRecords({ studentId: req.student._id });
    const summary = payments.reduce(
      (acc, p) => {
        acc.totalDue += p.amountDue;
        acc.totalPaid += p.amountPaid;
        acc.totalBalance += p.balance;
        acc.counts[p.status] += 1;
        return acc;
      },
      { totalDue: 0, totalPaid: 0, totalBalance: 0, counts: { paid: 0, partial: 0, unpaid: 0, overdue: 0 } }
    );
    res.json({ payments, summary });
  })
);

export default router;
