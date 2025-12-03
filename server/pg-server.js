import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pkg from 'pg';

const { Pool } = pkg;

dotenv.config();

const app = express();
const PORT = process.env.PG_SERVER_PORT || 3002;
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL is not set in .env');
  process.exit(1);
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Postgres pool (tuned for Neon pooler)
const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  // Tune for low-latency pooled connections
  max: 20,                 // max clients in pool
  idleTimeoutMillis: 30000, // close idle after 30s
  connectionTimeoutMillis: 5000, // fail fast if pool exhausted
});

async function initSchema() {
  // Create minimal schema if not exists (compatible with MySQL schema)
  await pool.query(`CREATE TABLE IF NOT EXISTS exams (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    subject TEXT,
    duration INTEGER,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_by TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );`);

  // Create exam_sessions table
  await pool.query(`CREATE TABLE IF NOT EXISTS exam_sessions (
    id SERIAL PRIMARY KEY,
    student_name TEXT NOT NULL,
    student_id TEXT NOT NULL,
    exam_id INTEGER REFERENCES exams(id),
    exam_title TEXT NOT NULL,
    status TEXT NOT NULL,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    camera_status TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );`);

  // Create violations table
  await pool.query(`CREATE TABLE IF NOT EXISTS violations (
    id SERIAL PRIMARY KEY,
    session_id INTEGER REFERENCES exam_sessions(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    details JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );`);

  // Helpful indexes for faster queries
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_exams_code ON exams(code)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_exams_created_at ON exams(created_at)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_exam_sessions_exam_id ON exam_sessions(exam_id)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_exam_sessions_status ON exam_sessions(status)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_violations_session_id ON violations(session_id);`);

  await pool.query(`CREATE INDEX IF NOT EXISTS idx_questions_exam_id ON questions(exam_id)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_questions_exam_order ON questions(exam_id, order_index)`);

  // In case the table existed before and missed the is_active column, add it now
  await pool.query(`ALTER TABLE exams ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE`);

  await pool.query(`CREATE TABLE IF NOT EXISTS questions (
    id SERIAL PRIMARY KEY,
    exam_id INTEGER REFERENCES exams(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    options JSONB,
    correct_answer TEXT,
    order_index INTEGER DEFAULT 0
  );`);

  await pool.query(`CREATE TABLE IF NOT EXISTS exam_sessions (
    id SERIAL PRIMARY KEY,
    student_name TEXT,
    student_id TEXT,
    exam_id INTEGER REFERENCES exams(id) ON DELETE SET NULL,
    exam_title TEXT,
    status TEXT DEFAULT 'pending',
    camera_status TEXT,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ
  );`);

  await pool.query(`CREATE TABLE IF NOT EXISTS violations (
    id SERIAL PRIMARY KEY,
    session_id INTEGER REFERENCES exam_sessions(id) ON DELETE CASCADE,
    student_id TEXT,
    student_name TEXT,
    exam_code TEXT,
    type TEXT,
    message TEXT,
    severity TEXT,
    status TEXT DEFAULT 'new',
    timestamp TIMESTAMPTZ DEFAULT NOW()
  );`);

  await pool.query(`CREATE TABLE IF NOT EXISTS snapshots (
    id SERIAL PRIMARY KEY,
    session_id INTEGER REFERENCES exam_sessions(id) ON DELETE CASCADE,
    student_id TEXT,
    student_name TEXT,
    exam_code TEXT,
    image_data TEXT,
    timestamp TIMESTAMPTZ DEFAULT NOW()
  );`);

  await pool.query(`CREATE TABLE IF NOT EXISTS student_answers (
    id SERIAL PRIMARY KEY,
    session_id INTEGER REFERENCES exam_sessions(id) ON DELETE CASCADE,
    question_id INTEGER REFERENCES questions(id) ON DELETE CASCADE,
    answer TEXT,
    is_flagged BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  );`);

  await pool.query(`CREATE TABLE IF NOT EXISTS session_activities (
    id SERIAL PRIMARY KEY,
    session_id INTEGER REFERENCES exam_sessions(id) ON DELETE CASCADE,
    activity_type TEXT,
    description TEXT,
    metadata JSONB,
    timestamp TIMESTAMPTZ DEFAULT NOW()
  );`);

  // ===== Auth schema for teachers and students =====
  // Enable required extensions (safe to run multiple times)
  await pool.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);
  await pool.query(`CREATE EXTENSION IF NOT EXISTS citext;`);

  // Create schema and tables
  await pool.query(`CREATE SCHEMA IF NOT EXISTS auth;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth.teachers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email CITEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      last_login TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth.students (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email CITEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT,
      student_code TEXT,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      last_login TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Approval workflow accounts table (used with Supabase Auth + Storage)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth.accounts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      supabase_user_id UUID,
      role TEXT NOT NULL CHECK (role IN ('student','proctor')),
      full_name TEXT NOT NULL,
      email CITEXT NOT NULL,
      college TEXT,
      id_card_url TEXT,
      candidate_photo_url TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
      submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reviewed_at TIMESTAMPTZ,
      reviewer TEXT,
      notes TEXT,
      UNIQUE (email, role)
    );
  `);

  await pool.query(`ALTER TABLE auth.accounts ADD COLUMN IF NOT EXISTS candidate_photo_url TEXT`);
}

initSchema()
  .then(() => console.log('✅ Postgres schema ensured'))
  .catch((e) => console.error('❌ Failed ensuring schema', e));

// ==================== EXAMS ====================
app.get('/api/exams', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM exams ORDER BY created_at DESC');
    res.json(rows);
  } catch (e) {
    console.error('Error fetching exams:', e);
    res.status(500).json({ error: 'Failed to fetch exams' });
  }
});

// ==================== AUTH (Teachers/Students) ====================
// Helper to perform login check
async function authLogin(table, email, password) {
  const { rows } = await pool.query(
    `SELECT id, email, full_name FROM auth.${table} WHERE email = $1 AND password_hash = crypt($2, password_hash) AND is_active = TRUE`,
    [email, password]
  );
  if (rows.length > 0) {
    await pool.query(`UPDATE auth.${table} SET last_login = NOW(), updated_at = NOW() WHERE id = $1`, [rows[0].id]);
  }
  return rows[0] || null;
}

// Teacher register
app.post('/auth/teacher/register', async (req, res) => {
  try {
    const { email, password, full_name } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    await pool.query(
      `INSERT INTO auth.teachers (email, password_hash, full_name) VALUES ($1, crypt($2, gen_salt('bf')), $3)`,
      [email, password, full_name ?? null]
    );
    res.json({ ok: true, message: 'Teacher registered' });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email already exists' });
    console.error('Teacher register error:', e);
    res.status(500).json({ error: 'Failed to register teacher' });
  }
});

// Teacher login
app.post('/auth/teacher/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const user = await authLogin('teachers', email, password);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    res.json({ ok: true, user });
  } catch (e) {
    console.error('Teacher login error:', e);
    res.status(500).json({ error: 'Failed to login' });
  }
});

// Student register
app.post('/auth/student/register', async (req, res) => {
  try {
    const { email, password, full_name, student_code } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    await pool.query(
      `INSERT INTO auth.students (email, password_hash, full_name, student_code) VALUES ($1, crypt($2, gen_salt('bf')), $3, $4)`,
      [email, password, full_name ?? null, student_code ?? null]
    );
    res.json({ ok: true, message: 'Student registered' });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email already exists' });
    console.error('Student register error:', e);
    res.status(500).json({ error: 'Failed to register student' });
  }
});

// Student login
app.post('/auth/student/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const user = await authLogin('students', email, password);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    res.json({ ok: true, user });
  } catch (e) {
    console.error('Student login error:', e);
    res.status(500).json({ error: 'Failed to login' });
  }
});

// ==================== APPROVAL WORKFLOW (Accounts) ====================
// Register account (after Supabase sign up + Storage upload)
app.post('/accounts/register', async (req, res) => {
  try {
    const { supabase_user_id, role, full_name, email, college, id_card_url, candidate_photo_url } = req.body || {};
    if (!role || !full_name || !email) return res.status(400).json({ error: 'Missing required fields' });
    await pool.query(
      `INSERT INTO auth.accounts (supabase_user_id, role, full_name, email, college, id_card_url, candidate_photo_url, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'pending')
       ON CONFLICT (email, role) DO UPDATE SET
         supabase_user_id = EXCLUDED.supabase_user_id,
         full_name = EXCLUDED.full_name,
         college = EXCLUDED.college,
         id_card_url = EXCLUDED.id_card_url,
         candidate_photo_url = EXCLUDED.candidate_photo_url,
         status = 'pending',
         submitted_at = NOW()`,
      [supabase_user_id ?? null, role, full_name, email, college ?? null, id_card_url ?? null, candidate_photo_url ?? null]
    );
    res.json({ ok: true, message: 'Registration submitted. Awaiting approval.' });
  } catch (e) {
    console.error('Account register error:', e);
    res.status(500).json({ error: 'Failed to submit registration' });
  }
});

// List accounts for admin (filterable)
app.get('/admin/accounts', async (req, res) => {
  try {
    const { status, role, q } = req.query;
    const conditions = [];
    const params = [];
    if (status) { params.push(status); conditions.push(`status = $${params.length}`); }
    if (role) { params.push(role); conditions.push(`role = $${params.length}`); }
    if (q) { params.push(`%${q}%`); conditions.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length})`); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(`
      SELECT id, role, full_name, email, college, id_card_url, candidate_photo_url, status, submitted_at, reviewed_at, reviewer
      FROM auth.accounts
      ${where}
      ORDER BY submitted_at DESC
    `, params);
    res.json(rows);
  } catch (e) {
    console.error('List accounts error:', e);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

// Approve an account
app.post('/admin/accounts/:id/approve', async (req, res) => {
  try {
    const { reviewer } = req.body || {};
    const { id } = req.params;
    await pool.query(`UPDATE auth.accounts SET status='approved', reviewed_at=NOW(), reviewer=$1 WHERE id=$2`, [reviewer ?? null, id]);
    res.json({ ok: true });
  } catch (e) {
    console.error('Approve account error:', e);
    res.status(500).json({ error: 'Failed to approve account' });
  }
});

// Reject an account
app.post('/admin/accounts/:id/reject', async (req, res) => {
  try {
    const { reviewer, notes } = req.body || {};
    const { id } = req.params;
    await pool.query(`UPDATE auth.accounts SET status='rejected', reviewed_at=NOW(), reviewer=$1, notes=$2 WHERE id=$3`, [reviewer ?? null, notes ?? null, id]);
    res.json({ ok: true });
  } catch (e) {
    console.error('Reject account error:', e);
    res.status(500).json({ error: 'Failed to reject account' });
  }
});

// Check account status by email + role (used on login enforcement)
app.get('/accounts/status', async (req, res) => {
  try {
    const { email, role } = req.query;
    if (!email || !role) return res.status(400).json({ error: 'email and role are required' });
    const { rows } = await pool.query(`SELECT status FROM auth.accounts WHERE email = $1 AND role = $2`, [email, role]);
    if (rows.length === 0) return res.json({ status: 'not_found' });
    res.json(rows[0]);
  } catch (e) {
    console.error('Status check error:', e);
    res.status(500).json({ error: 'Failed to check status' });
  }
});

app.get('/api/exams/code/:code', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM exams WHERE code = $1 AND is_active = true', [req.params.code]);
    if (rows.length === 0) return res.status(404).json({ error: 'Exam not found or inactive' });
    res.json(rows[0]);
  } catch (e) {
    console.error('Error fetching exam:', e);
    res.status(500).json({ error: 'Failed to fetch exam' });
  }
});

