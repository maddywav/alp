import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  db,
  initDatabase,
  generateNextLearnerId,
  getTodayIso,
  getCurrentMonth,
  formatShortDate,
  formatMonthLabel,
  levelFromScore,
  defaultScoreForLevel,
} from './server/db.ts';

initDatabase();

const app = express();
app.use(express.json({ limit: '1mb' }));

const VALID_GENDERS = new Set(['Female', 'Male', 'Other']);
const VALID_STATUSES = new Set(['Enrolled', 'Completed', 'Paused']);
const VALID_LEVELS = new Set(['Beginner', 'Intermediate', 'Advanced']);
const VALID_ATTENDANCE = new Set(['Present', 'Absent']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_MONTH_RE = /^\d{4}-\d{2}$/;

interface RawLearnerRow {
  id: string;
  full_name: string;
  age: number;
  gender: 'Female' | 'Male' | 'Other';
  village_name: string;
  contact_number: string;
  preferred_language: string;
  registration_date: string;
  status: 'Enrolled' | 'Completed' | 'Paused';
  notes: string;
  created_at: string;
  updated_at: string;
  total_sessions: number;
  present_sessions: number;
  reading_level: 'Beginner' | 'Intermediate' | 'Advanced';
  reading_score: number;
  writing_level: 'Beginner' | 'Intermediate' | 'Advanced';
  writing_score: number;
  mathematics_level: 'Beginner' | 'Intermediate' | 'Advanced';
  mathematics_score: number;
  digital_literacy_level: 'Beginner' | 'Intermediate' | 'Advanced';
  digital_literacy_score: number;
  progress_remarks: string;
  progress_updated_at: string;
}

function enrichLearner(row: RawLearnerRow) {
  const totalSessions = Number(row.total_sessions || 0);
  const presentSessions = Number(row.present_sessions || 0);
  const attendanceRate = totalSessions > 0 ? Math.round((presentSessions / totalSessions) * 100) : 0;

  const rScore = Number(row.reading_score ?? 25);
  const wScore = Number(row.writing_score ?? 25);
  const mScore = Number(row.mathematics_score ?? 25);
  const dScore = Number(row.digital_literacy_score ?? 25);
  const overallProgress = Math.round((rScore + wScore + mScore + dScore) / 4);

  const supportReasons: string[] = [];
  if (totalSessions >= 3 && attendanceRate < 65) {
    supportReasons.push(`Low attendance (${attendanceRate}%)`);
  }
  if (overallProgress < 48) {
    supportReasons.push(`Overall progress below target (${overallProgress}%)`);
  }
  const beginnerCategories: string[] = [];
  if ((row.reading_level || 'Beginner') === 'Beginner') beginnerCategories.push('Reading');
  if ((row.writing_level || 'Beginner') === 'Beginner') beginnerCategories.push('Writing');
  if ((row.mathematics_level || 'Beginner') === 'Beginner') beginnerCategories.push('Mathematics');
  if ((row.digital_literacy_level || 'Beginner') === 'Beginner') beginnerCategories.push('Digital Literacy');
  if (beginnerCategories.length >= 3) {
    supportReasons.push(`Beginner in ${beginnerCategories.length} of 4 categories`);
  }

  return {
    id: row.id,
    full_name: row.full_name,
    age: Number(row.age),
    gender: row.gender,
    village_name: row.village_name,
    contact_number: row.contact_number || '',
    preferred_language: row.preferred_language,
    registration_date: row.registration_date,
    status: row.status,
    notes: row.notes || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
    total_sessions: totalSessions,
    present_sessions: presentSessions,
    attendance_rate: attendanceRate,
    reading_level: row.reading_level || 'Beginner',
    reading_score: rScore,
    writing_level: row.writing_level || 'Beginner',
    writing_score: wScore,
    mathematics_level: row.mathematics_level || 'Beginner',
    mathematics_score: mScore,
    digital_literacy_level: row.digital_literacy_level || 'Beginner',
    digital_literacy_score: dScore,
    overall_progress: overallProgress,
    progress_remarks: row.progress_remarks || '',
    progress_updated_at: row.progress_updated_at || row.updated_at,
    needs_support: row.status !== 'Completed' && supportReasons.length > 0,
    support_reasons: supportReasons,
  };
}

function fetchAllEnrichedLearners() {
  const rows = db.prepare(`
    SELECT
      l.id,
      l.full_name,
      l.age,
      l.gender,
      l.village_name,
      l.contact_number,
      l.preferred_language,
      l.registration_date,
      l.status,
      l.notes,
      l.created_at,
      l.updated_at,
      COALESCE(att.total_sessions, 0) AS total_sessions,
      COALESCE(att.present_sessions, 0) AS present_sessions,
      COALESCE(p.reading_level, 'Beginner') AS reading_level,
      COALESCE(p.reading_score, 25) AS reading_score,
      COALESCE(p.writing_level, 'Beginner') AS writing_level,
      COALESCE(p.writing_score, 25) AS writing_score,
      COALESCE(p.mathematics_level, 'Beginner') AS mathematics_level,
      COALESCE(p.mathematics_score, 25) AS mathematics_score,
      COALESCE(p.digital_literacy_level, 'Beginner') AS digital_literacy_level,
      COALESCE(p.digital_literacy_score, 25) AS digital_literacy_score,
      COALESCE(p.remarks, '') AS progress_remarks,
      COALESCE(p.updated_at, l.updated_at) AS progress_updated_at
    FROM learners l
    LEFT JOIN learning_progress p ON p.learner_id = l.id
    LEFT JOIN (
      SELECT
        learner_id,
        COUNT(*) AS total_sessions,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS present_sessions
      FROM attendance_records
      GROUP BY learner_id
    ) att ON att.learner_id = l.id
    ORDER BY l.id ASC
  `).all() as unknown as RawLearnerRow[];

  return rows.map(enrichLearner);
}

function getAvailableMonths(): string[] {
  const months = new Set<string>();
  const sRows = db.prepare("SELECT DISTINCT substr(session_date, 1, 7) AS m FROM attendance_sessions").all() as Array<{ m: string }>;
  const hRows = db.prepare("SELECT DISTINCT month_label AS m FROM progress_history").all() as Array<{ m: string }>;
  for (const r of sRows) if (r.m) months.add(r.m);
  for (const r of hRows) if (r.m) months.add(r.m);
  months.add(getCurrentMonth());
  return Array.from(months).sort().reverse();
}

function buildMonthlyAttendanceReport(month: string) {
  const safeMonth = ISO_MONTH_RE.test(month) ? month : getCurrentMonth();
  const learners = fetchAllEnrichedLearners();
  const monthSessions = db.prepare(`
    SELECT session_date
    FROM attendance_sessions
    WHERE substr(session_date, 1, 7) = ?
    ORDER BY session_date ASC
  `).all(safeMonth) as Array<{ session_date: string }>;
  const sessionDates = monthSessions.map((r) => r.session_date);

  const monthRecords = db.prepare(`
    SELECT learner_id, attendance_date, status
    FROM attendance_records
    WHERE substr(attendance_date, 1, 7) = ?
  `).all(safeMonth) as Array<{ learner_id: string; attendance_date: string; status: 'Present' | 'Absent' }>;

  const recordMap = new Map<string, Record<string, 'Present' | 'Absent'>>();
  for (const rec of monthRecords) {
    let inner = recordMap.get(rec.learner_id);
    if (!inner) {
      inner = {};
      recordMap.set(rec.learner_id, inner);
    }
    inner[rec.attendance_date] = rec.status;
  }

  let totalPresent = 0;
  let totalAbsent = 0;
  let perfectAttendanceCount = 0;

  const learnerRows = learners.map((learner) => {
    const records = recordMap.get(learner.id) || {};
    let presentCount = 0;
    let absentCount = 0;
    for (const status of Object.values(records)) {
      if (status === 'Present') presentCount += 1;
      else if (status === 'Absent') absentCount += 1;
    }
    const markedCount = presentCount + absentCount;
    const monthlyRate = markedCount > 0 ? Math.round((presentCount / markedCount) * 100) : 0;
    totalPresent += presentCount;
    totalAbsent += absentCount;
    if (markedCount > 0 && absentCount === 0) {
      perfectAttendanceCount += 1;
    }
    return {
      learner_id: learner.id,
      full_name: learner.full_name,
      village_name: learner.village_name,
      status: learner.status,
      present_count: presentCount,
      absent_count: absentCount,
      marked_count: markedCount,
      monthly_rate: monthlyRate,
      cumulative_rate: learner.attendance_rate,
      records,
    };
  });

  const totalMarked = totalPresent + totalAbsent;
  const averageRate = totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 100) : 0;

  return {
    month: safeMonth,
    availableMonths: getAvailableMonths(),
    sessionDates,
    summary: {
      totalSessions: sessionDates.length,
      averageRate,
      totalPresent,
      totalAbsent,
      perfectAttendanceCount,
    },
    learners: learnerRows,
  };
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function clampScore(input: unknown, fallback: number): number {
  const num = Number(input);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', database: 'sqlite', today: getTodayIso() });
});

