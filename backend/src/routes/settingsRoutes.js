import express from 'express';
import { body } from 'express-validator';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';

const router = express.Router();

// The signed-in admin's own institute profile.
router.put(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }).withMessage('Name is too long'),
    body('phone').optional().isString().isLength({ max: 40 }).withMessage('Phone number is too long'),
    body('address').optional().isString().isLength({ max: 200 }).withMessage('Address is too long'),
    body('logo')
      .optional()
      .matches(/^$|^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
      .withMessage('Logo must be a PNG, JPG or WEBP image')
      .isLength({ max: 300000 })
      .withMessage('Logo image is too large'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    for (const field of ['name', 'phone', 'address', 'logo']) {
      if (req.body[field] !== undefined) req.institute[field] = req.body[field];
    }
    await req.institute.save();
    res.json(req.institute);
  })
);

export default router;