// Get a single exam by numeric ID
app.get('/api/exams/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid exam id' });
    const { rows } = await pool.query('SELECT * FROM exams WHERE id = $1', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Exam not found' });
    res.json(rows[0]);
  } catch (e) {
    console.error('Error fetching exam by id:', e);
    res.status(500).json({ error: 'Failed to fetch exam' });
  }
});

app.post('/api/exams', async (req, res) => {
  try {
    const { title, code, subject, duration, description, is_active, created_by } = req.body;
    const { rows } = await pool.query(
      'INSERT INTO exams (title, code, subject, duration, description, is_active, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
      [title, code, subject, duration, description, is_active ?? true, created_by]
    );
    res.json({ id: rows[0].id, message: 'Exam created successfully' });
  } catch (e) {
    console.error('Error creating exam:', e);
    res.status(500).json({ error: 'Failed to create exam' });
  }
});

app.put('/api/exams/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid exam id' });
    const allowed = ['title', 'code', 'subject', 'duration', 'description', 'is_active'];
    const updates = [];
    const values = [];
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        updates.push(`${key} = $${updates.length + 1}`);
        // Basic coercion for known fields
        if (key === 'duration') values.push(parseInt(req.body[key], 10));
        else if (key === 'is_active') values.push(Boolean(req.body[key]));
        else values.push(req.body[key]);
      }
    }
    if (updates.length === 0) return res.status(400).json({ error: 'No valid fields to update' });
    values.push(id);
    const sql = `UPDATE exams SET ${updates.join(', ')} WHERE id = $${values.length}`;
    console.log('[PUT /api/exams/:id] SQL:', sql, 'VALUES:', values);
    await pool.query(sql, values);
    res.json({ message: 'Exam updated successfully' });
  } catch (e) {
    console.error('Error updating exam:', e);
    res.status(500).json({ error: 'Failed to update exam', details: e.message });
  }
});