app.get('/api/dashboard', (_req, res) => {
  try {
    const today = getTodayIso();
    const learners = fetchAllEnrichedLearners();
    const totalClassesRow = db.prepare('SELECT COUNT(*) AS cnt FROM attendance_sessions').get() as { cnt: number };

    const todayRow = db.prepare(`
      SELECT
        COUNT(*) AS total_marked,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS present_count
      FROM attendance_records
      WHERE attendance_date = ?
    `).get(today) as { total_marked: number; present_count: number | null };

    const todayTotalMarked = Number(todayRow.total_marked || 0);
    const todayPresent = Number(todayRow.present_count || 0);
    const todayAttendanceRate =
      todayTotalMarked > 0 ? Math.round((todayPresent / todayTotalMarked) * 100) : null;

    const currentlyEnrolled = learners.filter((l) => l.status === 'Enrolled').length;
    const completedCount = learners.filter((l) => l.status === 'Completed').length;
    const pausedCount = learners.filter((l) => l.status === 'Paused').length;

    const overallProgressAvg =
      learners.length > 0
        ? Math.round(learners.reduce((acc, l) => acc + l.overall_progress, 0) / learners.length)
        : 0;

    const learnersWithAttendance = learners.filter((l) => l.total_sessions > 0);
    const overallAttendanceAvg =
      learnersWithAttendance.length > 0
        ? Math.round(
            learnersWithAttendance.reduce((acc, l) => acc + l.attendance_rate, 0) /
              learnersWithAttendance.length,
          )
        : 0;

    const supportList = learners
      .filter((l) => l.needs_support)
      .sort((a, b) => a.overall_progress - b.overall_progress || a.attendance_rate - b.attendance_rate);

    // Recent attendance trend (last 12 sessions)
    const trendRows = db.prepare(`
      SELECT
        s.session_date AS date,
        SUM(CASE WHEN r.status = 'Present' THEN 1 ELSE 0 END) AS present,
        SUM(CASE WHEN r.status = 'Absent' THEN 1 ELSE 0 END) AS absent,
        COUNT(r.id) AS total
      FROM attendance_sessions s
      LEFT JOIN attendance_records r ON r.attendance_date = s.session_date
      GROUP BY s.session_date
      ORDER BY s.session_date DESC
      LIMIT 12
    `).all() as Array<{ date: string; present: number | null; absent: number | null; total: number }>;

    const attendanceTrend = trendRows.reverse().map((row) => {
      const present = Number(row.present || 0);
      const absent = Number(row.absent || 0);
      const total = Number(row.total || 0);
      return {
        date: row.date,
        label: formatShortDate(row.date),
        present,
        absent,
        total,
        rate: total > 0 ? Math.round((present / total) * 100) : 0,
      };
    });

    // Monthly learning progress trend from progress_history
    const progressRows = db.prepare(`
      SELECT
        month_label,
        AVG(reading_score) AS reading,
        AVG(writing_score) AS writing,
        AVG(mathematics_score) AS mathematics,
        AVG(digital_literacy_score) AS digital_literacy
      FROM progress_history
      GROUP BY month_label
      ORDER BY month_label ASC
    `).all() as Array<{
      month_label: string;
      reading: number;
      writing: number;
      mathematics: number;
      digital_literacy: number;
    }>;

    const progressTrend = progressRows.map((row) => {
      const reading = Math.round(row.reading || 0);
      const writing = Math.round(row.writing || 0);
      const mathematics = Math.round(row.mathematics || 0);
      const digital_literacy = Math.round(row.digital_literacy || 0);
      return {
        month: row.month_label,
        label: formatMonthLabel(row.month_label),
        reading,
        writing,
        mathematics,
        digital_literacy,
        overall: Math.round((reading + writing + mathematics + digital_literacy) / 4),
      };
    });

    const categoryMeta = [
      { category: 'Reading', key: 'reading' as const, levelField: 'reading_level' as const, scoreField: 'reading_score' as const },
      { category: 'Writing', key: 'writing' as const, levelField: 'writing_level' as const, scoreField: 'writing_score' as const },
      { category: 'Mathematics', key: 'mathematics' as const, levelField: 'mathematics_level' as const, scoreField: 'mathematics_score' as const },
      { category: 'Digital Literacy', key: 'digital_literacy' as const, levelField: 'digital_literacy_level' as const, scoreField: 'digital_literacy_score' as const },
    ];

    const categoryDistribution = categoryMeta.map((meta) => {
      let beginner = 0;
      let intermediate = 0;
      let advanced = 0;
      let totalScore = 0;
      for (const l of learners) {
        const lvl = l[meta.levelField];
        if (lvl === 'Advanced') advanced += 1;
        else if (lvl === 'Intermediate') intermediate += 1;
        else beginner += 1;
        totalScore += l[meta.scoreField];
      }
      return {
        category: meta.category,
        key: meta.key,
        beginner,
        intermediate,
        advanced,
        averageScore: learners.length > 0 ? Math.round(totalScore / learners.length) : 0,
      };
    });

    const villageMap = new Map<string, { learners: number; enrolled: number; attSum: number; attCount: number; progSum: number }>();
    const languagesSet = new Set<string>();
    for (const l of learners) {
      languagesSet.add(l.preferred_language);
      const curr = villageMap.get(l.village_name) || { learners: 0, enrolled: 0, attSum: 0, attCount: 0, progSum: 0 };
      curr.learners += 1;
      if (l.status === 'Enrolled') curr.enrolled += 1;
      if (l.total_sessions > 0) {
        curr.attSum += l.attendance_rate;
        curr.attCount += 1;
      }
      curr.progSum += l.overall_progress;
      villageMap.set(l.village_name, curr);
    }

    const villageSummary = Array.from(villageMap.entries())
      .map(([village, stat]) => ({
        village,
        learners: stat.learners,
        enrolled: stat.enrolled,
        attendance_rate: stat.attCount > 0 ? Math.round(stat.attSum / stat.attCount) : 0,
        avg_progress: stat.learners > 0 ? Math.round(stat.progSum / stat.learners) : 0,
      }))
      .sort((a, b) => b.learners - a.learners || a.village.localeCompare(b.village));

    const recentRegistrations = [...learners]
      .sort((a, b) => b.registration_date.localeCompare(a.registration_date) || b.id.localeCompare(a.id))
      .slice(0, 5);

    res.json({
      today,
      kpis: {
        totalRegistered: learners.length,
        totalClassesConducted: Number(totalClassesRow.cnt || 0),
        todayAttendanceRate,
        todayPresent,
        todayTotalMarked,
        currentlyEnrolled,
        completedCount,
        pausedCount,
        overallProgressAvg,
        overallAttendanceAvg,
        needsSupportCount: supportList.length,
      },
      attendanceTrend,
      progressTrend,
      categoryDistribution,
      villageSummary,
      supportPreview: supportList.slice(0, 5),
      recentRegistrations,
      availableVillages: villageSummary.map((v) => v.village).sort(),
      availableLanguages: Array.from(languagesSet).sort(),
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard data.' });
  }
});

app.get('/api/learners/next-id', (_req, res) => {
  res.json({ nextId: generateNextLearnerId(), today: getTodayIso() });
});

app.get('/api/learners', (req, res) => {
  try {
    const search = cleanText(req.query.search, 120).toLowerCase();
    const village = cleanText(req.query.village, 80);
    const language = cleanText(req.query.language, 60);
    const status = cleanText(req.query.status, 30);

    let list = fetchAllEnrichedLearners();
    if (search) {
      list = list.filter(
        (l) =>
          l.id.toLowerCase().includes(search) ||
          l.full_name.toLowerCase().includes(search) ||
          l.village_name.toLowerCase().includes(search) ||
          l.preferred_language.toLowerCase().includes(search) ||
          l.contact_number.toLowerCase().includes(search),
      );
    }
    if (village && village !== 'All') {
      list = list.filter((l) => l.village_name === village);
    }
    if (language && language !== 'All') {
      list = list.filter((l) => l.preferred_language === language);
    }
    if (status && status !== 'All') {
      list = list.filter((l) => l.status === status);
    }

    res.json({ learners: list });
  } catch (err) {
    console.error('Get learners error:', err);
    res.status(500).json({ error: 'Failed to fetch learners.' });
  }
});

app.get('/api/learners/:id', (req, res) => {
  try {
    const id = cleanText(req.params.id, 40);
    const learners = fetchAllEnrichedLearners();
    const learner = learners.find((l) => l.id === id);
    if (!learner) {
      res.status(404).json({ error: 'Learner not found.' });
      return;
    }

    const attendanceHistory = db.prepare(`
      SELECT
        r.attendance_date,
        r.status,
        COALESCE(s.topic, 'Regular Literacy Class') AS topic
      FROM attendance_records r
      LEFT JOIN attendance_sessions s ON s.session_date = r.attendance_date
      WHERE r.learner_id = ?
      ORDER BY r.attendance_date DESC
    `).all(id) as Array<{ attendance_date: string; status: 'Present' | 'Absent'; topic: string }>;

    const historyRows = db.prepare(`
      SELECT month_label, reading_score, writing_score, mathematics_score, digital_literacy_score
      FROM progress_history
      WHERE learner_id = ?
      ORDER BY month_label ASC
    `).all(id) as Array<{
      month_label: string;
      reading_score: number;
      writing_score: number;
      mathematics_score: number;
      digital_literacy_score: number;
    }>;

    const progressHistory = historyRows.map((h) => ({
      month_label: h.month_label,
      label: formatMonthLabel(h.month_label),
      reading_score: h.reading_score,
      writing_score: h.writing_score,
      mathematics_score: h.mathematics_score,
      digital_literacy_score: h.digital_literacy_score,
      overall_score: Math.round(
        (h.reading_score + h.writing_score + h.mathematics_score + h.digital_literacy_score) / 4,
      ),
    }));

    res.json({ learner, attendanceHistory, progressHistory });
  } catch (err) {
    console.error('Get learner detail error:', err);
    res.status(500).json({ error: 'Failed to load learner details.' });
  }
});

app.post('/api/learners', (req, res) => {
  try {
    const fullName = cleanText(req.body?.full_name, 100);
    const age = Number(req.body?.age);
    const gender = cleanText(req.body?.gender, 20);
    const villageName = cleanText(req.body?.village_name, 80);
    const contactNumber = cleanText(req.body?.contact_number, 25);
    const preferredLanguage = cleanText(req.body?.preferred_language, 60);
    const registrationDate = cleanText(req.body?.registration_date, 10) || getTodayIso();
    const status = cleanText(req.body?.status, 20) || 'Enrolled';
    const notes = cleanText(req.body?.notes, 400);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter the learner’s full name (at least 2 characters).' });
      return;
    }
    if (!Number.isInteger(age) || age < 15 || age > 120) {
      res.status(400).json({ error: 'Please enter a valid age between 15 and 120.' });
      return;
    }
    if (!VALID_GENDERS.has(gender)) {
      res.status(400).json({ error: 'Please select a valid gender.' });
      return;
    }
    if (villageName.length < 2) {
      res.status(400).json({ error: 'Please enter the village name.' });
      return;
    }
    if (preferredLanguage.length < 2) {
      res.status(400).json({ error: 'Please select or enter a preferred language.' });
      return;
    }
    if (!ISO_DATE_RE.test(registrationDate)) {
      res.status(400).json({ error: 'Registration date must be in YYYY-MM-DD format.' });
      return;
    }
    if (!VALID_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid enrollment status.' });
      return;
    }
    if (contactNumber && !/^[+\d\s()-]{6,20}$/.test(contactNumber)) {
      res.status(400).json({ error: 'Please enter a valid contact number or leave it blank.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const monthLabel = registrationDate.slice(0, 7);
    let createdId = '';

    db.exec('BEGIN TRANSACTION;');
    try {
      createdId = generateNextLearnerId();
      db.prepare(`
        INSERT INTO learners (
          id, full_name, age, gender, village_name, contact_number,
          preferred_language, registration_date, status, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        createdId,
        fullName,
        age,
        gender,
        villageName,
        contactNumber,
        preferredLanguage,
        registrationDate,
        status,
        notes,
        nowIso,
        nowIso,
      );

      db.prepare(`
        INSERT INTO learning_progress (
          learner_id, reading_level, reading_score, writing_level, writing_score,
          mathematics_level, mathematics_score, digital_literacy_level, digital_literacy_score,
          remarks, updated_at
        ) VALUES (?, 'Beginner', 25, 'Beginner', 25, 'Beginner', 25, 'Beginner', 25, ?, ?)
      `).run(createdId, 'Initial baseline created at registration.', nowIso);

      db.prepare(`
        INSERT INTO progress_history (
          learner_id, month_label, reading_score, writing_score,
          mathematics_score, digital_literacy_score, recorded_at
        ) VALUES (?, ?, 25, 25, 25, 25, ?)
      `).run(createdId, monthLabel, nowIso);

      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const created = fetchAllEnrichedLearners().find((l) => l.id === createdId);
    res.status(201).json({ learner: created });
  } catch (err) {
    console.error('Create learner error:', err);
    res.status(500).json({ error: 'Failed to register learner.' });
  }
});

app.put('/api/learners/:id', (req, res) => {
  try {
    const id = cleanText(req.params.id, 40);
    const existing = db.prepare('SELECT id FROM learners WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Learner not found.' });
      return;
    }

    const fullName = cleanText(req.body?.full_name, 100);
    const age = Number(req.body?.age);
    const gender = cleanText(req.body?.gender, 20);
    const villageName = cleanText(req.body?.village_name, 80);
    const contactNumber = cleanText(req.body?.contact_number, 25);
    const preferredLanguage = cleanText(req.body?.preferred_language, 60);
    const registrationDate = cleanText(req.body?.registration_date, 10);
    const status = cleanText(req.body?.status, 20) || 'Enrolled';
    const notes = cleanText(req.body?.notes, 400);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter the learner’s full name.' });
      return;
    }
    if (!Number.isInteger(age) || age < 15 || age > 120) {
      res.status(400).json({ error: 'Please enter a valid age between 15 and 120.' });
      return;
    }
    if (!VALID_GENDERS.has(gender)) {
      res.status(400).json({ error: 'Please select a valid gender.' });
      return;
    }
    if (villageName.length < 2) {
      res.status(400).json({ error: 'Please enter the village name.' });
      return;
    }
    if (preferredLanguage.length < 2) {
      res.status(400).json({ error: 'Please enter a preferred language.' });
      return;
    }
    if (!ISO_DATE_RE.test(registrationDate)) {
      res.status(400).json({ error: 'Registration date must be in YYYY-MM-DD format.' });
      return;
    }
    if (!VALID_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid enrollment status.' });
      return;
    }
    if (contactNumber && !/^[+\d\s()-]{6,20}$/.test(contactNumber)) {
      res.status(400).json({ error: 'Please enter a valid contact number or leave it blank.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare(`
      UPDATE learners
      SET full_name = ?, age = ?, gender = ?, village_name = ?, contact_number = ?,
          preferred_language = ?, registration_date = ?, status = ?, notes = ?, updated_at = ?
      WHERE id = ?
    `).run(
      fullName,
      age,
      gender,
      villageName,
      contactNumber,
      preferredLanguage,
      registrationDate,
      status,
      notes,
      nowIso,
      id,
    );

    const updated = fetchAllEnrichedLearners().find((l) => l.id === id);
    res.json({ learner: updated });
  } catch (err) {
    console.error('Update learner error:', err);
    res.status(500).json({ error: 'Failed to update learner.' });
  }
});

app.delete('/api/learners/:id', (req, res) => {
  try {
    const id = cleanText(req.params.id, 40);
    const result = db.prepare('DELETE FROM learners WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Learner not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (err) {
    console.error('Delete learner error:', err);
    res.status(500).json({ error: 'Failed to delete learner.' });
  }
});

app.get('/api/attendance', (req, res) => {
  try {
    const dateParam = cleanText(req.query.date, 10);
    const date = ISO_DATE_RE.test(dateParam) ? dateParam : getTodayIso();

    const sessionRow = db.prepare(`
      SELECT session_date, topic, facilitator
      FROM attendance_sessions
      WHERE session_date = ?
    `).get(date) as { session_date: string; topic: string; facilitator: string } | undefined;

    const dayRecords = db.prepare(`
      SELECT learner_id, status
      FROM attendance_records
      WHERE attendance_date = ?
    `).all(date) as Array<{ learner_id: string; status: 'Present' | 'Absent' }>;

    const dayMap = new Map<string, 'Present' | 'Absent'>();
    for (const r of dayRecords) dayMap.set(r.learner_id, r.status);

    const learners = fetchAllEnrichedLearners();
    const rows = learners.map((l) => ({
      learner_id: l.id,
      full_name: l.full_name,
      village_name: l.village_name,
      preferred_language: l.preferred_language,
      learner_status: l.status,
      status: dayMap.get(l.id) ?? null,
      present_sessions: l.present_sessions,
      total_sessions: l.total_sessions,
      attendance_rate: l.attendance_rate,
    }));

    const recentSessions = db.prepare(`
      SELECT
        s.session_date,
        s.topic,
        s.facilitator,
        SUM(CASE WHEN r.status = 'Present' THEN 1 ELSE 0 END) AS present_count,
        SUM(CASE WHEN r.status = 'Absent' THEN 1 ELSE 0 END) AS absent_count,
        COUNT(r.id) AS marked_count
      FROM attendance_sessions s
      LEFT JOIN attendance_records r ON r.attendance_date = s.session_date
      GROUP BY s.session_date
      ORDER BY s.session_date DESC
      LIMIT 15
    `).all() as Array<{
      session_date: string;
      topic: string;
      facilitator: string;
      present_count: number | null;
      absent_count: number | null;
      marked_count: number;
    }>;

    res.json({
      date,
      session: {
        session_date: date,
        topic: sessionRow?.topic || 'Regular Literacy Class',
        facilitator: sessionRow?.facilitator || 'Ananya Rao',
        exists: Boolean(sessionRow),
      },
      rows,
      recentSessions: recentSessions.map((s) => ({
        session_date: s.session_date,
        topic: s.topic,
        facilitator: s.facilitator,
        present_count: Number(s.present_count || 0),
        absent_count: Number(s.absent_count || 0),
        marked_count: Number(s.marked_count || 0),
      })),
    });
  } catch (err) {
    console.error('Get attendance error:', err);
    res.status(500).json({ error: 'Failed to load attendance sheet.' });
  }
});

app.post('/api/attendance', (req, res) => {
  try {
    const date = cleanText(req.body?.date, 10);
    const topic = cleanText(req.body?.topic, 120) || 'Regular Literacy Class';
    const facilitator = cleanText(req.body?.facilitator, 80) || 'Community Volunteer';
    const entries = req.body?.entries;

    if (!ISO_DATE_RE.test(date)) {
      res.status(400).json({ error: 'Please select a valid attendance date (YYYY-MM-DD).' });
      return;
    }
    if (!Array.isArray(entries) || entries.length === 0) {
      res.status(400).json({ error: 'Please mark at least one learner Present or Absent before saving.' });
      return;
    }

    const validLearners = db.prepare('SELECT id FROM learners').all() as Array<{ id: string }>;
    const validIds = new Set(validLearners.map((r) => r.id));
    const nowIso = new Date().toISOString();

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(`
        INSERT INTO attendance_sessions (session_date, topic, facilitator, created_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(session_date) DO UPDATE SET
          topic = excluded.topic,
          facilitator = excluded.facilitator
      `).run(date, topic, facilitator, nowIso);

      const upsertRecord = db.prepare(`
        INSERT INTO attendance_records (learner_id, attendance_date, status, recorded_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(learner_id, attendance_date) DO UPDATE SET
          status = excluded.status,
          recorded_at = excluded.recorded_at
      `);

      let savedCount = 0;
      for (const item of entries) {
        const learnerId = cleanText(item?.learner_id, 40);
        const status = cleanText(item?.status, 15);
        if (!validIds.has(learnerId) || !VALID_ATTENDANCE.has(status)) continue;
        upsertRecord.run(learnerId, date, status, nowIso);
        savedCount += 1;
      }

      if (savedCount === 0) {
        throw new Error('No valid attendance entries were provided.');
      }

      db.exec('COMMIT;');
      res.json({ saved: true, date, savedCount });
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }
  } catch (err) {
    console.error('Save attendance error:', err);
    res.status(500).json({ error: 'Failed to save attendance records.' });
  }
});

app.get('/api/attendance/report', (req, res) => {
  try {
    const monthParam = cleanText(req.query.month, 7);
    const report = buildMonthlyAttendanceReport(monthParam || getCurrentMonth());
    res.json(report);
  } catch (err) {
    console.error('Attendance report error:', err);
    res.status(500).json({ error: 'Failed to build attendance report.' });
  }
});

app.get('/api/progress', (_req, res) => {
  try {
    const learners = fetchAllEnrichedLearners();
    res.json({ learners });
  } catch (err) {
    console.error('Get progress error:', err);
    res.status(500).json({ error: 'Failed to load learning progress.' });
  }
});

app.put('/api/progress/:learnerId', (req, res) => {
  try {
    const learnerId = cleanText(req.params.learnerId, 40);
    const exists = db.prepare('SELECT id FROM learners WHERE id = ?').get(learnerId);
    if (!exists) {
      res.status(404).json({ error: 'Learner not found.' });
      return;
    }

    const rLevelRaw = cleanText(req.body?.reading_level, 20);
    const wLevelRaw = cleanText(req.body?.writing_level, 20);
    const mLevelRaw = cleanText(req.body?.mathematics_level, 20);
    const dLevelRaw = cleanText(req.body?.digital_literacy_level, 20);

    if (
      !VALID_LEVELS.has(rLevelRaw) ||
      !VALID_LEVELS.has(wLevelRaw) ||
      !VALID_LEVELS.has(mLevelRaw) ||
      !VALID_LEVELS.has(dLevelRaw)
    ) {
      res.status(400).json({ error: 'Skill levels must be Beginner, Intermediate, or Advanced.' });
      return;
    }

    const rScore = clampScore(req.body?.reading_score, defaultScoreForLevel(rLevelRaw));
    const wScore = clampScore(req.body?.writing_score, defaultScoreForLevel(wLevelRaw));
    const mScore = clampScore(req.body?.mathematics_score, defaultScoreForLevel(mLevelRaw));
    const dScore = clampScore(req.body?.digital_literacy_score, defaultScoreForLevel(dLevelRaw));
    const remarks = cleanText(req.body?.remarks, 400);

    const nowIso = new Date().toISOString();
    const currentMonth = getCurrentMonth();

    // Respect explicitly chosen levels while validating score bounds
    const rLevel = VALID_LEVELS.has(rLevelRaw) ? rLevelRaw : levelFromScore(rScore);
    const wLevel = VALID_LEVELS.has(wLevelRaw) ? wLevelRaw : levelFromScore(wScore);
    const mLevel = VALID_LEVELS.has(mLevelRaw) ? mLevelRaw : levelFromScore(mScore);
    const dLevel = VALID_LEVELS.has(dLevelRaw) ? dLevelRaw : levelFromScore(dScore);

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(`
        INSERT INTO learning_progress (
          learner_id, reading_level, reading_score, writing_level, writing_score,
          mathematics_level, mathematics_score, digital_literacy_level, digital_literacy_score,
          remarks, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(learner_id) DO UPDATE SET
          reading_level = excluded.reading_level,
          reading_score = excluded.reading_score,
          writing_level = excluded.writing_level,
          writing_score = excluded.writing_score,
          mathematics_level = excluded.mathematics_level,
          mathematics_score = excluded.mathematics_score,
          digital_literacy_level = excluded.digital_literacy_level,
          digital_literacy_score = excluded.digital_literacy_score,
          remarks = excluded.remarks,
          updated_at = excluded.updated_at
      `).run(
        learnerId,
        rLevel,
        rScore,
        wLevel,
        wScore,
        mLevel,
        mScore,
        dLevel,
        dScore,
        remarks,
        nowIso,
      );

      db.prepare(`
        INSERT INTO progress_history (
          learner_id, month_label, reading_score, writing_score,
          mathematics_score, digital_literacy_score, recorded_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(learner_id, month_label) DO UPDATE SET
          reading_score = excluded.reading_score,
          writing_score = excluded.writing_score,
          mathematics_score = excluded.mathematics_score,
          digital_literacy_score = excluded.digital_literacy_score,
          recorded_at = excluded.recorded_at
      `).run(learnerId, currentMonth, rScore, wScore, mScore, dScore, nowIso);

      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const updated = fetchAllEnrichedLearners().find((l) => l.id === learnerId);
    res.json({ learner: updated });
  } catch (err) {
    console.error('Update progress error:', err);
    res.status(500).json({ error: 'Failed to save learning progress.' });
  }
});

app.get('/api/reports', (req, res) => {
  try {
    const monthParam = cleanText(req.query.month, 7);
    const month = ISO_MONTH_RE.test(monthParam) ? monthParam : getCurrentMonth();
    const learners = fetchAllEnrichedLearners();
    const monthlyAttendance = buildMonthlyAttendanceReport(month);
    const totalClassesRow = db.prepare('SELECT COUNT(*) AS cnt FROM attendance_sessions').get() as { cnt: number };

    const withAttendance = learners.filter((l) => l.total_sessions > 0);
    const averageAttendanceRate =
      withAttendance.length > 0
        ? Math.round(withAttendance.reduce((a, l) => a + l.attendance_rate, 0) / withAttendance.length)
        : 0;
    const averageProgressScore =
      learners.length > 0
        ? Math.round(learners.reduce((a, l) => a + l.overall_progress, 0) / learners.length)
        : 0;
    const advancedLearnersCount = learners.filter((l) => l.overall_progress >= 75).length;

    const supportNeeded = learners
      .filter((l) => l.needs_support)
      .sort((a, b) => a.overall_progress - b.overall_progress || a.attendance_rate - b.attendance_rate);

    const categoryMeta = [
      { category: 'Reading', levelField: 'reading_level' as const, scoreField: 'reading_score' as const },
      { category: 'Writing', levelField: 'writing_level' as const, scoreField: 'writing_score' as const },
      { category: 'Mathematics', levelField: 'mathematics_level' as const, scoreField: 'mathematics_score' as const },
      { category: 'Digital Literacy', levelField: 'digital_literacy_level' as const, scoreField: 'digital_literacy_score' as const },
    ];

    const categoryAverages = categoryMeta.map((m) => {
      let beginner = 0;
      let intermediate = 0;
      let advanced = 0;
      let sum = 0;
      for (const l of learners) {
        if (l[m.levelField] === 'Advanced') advanced += 1;
        else if (l[m.levelField] === 'Intermediate') intermediate += 1;
        else beginner += 1;
        sum += l[m.scoreField];
      }
      return {
        category: m.category,
        average: learners.length > 0 ? Math.round(sum / learners.length) : 0,
        beginner,
        intermediate,
        advanced,
      };
    });

    res.json({
      month,
      availableMonths: monthlyAttendance.availableMonths,
      programmePerformance: {
        totalRegistered: learners.length,
        currentlyEnrolled: learners.filter((l) => l.status === 'Enrolled').length,
        completedCount: learners.filter((l) => l.status === 'Completed').length,
        totalClassesConducted: Number(totalClassesRow.cnt || 0),
        averageAttendanceRate,
        averageProgressScore,
        advancedLearnersCount,
        needsSupportCount: supportNeeded.length,
        categoryAverages,
      },
      monthlyAttendance,
      individualProgress: learners,
      supportNeeded,
    });
  } catch (err) {
    console.error('Reports error:', err);
    res.status(500).json({ error: 'Failed to generate programme reports.' });
  }
});

app.get('/api/reports/export/csv', (req, res) => {
  try {
    const type = cleanText(req.query.type, 20) || 'learners';
    const monthParam = cleanText(req.query.month, 7);
    const month = ISO_MONTH_RE.test(monthParam) ? monthParam : getCurrentMonth();
    const learners = fetchAllEnrichedLearners();

    let filename = 'adult-literacy-report.csv';
    const lines: string[] = [];

    if (type === 'attendance') {
      const report = buildMonthlyAttendanceReport(month);
      filename = `attendance-report-${month}.csv`;
      const header = ['Learner ID', 'Full Name', 'Village', 'Status', ...report.sessionDates, 'Present', 'Absent', 'Monthly Attendance %'];
      lines.push(header.map(escapeCsvCell).join(','));
      for (const r of report.learners) {
        const dayVals = report.sessionDates.map((d) => r.records[d] || 'Not Marked');
        lines.push(
          [
            r.learner_id,
            r.full_name,
            r.village_name,
            r.status,
            ...dayVals,
            r.present_count,
            r.absent_count,
            `${r.monthly_rate}%`,
          ]
            .map(escapeCsvCell)
            .join(','),
        );
      }
    } else if (type === 'progress') {
      filename = 'learning-progress-report.csv';
      lines.push(
        [
          'Learner ID',
          'Full Name',
          'Village',
          'Reading Level',
          'Reading Score',
          'Writing Level',
          'Writing Score',
          'Mathematics Level',
          'Mathematics Score',
          'Digital Literacy Level',
          'Digital Literacy Score',
          'Overall Progress %',
          'Attendance %',
          'Remarks',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
      for (const l of learners) {
        lines.push(
          [
            l.id,
            l.full_name,
            l.village_name,
            l.reading_level,
            l.reading_score,
            l.writing_level,
            l.writing_score,
            l.mathematics_level,
            l.mathematics_score,
            l.digital_literacy_level,
            l.digital_literacy_score,
            `${l.overall_progress}%`,
            `${l.attendance_rate}%`,
            l.progress_remarks,
          ]
            .map(escapeCsvCell)
            .join(','),
        );
      }
    } else if (type === 'support') {
      filename = 'learners-needing-support.csv';
      lines.push(
        [
          'Learner ID',
          'Full Name',
          'Village',
          'Preferred Language',
          'Contact Number',
          'Attendance %',
          'Overall Progress %',
          'Support Reasons',
          'Volunteer Remarks',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
      for (const l of learners.filter((row) => row.needs_support)) {
        lines.push(
          [
            l.id,
            l.full_name,
            l.village_name,
            l.preferred_language,
            l.contact_number || 'Not provided',
            `${l.attendance_rate}%`,
            `${l.overall_progress}%`,
            l.support_reasons.join('; '),
            l.progress_remarks,
          ]
            .map(escapeCsvCell)
            .join(','),
        );
      }
    } else {
      filename = 'registered-learners.csv';
      lines.push(
        [
          'Learner ID',
          'Full Name',
          'Age',
          'Gender',
          'Village Name',
          'Contact Number',
          'Preferred Language',
          'Registration Date',
          'Enrollment Status',
          'Attendance %',
          'Overall Progress %',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
      for (const l of learners) {
        lines.push(
          [
            l.id,
            l.full_name,
            l.age,
            l.gender,
            l.village_name,
            l.contact_number || 'Not provided',
            l.preferred_language,
            l.registration_date,
            l.status,
            `${l.attendance_rate}%`,
            `${l.overall_progress}%`,
          ]
            .map(escapeCsvCell)
            .join(','),
        );
      }
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(lines.join('\r\n'));
  } catch (err) {
    console.error('CSV export error:', err);
    res.status(500).json({ error: 'Failed to export CSV report.' });
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Application build not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Adult Literacy Program server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
