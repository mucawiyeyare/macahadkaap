# MachadKaab — Institute Management System (MERN Stack)

A complete, role-based Institute Management System built with **MongoDB, Express.js, React.js, Tailwind CSS, Recharts, and Node.js**.

## Core Features

### Role-Based Access Control (JWT + bcrypt)
- **Admin**: Full CRUD for Students, Teachers, Classes, Subjects, Academic Years, Examinations, Grading/Promotion Rules, Attendance, Fee Payments, Announcements, and System Users.
- **Teacher**: Restricted strictly to assigned `(Class, Subject)` responsibilities — view assigned classes/students, enter & update examination marks (until published), record daily attendance, and monitor student performance.
- **Student**: View personal profile & class, published examination results & grades, attendance logs, fee/payment status, promotion history, and download/print official examination report cards.

### Academic Management
- **Academic years**: one active year at a time; previous years are kept as `completed` history. After the Final exams of a year are published, the next year (e.g. 2028-2029) is **created automatically**, inherits the subject configuration, and becomes active once every Mustawa's Finals are published.
- **Mustawa 1-4** (stored as Classes): subjects are configured **per Mustawa per academic year** (Academics → Yearly Subjects). Duplicate assignments are blocked by a unique index.
- **Exam creation**: pick academic year, exam type, date and total marks, then tick the Mustawas (or all four). An exam is created for **every subject assigned to that Mustawa for that year**; existing exams are skipped (unique per year + Mustawa + type + subject). Marks above the maximum are rejected.
- **Two result cards per student**: *First Assessment* = Monthly 1 + Midterm (100%) and *Second Assessment* = Monthly 2 + Final (100%). A card shows its total, percentage and grade only when every subject has both marks; otherwise it is marked **Incomplete** with the missing marks highlighted. The default 30/70 + 30/70 distribution is configurable in Settings (each card must total 100).
- **Promotion** uses all four exams and holds back any student whose cards are incomplete (re-run once marks are entered).
- **Automatic promotion**: publishing a Mustawa's Final results promotes passing students (1→2→3→4), keeps failing students in place, and marks Mustawa 4 passers **Graduated** (graduation year + date recorded). Idempotent: unique index `{ student, academicYear, fromClass }`; nothing is overwritten (history lives in `PromotionRecord` and `Student.academicHistory`).
- **Graduation certificate**: auto-issued with student name, student ID, institution, graduation date and certificate number; preview, print, or download as PDF.
- Pass mark and default max marks (monthly / midterm / final) are configurable in Settings.

## Project Structure

```
machadkaap/
├── backend/
│   ├── src/
│   │   ├── config/          # MongoDB connection
│   │   ├── middleware/      # JWT auth, RBAC, validation & error handling
│   │   ├── models/          # Mongoose schemas (13 collections)
│   │   ├── routes/          # REST API routes
│   │   ├── services/        # Automatic promotion & combined score engine
│   │   ├── seed/            # Comprehensive demo seed script
│   │   ├── utils/           # Atomic ID & receipt generators
│   │   └── server.js
│   └── .env
└── frontend/
    ├── src/
    │   ├── components/      # Responsive layout, ProtectedRoute, UI primitives
    │   ├── context/         # AuthContext
    │   ├── pages/           # Admin, Teacher, Student & Report Card views
    │   ├── services/        # Axios client with JWT interceptors
    │   └── App.jsx
    └── .env
```

## Quick Start

### 1. Prerequisites
- Node.js 18+
- Local or Atlas MongoDB running (default: `mongodb://127.0.0.1:27017/machadkaab`)

### 2. Backend Setup
```bash
cd backend
npm install
npm run seed      # Seeds classes, subjects, users, exams, attendance & payments
npm run dev       # Runs Express API on http://localhost:4000
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev       # Runs React + Vite app on http://localhost:5173
```

## Demo Login Credentials (Seeded)
Password for all demo accounts: `Password123!`

| Role    | Email                      | Notes                                             |
|---------|----------------------------|---------------------------------------------------|
| Admin   | `admin@machadkaab.edu`     | Full system access + live auto-promotion hub      |
| Teacher | `teacher@machadkaab.edu`   | Assigned to Mustawa 1/2/4 Math & Computer Science   |
| Student | `student@machadkaab.edu`   | Published results, Mustawa 1 → Mustawa 2 promotion    |
