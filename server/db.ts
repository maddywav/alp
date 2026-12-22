import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'literacy_program.db');

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonth(): string {
  return getTodayIso().slice(0, 7);
}

function addDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function shiftMonth(isoMonth: string, deltaMonths: number): string {
  const [y, m] = isoMonth.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function formatMonthLabel(isoMonth: string): string {
  const parts = isoMonth.split('-').map(Number);
  if (parts.length !== 2 || parts.some(Number.isNaN)) return isoMonth;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
  return dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function levelFromScore(score: number): 'Beginner' | 'Intermediate' | 'Advanced' {
  if (score >= 75) return 'Advanced';
  if (score >= 45) return 'Intermediate';
  return 'Beginner';
}

export function defaultScoreForLevel(level: string): number {
  if (level === 'Advanced') return 85;
  if (level === 'Intermediate') return 60;
  return 30;
}

fs.mkdirSync(DATA_DIR, { recursive: true });
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS learners (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      age INTEGER NOT NULL CHECK(age >= 15 AND age <= 120),
      gender TEXT NOT NULL CHECK(gender IN ('Female', 'Male', 'Other')),
      village_name TEXT NOT NULL,
      contact_number TEXT NOT NULL DEFAULT '',
      preferred_language TEXT NOT NULL,
      registration_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Enrolled' CHECK(status IN ('Enrolled', 'Completed', 'Paused')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance_sessions (
      session_date TEXT PRIMARY KEY,
      topic TEXT NOT NULL DEFAULT 'Regular Literacy Class',
      facilitator TEXT NOT NULL DEFAULT 'Community Volunteer',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id TEXT NOT NULL,
      attendance_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Present', 'Absent')),
      recorded_at TEXT NOT NULL,
      UNIQUE(learner_id, attendance_date),
      FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS learning_progress (
      learner_id TEXT PRIMARY KEY,
      reading_level TEXT NOT NULL CHECK(reading_level IN ('Beginner', 'Intermediate', 'Advanced')) DEFAULT 'Beginner',
      reading_score INTEGER NOT NULL CHECK(reading_score >= 0 AND reading_score <= 100) DEFAULT 25,
      writing_level TEXT NOT NULL CHECK(writing_level IN ('Beginner', 'Intermediate', 'Advanced')) DEFAULT 'Beginner',
      writing_score INTEGER NOT NULL CHECK(writing_score >= 0 AND writing_score <= 100) DEFAULT 25,
      mathematics_level TEXT NOT NULL CHECK(mathematics_level IN ('Beginner', 'Intermediate', 'Advanced')) DEFAULT 'Beginner',
      mathematics_score INTEGER NOT NULL CHECK(mathematics_score >= 0 AND mathematics_score <= 100) DEFAULT 25,
      digital_literacy_level TEXT NOT NULL CHECK(digital_literacy_level IN ('Beginner', 'Intermediate', 'Advanced')) DEFAULT 'Beginner',
      digital_literacy_score INTEGER NOT NULL CHECK(digital_literacy_score >= 0 AND digital_literacy_score <= 100) DEFAULT 25,
      remarks TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS progress_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id TEXT NOT NULL,
      month_label TEXT NOT NULL,
      reading_score INTEGER NOT NULL CHECK(reading_score >= 0 AND reading_score <= 100),
      writing_score INTEGER NOT NULL CHECK(writing_score >= 0 AND writing_score <= 100),
      mathematics_score INTEGER NOT NULL CHECK(mathematics_score >= 0 AND mathematics_score <= 100),
      digital_literacy_score INTEGER NOT NULL CHECK(digital_literacy_score >= 0 AND digital_literacy_score <= 100),
      recorded_at TEXT NOT NULL,
      UNIQUE(learner_id, month_label),
      FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(attendance_date);
    CREATE INDEX IF NOT EXISTS idx_attendance_learner ON attendance_records(learner_id);
    CREATE INDEX IF NOT EXISTS idx_progress_history_month ON progress_history(month_label);
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM learners').get() as { cnt: number };
  if (countRow.cnt === 0) {
    seedSampleData();
  }
}

export function generateNextLearnerId(): string {
  const year = getTodayIso().slice(0, 4);
  const rows = db.prepare('SELECT id FROM learners').all() as Array<{ id: string }>;
  let maxSeq = 0;
  for (const row of rows) {
    const match = row.id.match(/(\d+)$/);
    if (match) {
      const seq = Number.parseInt(match[1], 10);
      if (seq > maxSeq) maxSeq = seq;
    }
  }
  return `ALP-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
}

function seedSampleData(): void {
  const today = getTodayIso();
  const currentMonth = today.slice(0, 7);
  const months = [
    shiftMonth(currentMonth, -3),
    shiftMonth(currentMonth, -2),
    shiftMonth(currentMonth, -1),
    currentMonth,
  ];
  const nowIso = new Date().toISOString();

  interface SeedLearner {
    id: string;
    full_name: string;
    age: number;
    gender: 'Female' | 'Male' | 'Other';
    village_name: string;
    contact_number: string;
    preferred_language: string;
    reg_offset: number;
    status: 'Enrolled' | 'Completed' | 'Paused';
    notes: string;
    scores: [number, number, number, number];
    baseOffset: [number, number, number, number];
    attendanceProfile: number; // probability of being present
    remarks: string;
  }

  const sampleLearners: SeedLearner[] = [
    {
      id: 'ALP-2026-001',
      full_name: 'Lakshmi Devi',
      age: 42,
      gender: 'Female',
      village_name: 'Bantwal',
      contact_number: '9845012410',
      preferred_language: 'Kannada',
      reg_offset: -98,
      status: 'Enrolled',
      notes: 'Runs a small tailoring unit; eager to read customer orders and use UPI safely.',
      scores: [86, 78, 82, 72],
      baseOffset: [46, 38, 44, 24],
      attendanceProfile: 0.94,
      remarks: 'Reads short paragraphs confidently and checks digital payment receipts independently.',
    },
    {
      id: 'ALP-2026-002',
      full_name: 'Ramesh Gowda',
      age: 51,
      gender: 'Male',
      village_name: 'Karkala',
      contact_number: '9900123845',
      preferred_language: 'Tulu',
      reg_offset: -95,
      status: 'Enrolled',
      notes: 'Dairy farmer tracking daily milk yield ledgers.',
      scores: [68, 62, 79, 54],
      baseOffset: [32, 28, 48, 20],
      attendanceProfile: 0.85,
      remarks: 'Strong arithmetic skills; practicing full sentence formation in weekly writing drills.',
    },
    {
      id: 'ALP-2026-003',
      full_name: 'Meenakshi Bhat',
      age: 36,
      gender: 'Female',
      village_name: 'Moodbidri',
      contact_number: '9448021750',
      preferred_language: 'Kannada',
      reg_offset: -92,
      status: 'Completed',
      notes: 'Graduated cohort mentor assisting newer village learners.',
      scores: [92, 88, 90, 84],
      baseOffset: [58, 52, 56, 38],
      attendanceProfile: 0.98,
      remarks: 'Completed all four foundational modules with distinction. Now volunteers as peer helper.',
    },
    {
      id: 'ALP-2026-004',
      full_name: 'Suresh Naik',
      age: 47,
      gender: 'Male',
      village_name: 'Belthangady',
      contact_number: '',
      preferred_language: 'Konkani',
      reg_offset: -86,
      status: 'Enrolled',
      notes: 'Works in plantation agriculture; evening attendance varies during harvest weeks.',
      scores: [34, 28, 42, 22],
      baseOffset: [16, 14, 22, 10],
      attendanceProfile: 0.48,
      remarks: 'Needs extra evening revision on vowel signs and basic smartphone menu navigation.',
    },
    {
      id: 'ALP-2026-005',
      full_name: 'Fatima Begum',
      age: 39,
      gender: 'Female',
      village_name: 'Bantwal',
      contact_number: '9740182311',
      preferred_language: 'Hindi',
      reg_offset: -80,
      status: 'Enrolled',
      notes: 'Self-help group treasurer keeping meeting minutes and savings passbooks.',
      scores: [79, 74, 84, 68],
      baseOffset: [42, 34, 48, 28],
      attendanceProfile: 0.92,
      remarks: 'Consistently finishes workbook exercises; ready for online banking safety practice.',
    },
    {
      id: 'ALP-2026-006',
      full_name: 'Narayan Poojary',
      age: 61,
      gender: 'Male',
      village_name: 'Karkala',
      contact_number: '9880451209',
      preferred_language: 'Tulu',
      reg_offset: -76,
      status: 'Enrolled',
      notes: 'Retired artisan learning to read bus boards, prescriptions, and voice messages.',
      scores: [40, 32, 48, 26],
      baseOffset: [18, 15, 28, 12],
      attendanceProfile: 0.62,
      remarks: 'Benefits from larger print flashcards and slower guided practice sessions.',
    },
    {
      id: 'ALP-2026-007',
      full_name: 'Kavitha Shetty',
      age: 29,
      gender: 'Female',
      village_name: 'Puttur',
      contact_number: '9611240982',
      preferred_language: 'Kannada',
      reg_offset: -70,
      status: 'Enrolled',
      notes: 'Mother of two school-going children; wants to support homework at home.',
      scores: [84, 80, 76, 82],
      baseOffset: [44, 38, 36, 40],
      attendanceProfile: 0.9,
      remarks: 'Fast progress in digital literacy and reading comprehension.',
    },
    {
      id: 'ALP-2026-008',
      full_name: 'Shankar Kulkarni',
      age: 55,
      gender: 'Male',
      village_name: 'Sullia',
      contact_number: '',
      preferred_language: 'Marathi',
      reg_offset: -66,
      status: 'Paused',
      notes: 'Temporarily relocated for seasonal roadwork; expected to rejoin next month.',
      scores: [46, 38, 52, 30],
      baseOffset: [26, 20, 32, 16],
      attendanceProfile: 0.52,
      remarks: 'Paused temporarily due to out-of-village work; follow-up call planned.',
    },
    {
      id: 'ALP-2026-009',
      full_name: 'Asha Kumari',
      age: 34,
      gender: 'Female',
      village_name: 'Moodbidri',
      contact_number: '9980331456',
      preferred_language: 'Hindi',
      reg_offset: -61,
      status: 'Enrolled',
      notes: 'Vegetable vendor aiming to calculate daily change accurately without help.',
      scores: [58, 52, 66, 48],
      baseOffset: [28, 24, 34, 18],
      attendanceProfile: 0.8,
      remarks: 'Steady weekly improvement across addition, subtraction, and price tags.',
    },
    {
      id: 'ALP-2026-010',
      full_name: 'Joseph D Souza',
      age: 48,
      gender: 'Male',
      village_name: 'Belthangady',
      contact_number: '9449118204',
      preferred_language: 'Konkani',
      reg_offset: -54,
      status: 'Enrolled',
      notes: 'Carpentry helper learning measurements and invoice reading.',
      scores: [64, 56, 74, 52],
      baseOffset: [34, 28, 42, 22],
      attendanceProfile: 0.82,
      remarks: 'Handles ruler measurements well; working on writing concise item lists.',
    },
    {
      id: 'ALP-2026-011',
      full_name: 'Parvathi Nair',
      age: 58,
      gender: 'Female',
      village_name: 'Puttur',
      contact_number: '',
      preferred_language: 'Malayalam',
      reg_offset: -49,
      status: 'Enrolled',
      notes: 'Attends with neighbor group; prefers oral repetition exercises.',
      scores: [30, 24, 36, 18],
      baseOffset: [16, 12, 22, 10],
      attendanceProfile: 0.56,
      remarks: 'Requires one-on-one alphabet tracing and recurring attendance reminders.',
    },
    {
      id: 'ALP-2026-012',
      full_name: 'Manjunath Acharya',
      age: 44,
      gender: 'Male',
      village_name: 'Sullia',
      contact_number: '9739004512',
      preferred_language: 'Kannada',
      reg_offset: -43,
      status: 'Enrolled',
      notes: 'Local grocery assistant wanting to log inventory digitally.',
      scores: [76, 70, 82, 74],
      baseOffset: [42, 36, 50, 32],
      attendanceProfile: 0.88,
      remarks: 'Comfortable reading printed bills and scanning QR codes.',
    },
    {
      id: 'ALP-2026-013',
      full_name: 'Savitri Bai',
      age: 46,
      gender: 'Female',
      village_name: 'Bantwal',
      contact_number: '9844712033',
      preferred_language: 'Tulu',
      reg_offset: -35,
      status: 'Enrolled',
      notes: 'Community kitchen helper seeking basic reading and phone calling independence.',
      scores: [52, 46, 54, 42],
      baseOffset: [28, 22, 30, 18],
      attendanceProfile: 0.78,
      remarks: 'Shows strong enthusiasm during smartphone contact-saving workshops.',
    },
    {
      id: 'ALP-2026-014',
      full_name: 'Harish Rai',
      age: 38,
      gender: 'Male',
      village_name: 'Puttur',
      contact_number: '9535887401',
      preferred_language: 'Kannada',
      reg_offset: -21,
      status: 'Enrolled',
      notes: 'Newer enrollee joining after seeing neighbors benefit from digital literacy classes.',
      scores: [38, 34, 44, 36],
      baseOffset: [24, 22, 30, 22],
      attendanceProfile: 0.7,
      remarks: 'Recent registration; scheduled for baseline reading fluency check-in.',
    },
  ];

  const insertLearner = db.prepare(`
    INSERT INTO learners (
      id, full_name, age, gender, village_name, contact_number,
      preferred_language, registration_date, status, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertProgress = db.prepare(`
    INSERT INTO learning_progress (
      learner_id, reading_level, reading_score, writing_level, writing_score,
      mathematics_level, mathematics_score, digital_literacy_level, digital_literacy_score,
      remarks, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertHistory = db.prepare(`
    INSERT INTO progress_history (
      learner_id, month_label, reading_score, writing_score,
      mathematics_score, digital_literacy_score, recorded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSession = db.prepare(`
    INSERT INTO attendance_sessions (session_date, topic, facilitator, created_at)
    VALUES (?, ?, ?, ?)
  `);

  const insertAttendance = db.prepare(`
    INSERT INTO attendance_records (learner_id, attendance_date, status, recorded_at)
    VALUES (?, ?, ?, ?)
  `);

  // Build 18 realistic session dates spread over the past ~75 days, ending on today
  const sessionOffsets = [
    -72, -68, -63, -58, -53, -47, -42, -37, -32, -28,
    -23, -19, -15, -12, -9, -6, -3, 0,
  ];
  const sessionTopics = [
    'Alphabet Sounds & Vowel Recognition',
    'Writing Personal Names & Village Addresses',
    'Everyday Addition & Market Change',
    'Making Calls & Saving Contacts on Smartphones',
    'Reading Health Notices & Bus Timetables',
    'Simple Sentence Formation Practice',
    'Subtraction & Household Budgeting',
    'Recognizing Safe UPI & Voice Messages',
    'Reading Short Folk Stories Aloud',
    'Filling Out Bank & Ration Forms',
    'Multiplication for Daily Wages & Weights',
    'WhatsApp Voice Notes & Emergency Numbers',
    'Comprehension Practice & Vocabulary Cards',
    'Letter Writing for Local Applications',
    'Understanding Measurements & Calendar Dates',
    'Reading Prescription Labels & Safety Signs',
    'Revision Workshop: Core Literacy Skills',
    'Monthly Community Review & Digital Practice',
  ];
  const facilitators = [
    'Ananya Rao',
    'Pradeep Shetty',
    'Divya Kulkarni',
    'Ananya Rao',
    'Rohan Alva',
    'Divya Kulkarni',
  ];

  // Deterministic pseudo-random helper so demo data looks realistic and consistent
  function hashFraction(seed: string): number {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 1000) / 1000;
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    for (const learner of sampleLearners) {
      const regDate = addDays(today, learner.reg_offset);
      insertLearner.run(
        learner.id,
        learner.full_name,
        learner.age,
        learner.gender,
        learner.village_name,
        learner.contact_number,
        learner.preferred_language,
        regDate,
        learner.status,
        learner.notes,
        nowIso,
        nowIso,
      );

      const [rScore, wScore, mScore, dScore] = learner.scores;
      insertProgress.run(
        learner.id,
        levelFromScore(rScore),
        rScore,
        levelFromScore(wScore),
        wScore,
        levelFromScore(mScore),
        mScore,
        levelFromScore(dScore),
        dScore,
        learner.remarks,
        nowIso,
      );

      // 4 monthly snapshots leading smoothly to current scores
      months.forEach((monthStr, idx) => {
        const t = idx / (months.length - 1); // 0 -> 1
        const r = Math.round(learner.baseOffset[0] + (rScore - learner.baseOffset[0]) * t);
        const w = Math.round(learner.baseOffset[1] + (wScore - learner.baseOffset[1]) * t);
        const m = Math.round(learner.baseOffset[2] + (mScore - learner.baseOffset[2]) * t);
        const d = Math.round(learner.baseOffset[3] + (dScore - learner.baseOffset[3]) * t);
        insertHistory.run(learner.id, monthStr, r, w, m, d, nowIso);
      });
    }

    sessionOffsets.forEach((offset, idx) => {
      const sessionDate = addDays(today, offset);
      insertSession.run(
        sessionDate,
        sessionTopics[idx % sessionTopics.length],
        facilitators[idx % facilitators.length],
        nowIso,
      );

      for (const learner of sampleLearners) {
        const regDate = addDays(today, learner.reg_offset);
        if (sessionDate < regDate) continue;
        // Slight boost on recent sessions to illustrate growing engagement
        const trendBoost = idx >= 12 ? 0.06 : 0;
        const p = Math.min(0.98, learner.attendanceProfile + trendBoost);
        const isPresent = hashFraction(`${learner.id}:${sessionDate}`) <= p;
        insertAttendance.run(
          learner.id,
          sessionDate,
          isPresent ? 'Present' : 'Absent',
          nowIso,
        );
      }
    });

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