// Simple endpoint to toggle active flag explicitly
app.put('/api/exams/:id/active', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid exam id' });
    const active = Boolean(req.body?.active);
    await pool.query('UPDATE exams SET is_active = $1 WHERE id = $2', [active, id]);
    res.json({ message: 'Exam active status updated', id, is_active: active });
  } catch (e) {
    console.error('Error toggling exam active:', e);
    res.status(500).json({ error: 'Failed to toggle active', details: e.message });
  }
});

app.delete('/api/exams/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM exams WHERE id=$1', [req.params.id]);
    res.json({ message: 'Exam deleted successfully' });
  } catch (e) {
    console.error('Error deleting exam:', e);
    res.status(500).json({ error: 'Failed to delete exam' });
  }
});

// ==================== QUESTIONS ====================
app.get('/api/questions/exam/:examId', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM questions WHERE exam_id = $1 ORDER BY order_index', [req.params.examId]);
    res.json(rows);
  } catch (e) {
    console.error('Error fetching questions:', e);
    res.status(500).json({ error: 'Failed to fetch questions' });
  }
});

app.post('/api/questions', async (req, res) => {
  try {
    const { exam_id, question_text, options, correct_answer, order_index } = req.body;
    const { rows } = await pool.query(
      'INSERT INTO questions (exam_id, question_text, options, correct_answer, order_index) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [exam_id, question_text, options ?? null, correct_answer, order_index ?? 0]
    );
    res.json({ id: rows[0].id, message: 'Question created successfully' });
  } catch (e) {
    console.error('Error creating question:', e);
    res.status(500).json({ error: 'Failed to create question' });
  }
});

