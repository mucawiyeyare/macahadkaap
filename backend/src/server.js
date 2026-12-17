import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { connectDB } from './config/db.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import academicYearRoutes from './routes/academicYearRoutes.js';
import classRoutes from './routes/classRoutes.js';
import subjectRoutes from './routes/subjectRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import teacherRoutes from './routes/teacherRoutes.js';
import examRoutes from './routes/examRoutes.js';
import resultRoutes from './routes/resultRoutes.js';
import promotionRoutes from './routes/promotionRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import announcementRoutes from './routes/announcementRoutes.js';
import gradingRuleRoutes from './routes/gradingRuleRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import classSubjectRoutes from './routes/classSubjectRoutes.js';
import financeRoutes from './routes/financeRoutes.js';
import { migrateLegacyFeeRecords } from './services/financeService.js';
import settingsRoutes from './routes/settingsRoutes.js';
import instituteRoutes from './routes/instituteRoutes.js';
import Institute from './models/Institute.js';
import { bootstrapTenancy } from './tenant/bootstrap.js';
import { runUnscoped, runWithTenant } from './tenant/context.js';
import certificateRoutes from './routes/certificateRoutes.js';
import auditLogRoutes from './routes/auditLogRoutes.js';

dotenv.config();

const app = express();

// Security & Core Middleware
app.use(helmet());
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'MachadKaab IMS API',
    timestamp: new Date().toISOString(),
  });
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/institutes', instituteRoutes);
app.use('/api/academic-years', academicYearRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/class-subjects', classSubjectRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/teachers', teacherRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/results', resultRoutes);
app.use('/api/promotions', promotionRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/institute/finance', financeRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/grading-rules', gradingRuleRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/audit-logs', auditLogRoutes);

// Error Handling
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 4000;

const startServer = async () => {
  await connectDB();
  // Stop on failure: serving with half-migrated data would hide records.
  await bootstrapTenancy();
  for (const institute of await runUnscoped(() => Institute.find())) {
    await runWithTenant(institute, migrateLegacyFeeRecords).catch((err) =>
      console.error(`Finance migration failed for ${institute.name}:`, err.message)
    );
  }
  app.listen(PORT, () => {
    console.log(`MachadKaab IMS API running on http://localhost:${PORT}`);
  });
};

startServer();
