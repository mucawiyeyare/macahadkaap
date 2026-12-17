import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Institute from '../models/Institute.js';
import { runUnscoped, runWithTenant } from '../tenant/context.js';
import { bootstrapTenancy } from '../tenant/bootstrap.js';
import AcademicYear from '../models/AcademicYear.js';
import ClassModel from '../models/Class.js';
import Subject from '../models/Subject.js';
import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';
import GradingRule from '../models/GradingRule.js';
import Examination from '../models/Examination.js';
import Result from '../models/Result.js';
import PromotionRecord from '../models/PromotionRecord.js';
import Attendance from '../models/Attendance.js';
import Payment from '../models/Payment.js';
import Invoice from '../models/Invoice.js';
import FeeCategory from '../models/FeeCategory.js';
import Expense from '../models/Expense.js';
import Payroll from '../models/Payroll.js';
import LegacyFeeRecord from '../models/LegacyFeeRecord.js';
import { createInvoice, applyPayment } from '../services/financeService.js';
import Announcement from '../models/Announcement.js';
import Certificate from '../models/Certificate.js';
import ClassSubject from '../models/ClassSubject.js';
import Counter from '../models/Counter.js';
import { generateStudentId, generateTeacherId, generateReceiptNumber } from '../utils/idGenerator.js';
import { executeClassPromotion, copySubjectConfiguration } from '../services/promotionService.js';

dotenv.config();

const seed = async () => {
  try {
    await connectDB();
    console.log('Clearing existing MachadKaab database collections...');

    await Promise.all([
      Institute.deleteMany({}),
      User.deleteMany({}),
      AcademicYear.deleteMany({}),
      ClassModel.deleteMany({}),
      Subject.deleteMany({}),
      Teacher.deleteMany({}),
      Student.deleteMany({}),
      GradingRule.deleteMany({}),
      Examination.deleteMany({}),
      Result.deleteMany({}),
      PromotionRecord.deleteMany({}),
      Attendance.deleteMany({}),
      Payment.deleteMany({}),
      Invoice.deleteMany({}),
      FeeCategory.deleteMany({}),
      Expense.deleteMany({}),
      Payroll.deleteMany({}),
      LegacyFeeRecord.deleteMany({}),
      Announcement.deleteMany({}),
      Certificate.deleteMany({}),
      ClassSubject.deleteMany({}),
      Counter.deleteMany({}),
    ]);

    process.env.SUPER_ADMIN_PASSWORD ||= 'Password123!';
    await bootstrapTenancy();
    const institute = await Institute.create({
      name: 'MachadKaab Institute',
      code: 'MK',
      arabicName: 'معهد كاب للعلوم',
      address: 'Mogadishu, Somalia',
      email: 'registrar@machadkaab.edu',
    });
    await runWithTenant(institute, seedInstitute);

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error);
    await mongoose.connection.close();
    process.exit(1);
  }
};