app.put('/api/questions/:id', async (req, res) => {
  try {
    const { question_text, options, correct_answer, order_index } = req.body;
    await pool.query(
      'UPDATE questions SET question_text=$1, options=$2, correct_answer=$3, order_index=$4 WHERE id=$5',
      [question_text, options ?? null, correct_answer, order_index ?? 0, req.params.id]
    );
    res.json({ message: 'Question updated successfully' });
  } catch (e) {
    console.error('Error updating question:', e);
    res.status(500).json({ error: 'Failed to update question' });
  }
});

app.delete('/api/questions/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM questions WHERE id=$1', [req.params.id]);
    res.json({ message: 'Question deleted successfully' });
  } catch (e) {
    console.error('Error deleting question:', e);
    res.status(500).json({ error: 'Failed to delete question' });
  }
});

// ==================== SESSIONS ====================
app.get('/api/sessions', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT s.*, COALESCE(v.cnt, 0)::int AS violations_count
      FROM exam_sessions s
      LEFT JOIN (
        SELECT session_id, COUNT(*) AS cnt
        FROM violations
        GROUP BY session_id
      ) v ON v.session_id = s.id
      ORDER BY s.started_at DESC
    `);
    res.json(rows);
  } catch (e) {
    console.error('Error fetching sessions:', e);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

app.get('/api/sessions/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM exam_sessions WHERE id = $1', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Session not found' });
    res.json(rows[0]);
  } catch (e) {
    console.error('Error fetching session:', e);
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    const { student_name, student_id, exam_id, exam_title, status } = req.body;
    const { rows } = await pool.query(
      'INSERT INTO exam_sessions (student_name, student_id, exam_id, exam_title, status) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [student_name, student_id, exam_id, exam_title, status ?? 'pending']
    );
    res.json({ id: rows[0].id, message: 'Session created successfully' });
  } catch (e) {
    console.error('Error creating session:', e);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

app.put('/api/sessions/:id', async (req, res) => {
  try {
    const { status, ended_at, camera_status } = req.body;
    const updates = [];
    const values = [];

    if (status !== undefined) { updates.push(`status = $${updates.length + 1}`); values.push(status); }
    if (ended_at !== undefined) { updates.push(`ended_at = $${updates.length + 1}`); values.push(ended_at); }
    if (camera_status !== undefined) { updates.push(`camera_status = $${updates.length + 1}`); values.push(camera_status); }

    values.push(req.params.id);

    await pool.query(`UPDATE exam_sessions SET ${updates.join(', ')} WHERE id = $${updates.length + 1}`, values);
    res.json({ message: 'Session updated successfully' });
  } catch (e) {
    console.error('Error updating session:', e);
    res.status(500).json({ error: 'Failed to update session' });
  }
});

// ==================== VIOLATIONS ====================
app.get('/api/violations/session/:sessionId', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM violations WHERE session_id = $1 ORDER BY timestamp DESC', [req.params.sessionId]);
    res.json(rows);
  } catch (e) {
    console.error('Error fetching violations:', e);
    res.status(500).json({ error: 'Failed to fetch violations' });
  }
});

app.post('/api/violations', async (req, res) => {
  try {
    const { session_id, student_id, student_name, exam_code, type, message, severity, status } = req.body;
    const { rows } = await pool.query(
      'INSERT INTO violations (session_id, student_id, student_name, exam_code, type, message, severity, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
      [session_id, student_id, student_name, exam_code, type, message, severity, status ?? 'new']
    );
    res.json({ id: rows[0].id, message: 'Violation recorded successfully' });
  } catch (e) {
    console.error('Error recording violation:', e);
    res.status(500).json({ error: 'Failed to record violation' });
  }
});

// ==================== SNAPSHOTS ====================
app.get('/api/snapshots/session/:sessionId', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM snapshots WHERE session_id = $1 ORDER BY timestamp DESC', [req.params.sessionId]);
    res.json(rows);
  } catch (e) {
    console.error('Error fetching snapshots:', e);
    res.status(500).json({ error: 'Failed to fetch snapshots' });
  }
});

app.post('/api/snapshots', async (req, res) => {
  try {
    const { session_id, student_id, student_name, exam_code, image_data } = req.body;
    const { rows } = await pool.query(
      'INSERT INTO snapshots (session_id, student_id, student_name, exam_code, image_data) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [session_id, student_id, student_name, exam_code, image_data]
    );
    res.json({ id: rows[0].id, message: 'Snapshot saved successfully' });
  } catch (e) {
    console.error('Error saving snapshot:', e);
    res.status(500).json({ error: 'Failed to save snapshot' });
  }
});

// ==================== ANSWERS ====================
app.get('/api/answers/session/:sessionId', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.*, q.title AS question_title, q.body AS question_body
       FROM student_answers a
       LEFT JOIN questions q ON q.id = a.question_id
       WHERE a.session_id = $1
       ORDER BY a.question_id ASC`,
      [req.params.sessionId]
    );
    res.json(rows);
  } catch (e) {
    console.error('Error fetching answers:', e);
    res.status(500).json({ error: 'Failed to fetch answers' });
  }
});

