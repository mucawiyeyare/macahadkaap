import express from 'express';
import { body } from 'express-validator';
import GradingRule from '../models/GradingRule.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';

const router = express.Router();

// GET /api/grading-rules
router.get(
  '/',
  protect,
  asyncHandler(async (_req, res) => {
    const rule = await GradingRule.getActiveRule();
    res.json(rule);
  })
);

// PUT /api/grading-rules (Admin configures grading & promotion rules)
router.put(
  '/',
  protect,
  authorize('admin'),
  [
    body('passPercentage')
      .optional()
      .isFloat({ min: 0, max: 100 })
      .withMessage('Pass percentage must be between 0 and 100'),
    body('defaultMidtermMaxMarks')
      .optional()
      .isFloat({ min: 1 })
      .withMessage('Midterm max marks must be positive'),
    body('defaultMonthly1MaxMarks').optional().isFloat({ min: 1 }).withMessage('Monthly 1 marks must be positive'),
    body('defaultMonthly2MaxMarks').optional().isFloat({ min: 1 }).withMessage('Monthly 2 marks must be positive'),
    body('defaultFinalMaxMarks')
      .optional()
      .isFloat({ min: 1 })
      .withMessage('Final max marks must be positive'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const rule = await GradingRule.getActiveRule();
    const {
      name,
      passPercentage,
      defaultMidtermMaxMarks,
      defaultMonthly1MaxMarks,
      defaultMonthly2MaxMarks,
      defaultFinalMaxMarks,
      autoPromoteOnFinalPublish,
      gradeScale,
    } = req.body;

    if (name !== undefined) rule.name = name;
    if (passPercentage !== undefined) rule.passPercentage = Number(passPercentage);
    if (defaultMidtermMaxMarks !== undefined) {
      rule.defaultMidtermMaxMarks = Number(defaultMidtermMaxMarks);
    }
    if (defaultMonthly1MaxMarks !== undefined) rule.defaultMonthly1MaxMarks = Number(defaultMonthly1MaxMarks);
    if (defaultMonthly2MaxMarks !== undefined) rule.defaultMonthly2MaxMarks = Number(defaultMonthly2MaxMarks);
    if (defaultFinalMaxMarks !== undefined) {
      rule.defaultFinalMaxMarks = Number(defaultFinalMaxMarks);
    }
    if (autoPromoteOnFinalPublish !== undefined) {
      rule.autoPromoteOnFinalPublish = Boolean(autoPromoteOnFinalPublish);
    }
    if (Array.isArray(gradeScale) && gradeScale.length > 0) {
      rule.gradeScale = gradeScale;
    }

    if (!rule.hasValidDistribution()) {
      return res.status(400).json({
        message:
          'Marks distribution must keep each card at 100: Monthly 1 + Midterm = 100 and Monthly 2 + Final = 100.',
      });
    }
    await rule.save();
    res.json(rule);
  })
);

export default router;