// Demo data for one institute.
const seedInstitute = async () => {
    // 1. Grading & Promotion Rule
    const rule = await GradingRule.create({
      name: 'MachadKaab Standard Grading & Promotion Policy',
      isActive: true,
      passPercentage: 50,
      defaultMonthly1MaxMarks: 30,
      defaultMidtermMaxMarks: 70,
      defaultMonthly2MaxMarks: 30,
      defaultFinalMaxMarks: 70,
      autoPromoteOnFinalPublish: true,
    });

    // 2. Academic Years
    const year2025 = await AcademicYear.create({
      name: '2025-2026',
      startDate: new Date('2025-09-01'),
      endDate: new Date('2026-06-30'),
      isCurrent: true,
      status: 'active',
      description: 'Primary Active Academic Year',
    });

    const year2026 = await AcademicYear.create({
      name: '2026-2027',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-06-30'),
      isCurrent: false,
      status: 'upcoming',
      description: 'Upcoming Academic Year for Promoted Cohorts',
    });

    // 3. Classes (Mustawa 1 -> Mustawa 2 -> Mustawa 3 -> Mustawa 4 [Final Class])
    const class4 = await ClassModel.create({
      name: 'Mustawa 4',
      code: 'CLS-4',
      level: 4,
      section: 'A',
      capacity: 35,
      isFinalClass: true,
      nextClass: null,
      tuitionFee: 180,
      description: 'Graduating Senior Cohort',
    });

    const class3 = await ClassModel.create({
      name: 'Mustawa 3',
      code: 'CLS-3',
      level: 3,
      section: 'A',
      capacity: 40,
      isFinalClass: false,
      nextClass: class4._id,
      tuitionFee: 160,
      description: 'Upper Intermediate Cohort',
    });

    const class2 = await ClassModel.create({
      name: 'Mustawa 2',
      code: 'CLS-2',
      level: 2,
      section: 'A',
      capacity: 40,
      isFinalClass: false,
      nextClass: class3._id,
      tuitionFee: 140,
      description: 'Intermediate Foundation Cohort',
    });

    const class1 = await ClassModel.create({
      name: 'Mustawa 1',
      code: 'CLS-1',
      level: 1,
      section: 'A',
      capacity: 40,
      isFinalClass: false,
      nextClass: class2._id,
      tuitionFee: 120,
      description: 'Entry Foundation Cohort',
    });

    const allClasses = [class1, class2, class3, class4];

    // 4. Subjects
    const math = await Subject.create({
      name: 'Mathematics',
      code: 'MATH-101',
      classes: allClasses.map((c) => c._id),
      creditHours: 4,
      description: 'Core algebra, geometry, and problem-solving',
    });

    const english = await Subject.create({
      name: 'English Language',
      code: 'ENG-101',
      classes: allClasses.map((c) => c._id),
      creditHours: 3,
      description: 'Academic reading, grammar, and composition',
    });

    const islamic = await Subject.create({
      name: 'Islamic & Arabic Studies',
      code: 'ISL-101',
      classes: allClasses.map((c) => c._id),
      creditHours: 4,
      description: 'Quranic sciences, Fiqh, and Arabic literacy',
    });

    const science = await Subject.create({
      name: 'General Science',
      code: 'SCI-101',
      classes: [class1._id, class3._id],
      creditHours: 3,
      description: 'Foundational physics, chemistry, and biology',
    });

    const cs = await Subject.create({
      name: 'Computer Science',
      code: 'CSC-101',
      classes: [class2._id, class4._id],
      creditHours: 3,
      description: 'Programming fundamentals, web technology, and IT literacy',
    });

    // Per-year subject configuration (2025-2026 is configured explicitly; 2026-2027 is
    // copied automatically from it, exactly as the automatic year transition does).
    const seededSubjects = [math, english, islamic, science, cs];
    await ClassSubject.insertMany(
      seededSubjects.flatMap((subj) =>
        subj.classes.map((c) => ({ academicYear: year2025._id, class: c, subject: subj._id }))
      )
    );
    await copySubjectConfiguration(year2025._id, year2026._id);

    // 5. Admin User
    const adminUser = await User.create({
      fullName: 'Abdirahman Hassan',
      email: 'admin@machadkaab.edu',
      password: 'Password123!',
      role: 'admin',
      phone: '+252 61 500 1001',
    });

    // 6. Teachers
    const teacherSpecs = [
      {
        fullName: 'Ustadh Mohamed Ali',
        email: 'teacher@machadkaab.edu',
        phone: '+252 61 500 2001',
        gender: 'male',
        qualification: 'M.Sc. Applied Mathematics',
        specialization: 'Mathematics & Computer Science',
        address: 'Hodan District, Mogadishu',
        assignments: [
          { class: class1._id, subject: math._id, academicYear: year2025._id },
          { class: class2._id, subject: math._id, academicYear: year2025._id },
          { class: class2._id, subject: cs._id, academicYear: year2025._id },
          { class: class4._id, subject: cs._id, academicYear: year2025._id },
        ],
      },
      {
        fullName: 'Ustadha Halima Farah',
        email: 'halima@machadkaab.edu',
        phone: '+252 61 500 2002',
        gender: 'female',
        qualification: 'M.A. English & Science Education',
        specialization: 'English & General Science',
        address: 'Wadajir District, Mogadishu',
        assignments: [
          { class: class1._id, subject: english._id, academicYear: year2025._id },
          { class: class1._id, subject: science._id, academicYear: year2025._id },
          { class: class2._id, subject: english._id, academicYear: year2025._id },
          { class: class3._id, subject: english._id, academicYear: year2025._id },
          { class: class3._id, subject: science._id, academicYear: year2025._id },
          { class: class4._id, subject: english._id, academicYear: year2025._id },
        ],
      },
      {
        fullName: 'Ustadh Yusuf Omar',
        email: 'yusuf@machadkaab.edu',
        phone: '+252 61 500 2003',
        gender: 'male',
        qualification: 'B.A. Islamic Sharia & Arabic Literature',
        specialization: 'Islamic & Arabic Studies',
        address: 'Yaqshid District, Mogadishu',
        assignments: [
          { class: class1._id, subject: islamic._id, academicYear: year2025._id },
          { class: class2._id, subject: islamic._id, academicYear: year2025._id },
          { class: class3._id, subject: islamic._id, academicYear: year2025._id },
          { class: class3._id, subject: math._id, academicYear: year2025._id },
          { class: class4._id, subject: islamic._id, academicYear: year2025._id },
          { class: class4._id, subject: math._id, academicYear: year2025._id },
        ],
      },
    ];

    const teachers = [];
    for (const spec of teacherSpecs) {
      const u = await User.create({
        fullName: spec.fullName,
        email: spec.email,
        password: 'Password123!',
        role: 'teacher',
        phone: spec.phone,
      });
      const employeeId = await generateTeacherId();
      const t = await Teacher.create({
        monthlySalary: 300,
        user: u._id,
        employeeId,
        gender: spec.gender,
        qualification: spec.qualification,
        specialization: spec.specialization,
        address: spec.address,
        assignments: spec.assignments,
      });
      teachers.push({ user: u, teacher: t });
    }

    // 7. Students across Mustawa 1, Mustawa 2, Mustawa 3, Mustawa 4
    const studentSpecs = [
      // Mustawa 1 (4 students: 3 pass, 1 fails — will have published finals + auto-promotion run during seed!)
      {
        fullName: 'Amina Abdullahi Nur',
        email: 'student@machadkaab.edu',
        gender: 'female',
        dob: '2010-03-14',
        guardianName: 'Abdullahi Nur',
        guardianPhone: '+252 61 510 1001',
        address: 'Hodan, Mogadishu',
        cls: class1,
        scores: { math: [36, 54], english: [34, 51], islamic: [38, 56], science: [35, 50] },
      },
      {
        fullName: 'Faysal Mohamed Warsame',
        email: 'faysal@machadkaab.edu',
        gender: 'male',
        dob: '2010-07-22',
        guardianName: 'Mohamed Warsame',
        guardianPhone: '+252 61 510 1002',
        address: 'Karaan, Mogadishu',
        cls: class1,
        scores: { math: [30, 44], english: [28, 42], islamic: [33, 47], science: [29, 41] },
      },
      {
        fullName: 'Hodan Abdi Shire',
        email: 'hodan@machadkaab.edu',
        gender: 'female',
        dob: '2010-11-05',
        guardianName: 'Abdi Shire',
        guardianPhone: '+252 61 510 1003',
        address: 'Waberi, Mogadishu',
        cls: class1,
        scores: { math: [25, 36], english: [26, 39], islamic: [31, 45], science: [24, 34] },
      },
      {
        fullName: 'Liban Hassan Geedi',
        email: 'liban@machadkaab.edu',
        gender: 'male',
        dob: '2010-05-19',
        guardianName: 'Hassan Geedi',
        guardianPhone: '+252 61 510 1004',
        address: 'Daynile, Mogadishu',
        cls: class1,
        // Below 50% combined -> FAIL, stays in Mustawa 1
        scores: { math: [14, 21], english: [16, 23], islamic: [19, 25], science: [15, 22] },
      },

      // Mustawa 2 (3 students: Midterm published, Final marks entered & READY to publish live!)
      {
        fullName: 'Naima Ibrahim Dahir',
        email: 'naima@machadkaab.edu',
        gender: 'female',
        dob: '2009-02-11',
        guardianName: 'Ibrahim Dahir',
        guardianPhone: '+252 61 510 2001',
        address: 'Howlwadaag, Mogadishu',
        cls: class2,
        scores: { math: [35, 52], english: [36, 53], islamic: [37, 55], cs: [38, 57] },
      },
      {
        fullName: 'Mustafa Said Barre',
        email: 'mustafa@machadkaab.edu',
        gender: 'male',
        dob: '2009-08-30',
        guardianName: 'Said Barre',
        guardianPhone: '+252 61 510 2002',
        address: 'Wadajir, Mogadishu',
        cls: class2,
        scores: { math: [26, 38], english: [24, 36], islamic: [29, 41], cs: [28, 40] },
      },
      {
        fullName: 'Sadia Osman Kediye',
        email: 'sadia@machadkaab.edu',
        gender: 'female',
        dob: '2009-04-17',
        guardianName: 'Osman Kediye',
        guardianPhone: '+252 61 510 2003',
        address: 'Dharkenley, Mogadishu',
        cls: class2,
        // Below 50% combined -> will remain in Mustawa 2 when Mustawa 2 finals publish!
        scores: { math: [16, 22], english: [18, 24], islamic: [20, 26], cs: [15, 21] },
      },

      // Mustawa 3 (3 students: Midterm published, Final scheduled with marks pending/partial)
      {
        fullName: 'Abdikadir Ali Moalim',
        email: 'abdikadir@machadkaab.edu',
        gender: 'male',
        dob: '2008-06-09',
        guardianName: 'Ali Moalim',
        guardianPhone: '+252 61 510 3001',
        address: 'Hamar Weyne, Mogadishu',
        cls: class3,
        scores: { math: [33, null], english: [31, null], islamic: [35, null], science: [30, null] },
      },
      {
        fullName: 'Fartun Adan Muse',
        email: 'fartun@machadkaab.edu',
        gender: 'female',
        dob: '2008-09-25',
        guardianName: 'Adan Muse',
        guardianPhone: '+252 61 510 3002',
        address: 'Bondhere, Mogadishu',
        cls: class3,
        scores: { math: [37, null], english: [35, null], islamic: [38, null], science: [34, null] },
      },
      {
        fullName: 'Zakaria Ahmed Duale',
        email: 'zakaria@machadkaab.edu',
        gender: 'male',
        dob: '2008-12-03',
        guardianName: 'Ahmed Duale',
        guardianPhone: '+252 61 510 3003',
        address: 'Shibis, Mogadishu',
        cls: class3,
        scores: { math: [22, null], english: [25, null], islamic: [27, null], science: [21, null] },
      },

      // Mustawa 4 (Final Class — 2 students: Midterm published, Final marks entered, ready for Graduation trigger!)
      {
        fullName: 'Maryam Hussein Elmi',
        email: 'maryam@machadkaab.edu',
        gender: 'female',
        dob: '2007-01-18',
        guardianName: 'Hussein Elmi',
        guardianPhone: '+252 61 510 4001',
        address: 'Hodan, Mogadishu',
        cls: class4,
        scores: { math: [38, 56], english: [37, 54], islamic: [39, 58], cs: [36, 55] },
      },
      {
        fullName: 'Khadar Jama Roble',
        email: 'khadar@machadkaab.edu',
        gender: 'male',
        dob: '2007-10-08',
        guardianName: 'Jama Roble',
        guardianPhone: '+252 61 510 4002',
        address: 'Karaan, Mogadishu',
        cls: class4,
        scores: { math: [27, 42], english: [29, 43], islamic: [32, 46], cs: [30, 44] },
      },
    ];

    const createdStudents = [];
    for (const spec of studentSpecs) {
      const u = await User.create({
        fullName: spec.fullName,
        email: spec.email,
        password: 'Password123!',
        role: 'student',
        phone: spec.guardianPhone,
      });
      const studentId = await generateStudentId();
      const s = await Student.create({
        user: u._id,
        studentId,
        gender: spec.gender,
        dateOfBirth: new Date(spec.dob),
        guardianName: spec.guardianName,
        guardianPhone: spec.guardianPhone,
        address: spec.address,
        currentClass: spec.cls._id,
        currentAcademicYear: year2025._id,
        academicHistory: [
          {
            academicYear: year2025._id,
            class: spec.cls._id,
            outcome: 'enrolled',
            recordedAt: new Date('2025-09-05'),
          },
        ],
      });
      createdStudents.push({ user: u, student: s, spec });
    }

    // Helper to create Midterm & Final exams + results for a class
    const subjectLookup = { math, english, islamic, science, cs };

    // Max marks follow the default two-card distribution (30 + 70 = 100 each).
    const MAXES = { monthly1: 30, midterm: 70, monthly2: 30, final: 70 };
    const TYPE_TITLES = {
      monthly1: 'Monthly Exam 1',
      midterm: 'Midterm Exam',
      monthly2: 'Monthly Exam 2',
      final: 'Final Exam',
    };

    // Creates all four exams per subject and the matching marks for a Mustawa.
    // Legacy demo scores are [midterm/40, final/60]; they are rescaled to the new maxes.
    const seedClassExams = async (cls, subjectKeys, { publishMidterm, publishFinal }) => {
      const classStudents = createdStudents.filter(
        (item) => item.spec.cls._id.toString() === cls._id.toString()
      );
      const published = {
        monthly1: publishMidterm,
        midterm: publishMidterm,
        monthly2: publishFinal,
        final: publishFinal,
      };
      const dates = { monthly1: [2025, 9, 20], midterm: [2026, 0, 10], monthly2: [2026, 3, 10], final: [2026, 4, 15] };

      let dayOffset = 0;
      for (const key of subjectKeys) {
        const subj = subjectLookup[key];
        dayOffset += 1;
        const exams = {};
        for (const type of Object.keys(MAXES)) {
          const [y, m, d] = dates[type];
          exams[type] = await Examination.create({
            title: `${cls.name} ${subj.name} — ${TYPE_TITLES[type]}`,
            type,
            academicYear: year2025._id,
            class: cls._id,
            subject: subj._id,
            examDate: new Date(y, m, d + dayOffset),
            startTime: '08:30',
            durationMinutes: type === 'final' ? 120 : type === 'midterm' ? 90 : 60,
            room: `Hall ${cls.level}A`,
            maxMarks: MAXES[type],
            passMarks: MAXES[type] / 2,
            status: published[type] ? 'published' : 'completed',
            isPublished: published[type],
            publishedAt: published[type] ? new Date('2026-06-05') : null,
            publishedBy: published[type] ? adminUser._id : null,
            createdBy: adminUser._id,
          });
        }

        for (const item of classStudents) {
          const [midScore, finalScore] = item.spec.scores[key] || [null, null];
          const midPct = midScore != null ? midScore / 40 : null;
          const finalPct = finalScore != null ? finalScore / 60 : null;
          // Monthly marks track the student's level in the neighbouring exam (small deterministic variation).
          const wobble = (key.length % 3) - 1;
          const marks = {
            midterm: midPct != null ? Math.round(midPct * 70) : null,
            monthly1: midPct != null ? Math.min(30, Math.max(0, Math.round(midPct * 30) + wobble)) : null,
            final: finalPct != null ? Math.round(finalPct * 70) : null,
            monthly2:
              finalPct != null
                ? Math.min(30, Math.max(0, Math.round(finalPct * 30) + wobble))
                : midPct != null
                ? Math.round(midPct * 30)
                : null,
          };

          for (const type of Object.keys(MAXES)) {
            const score = marks[type];
            if (score === null || score === undefined) continue;
            const pct = Number(((score / MAXES[type]) * 100).toFixed(2));
            const resolved = rule.resolveGrade(pct);
            await Result.create({
              examination: exams[type]._id,
              student: item.student._id,
              academicYear: year2025._id,
              class: cls._id,
              subject: subj._id,
              examType: type,
              marksObtained: score,
              maxMarks: MAXES[type],
              percentage: pct,
              grade: resolved.grade,
              remark: resolved.remark,
              isPublished: published[type],
              enteredBy: teachers[0].user._id,
            });
          }
        }
      }
    };

    // Mustawa 1: Midterm & Final published -> run automatic promotion so promotion reports are populated!
    await seedClassExams(class1, ['math', 'english', 'islamic', 'science'], {
      publishMidterm: true,
      publishFinal: true,
    });

    // Mustawa 2: Midterm published, Final marks entered & awaiting Admin publish (demo live promotion!)
    await seedClassExams(class2, ['math', 'english', 'islamic', 'cs'], {
      publishMidterm: true,
      publishFinal: false,
    });

    // Mustawa 3: Midterm published, Final scheduled (marks not yet entered)
    await seedClassExams(class3, ['math', 'english', 'islamic', 'science'], {
      publishMidterm: true,
      publishFinal: false,
    });

    // Mustawa 4 (Final Class): Midterm & Final published -> triggers Graduate status & auto-prepares official Certificates!
    await seedClassExams(class4, ['math', 'english', 'islamic', 'cs'], {
      publishMidterm: true,
      publishFinal: true,
    });

    // 8. Seed 10 days of realistic Attendance across all classes BEFORE Mustawa 1 promotion
    const attendanceStatuses = ['present', 'present', 'present', 'present', 'present', 'late', 'absent', 'excused'];
    const today = new Date();
    for (let d = 1; d <= 10; d++) {
      const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - d));
      if (date.getUTCDay() === 5) continue; // Skip Friday
      for (let idx = 0; idx < createdStudents.length; idx++) {
        const item = createdStudents[idx];
        const status = attendanceStatuses[(idx * 3 + d) % attendanceStatuses.length];
        await Attendance.create({
          student: item.student._id,
          class: item.spec.cls._id,
          academicYear: year2025._id,
          date,
          status,
          remarks: status === 'late' ? 'Arrived 10 mins late' : status === 'excused' ? 'Medical note' : '',
          recordedBy: teachers[0].user._id,
        });
      }
    }

    // 9. Seed Fees: categories, invoices and receipts
    await FeeCategory.insertMany([
      { name: 'Monthly Tuition', amount: 50, frequency: 'monthly' },
      { name: 'Registration', amount: 25, frequency: 'one_time' },
    ]);
    const methods = ['EVC Plus', 'ZAAD', 'Bank Transfer', 'Cash'];
    for (let i = 0; i < createdStudents.length; i++) {
      const item = createdStudents[i];
      const tuition = item.spec.cls.tuitionFee;
      const invoice = await createInvoice({
        studentId: item.student._id,
        month: '2026-02',
        items: [{ title: 'Monthly Tuition', amount: tuition }],
        dueDate: new Date('2026-02-15'),
      });
      // A mix of paid, partial and unpaid bills.
      const amount = i % 4 === 0 || i % 4 === 3 ? tuition : i % 4 === 1 ? Math.round(tuition * 0.6) : 0;
      if (amount > 0) {
        await applyPayment({
          invoiceId: invoice._id,
          amount,
          method: methods[i % methods.length],
          paymentDate: new Date('2026-02-01'),
          userId: adminUser._id,
        });
      }
    }

    // 10. Execute Automatic Promotion for Mustawa 1 & Automatic Graduation + Certificate Preparation for Mustawa 4
    const promoResult = await executeClassPromotion({
      classId: class1._id,
      academicYearId: year2025._id,
      targetAcademicYearId: year2026._id,
      executedBy: adminUser._id,
      triggerType: 'automatic_on_publish',
    });

    const gradResult = await executeClassPromotion({
      classId: class4._id,
      academicYearId: year2025._id,
      targetAcademicYearId: year2026._id,
      executedBy: adminUser._id,
      triggerType: 'automatic_on_publish',
    });

    console.log('Mustawa 1 Automatic Promotion Seed Result:', {
      promoted: promoResult.promotedCount,
      failed: promoResult.failedCount,
      graduated: promoResult.graduatedCount,
    });
    console.log('Mustawa 4 Automatic Graduation & Certificate Seed Result:', {
      graduated: gradResult.graduatedCount,
      certificatesIssued: gradResult.certificatesIssuedCount,
    });

    // 11. Announcements
    await Announcement.insertMany([
      {
        title: 'Mustawa 1 Final Results & Automatic Promotions Published',
        message:
          'Final examination results for Mustawa 1 (2025-2026) have been reviewed and published. Students achieving 50% or above have been automatically promoted to Mustawa 2. Report cards are now available for download and printing.',
        type: 'result',
        targetRole: 'all',
        isPinned: true,
        createdBy: adminUser._id,
      },
      {
        title: 'Mustawa 4 Graduates — Official Graduation Certificates Ready!',
        message:
          'Congratulations to our Mustawa 4 (Final Class) Graduates for the 2025-2026 Academic Year! All passing graduates have been marked as Graduate and their official Graduation Certificates have been automatically prepared and are ready to view and print.',
        type: 'promotion',
        targetRole: 'all',
        isPinned: true,
        createdBy: adminUser._id,
      },
      {
        title: 'Mustawa 2 Final Marks Ready for Admin Review',
        message:
          'Teachers have completed entering Final Examination marks for Mustawa 2. Academic Office will verify and publish results this week, triggering automatic class promotion.',
        type: 'exam',
        targetRole: 'teacher',
        createdBy: adminUser._id,
      },
      {
        title: 'Tuition Balance Settlement Reminder',
        message:
          'Students and guardians with partial or pending tuition balances are kindly requested to settle fees via EVC Plus, Zaad, Bank Transfer, or the Finance Office before the start of the 2026-2027 academic session.',
        type: 'fee',
        targetRole: 'student',
        createdBy: adminUser._id,
      },
      {
        title: 'Welcome to MachadKaab Digital Academic Portal',
        message:
          'All examination schedules, attendance logs, fee receipts, academic performance analytics, and printable report cards are now unified inside MachadKaab IMS.',
        type: 'general',
        targetRole: 'all',
        createdBy: adminUser._id,
      },
    ]);

    console.log('\n==================================================');
    console.log('MachadKaab Database Seeded Successfully!');
    console.log('Demo Accounts (Password for all: Password123!):');
    console.log('  Super admin: superadmin@machadkaab.edu');
    console.log('  Admin:    admin@machadkaab.edu');
    console.log('  Teacher:  teacher@machadkaab.edu');
    console.log('  Student:  student@machadkaab.edu');
    console.log('  Graduate: maryam@machadkaab.edu (Mustawa 4 Graduate + Certificate)');
    console.log('==================================================\n');
};

// Clearing runs across every institute.
runUnscoped(seed);