app.post('/api/answers', async (req, res) => {
  try {
    let { session_id, question_id, answer, is_flagged, question_text } = req.body;

    // Ensure question exists; if not, create one under the session's exam
    try {
      const chk = await pool.query('SELECT id FROM questions WHERE id = $1', [question_id]);
      if (chk.rows.length === 0) {
        const sess = await pool.query('SELECT exam_id FROM exam_sessions WHERE id = $1', [session_id]);
        const examId = sess.rows?.[0]?.exam_id || null;
        const createdQ = await pool.query(
          'INSERT INTO questions (exam_id, question_text, options, correct_answer) VALUES ($1,$2,$3,$4) RETURNING id',
          [examId, question_text || `Question ${question_id}`, JSON.stringify([]), null]
        );
        question_id = createdQ.rows[0].id;
      }
    } catch (e) {
      // If anything goes wrong here, continue and let FK catch it
      console.warn('Question ensure failed, proceeding:', e.message || e);
    }

    const existing = await pool.query(
      'SELECT id FROM student_answers WHERE session_id = $1 AND question_id = $2',
      [session_id, question_id]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        'UPDATE student_answers SET answer = $1, is_flagged = $2, updated_at = NOW() WHERE session_id = $3 AND question_id = $4',
        [answer, !!is_flagged, session_id, question_id]
      );
      res.json({ message: 'Answer updated successfully' });
    } else {
      const { rows } = await pool.query(
        'INSERT INTO student_answers (session_id, question_id, answer, is_flagged) VALUES ($1,$2,$3,$4) RETURNING id',
        [session_id, question_id, answer, !!is_flagged]
      );
      res.json({ id: rows[0].id, message: 'Answer saved successfully' });
    }
  } catch (e) {
    console.error('Error saving answer:', e);
    res.status(500).json({ error: 'Failed to save answer' });
  }
});

// ==================== ACTIVITIES ====================
app.get('/api/activities/session/:sessionId', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM session_activities WHERE session_id = $1 ORDER BY timestamp DESC', [req.params.sessionId]);
    res.json(rows);
  } catch (e) {
    console.error('Error fetching activities:', e);
    res.status(500).json({ error: 'Failed to fetch activities' });
  }
});

app.post('/api/activities', async (req, res) => {
  try {
    const { session_id, activity_type, description, metadata } = req.body;
    const { rows } = await pool.query(
      'INSERT INTO session_activities (session_id, activity_type, description, metadata) VALUES ($1,$2,$3,$4) RETURNING id',
      [session_id, activity_type, description, metadata ?? null]
    );
    res.json({ id: rows[0].id, message: 'Activity recorded successfully' });
  } catch (e) {
    console.error('Error recording activity:', e);
    res.status(500).json({ error: 'Failed to record activity' });
  }
});

app.get('/health', async (_req, res) => {
  try {
    const r = await pool.query('SELECT 1 as ok');
    res.json({ ok: true, db: r.rows[0].ok === 1 });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ==================== METRICS (Monitoring) ====================
// Return lightweight realtime metrics similar to Neon Monitoring.
// Poll this endpoint every 5-10s from the frontend.
app.get('/api/metrics/overview', async (_req, res) => {
  try {
    // Connections by state
    const act = await pool.query(
      `SELECT coalesce(state,'unknown') as state, count(*)::int AS count
       FROM pg_stat_activity
       WHERE datname = current_database()
       GROUP BY coalesce(state,'unknown')`
    );
    const states = Object.fromEntries(act.rows.map(r => [r.state, r.count]));
    const connections_total = Object.values(states).reduce((a, b) => a + b, 0);

    // Database stats (cumulative counters)
    const dbs = await pool.query(
      `SELECT 
         pg_database_size(current_database())::bigint AS size_bytes,
         deadlocks::bigint,
         xact_commit::bigint,
         xact_rollback::bigint,
         tup_inserted::bigint,
         tup_updated::bigint,
         tup_deleted::bigint
       FROM pg_stat_database 
       WHERE datname = current_database()`
    );
    const row = dbs.rows[0] || {};

    res.json({
      timestamp: new Date().toISOString(),
      connections: {
        total: connections_total,
        active: states['active'] || 0,
        idle: states['idle'] || 0,
        idle_in_transaction: states['idle in transaction'] || 0,
        others: connections_total - ((states['active']||0)+(states['idle']||0)+(states['idle in transaction']||0)),
        by_state: states,
      },
      database: {
        size_bytes: Number(row.size_bytes || 0),
        deadlocks: Number(row.deadlocks || 0),
        xact_commit: Number(row.xact_commit || 0),
        xact_rollback: Number(row.xact_rollback || 0),
        tup_inserted: Number(row.tup_inserted || 0),
        tup_updated: Number(row.tup_updated || 0),
        tup_deleted: Number(row.tup_deleted || 0),
      }
    });
  } catch (e) {
    console.error('Metrics overview error:', e);
    res.status(500).json({ error: 'Failed to fetch metrics', details: e?.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Postgres API server running on http://localhost:${PORT}`);
});
