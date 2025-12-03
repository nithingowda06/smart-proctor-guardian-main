import express from 'express';
import mysql from 'mysql2/promise';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.DB_SERVER_PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// MySQL Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'smart_proctor',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test database connection
pool.getConnection()
  .then(connection => {
    console.log('✅ MySQL Database connected successfully');
    connection.release();
  })
  .catch(err => {
    console.error('❌ MySQL connection failed:', err.message);
  });

// ==================== EXAMS ====================

// Get all exams
app.get('/api/exams', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM exams ORDER BY created_at DESC');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching exams:', error);
    res.status(500).json({ error: 'Failed to fetch exams' });
  }
});

// Get exam by code
app.get('/api/exams/code/:code', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM exams WHERE code = ? AND is_active = 1', [req.params.code]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Exam not found or inactive' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching exam:', error);
    res.status(500).json({ error: 'Failed to fetch exam' });
  }
});

// Create exam
app.post('/api/exams', async (req, res) => {
  try {
    const { title, code, subject, duration, description, is_active, created_by } = req.body;
    const [result] = await pool.query(
      'INSERT INTO exams (title, code, subject, duration, description, is_active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [title, code, subject, duration, description, is_active || 1, created_by]
    );
    res.json({ id: result.insertId, message: 'Exam created successfully' });
  } catch (error) {
    console.error('Error creating exam:', error);
    res.status(500).json({ error: 'Failed to create exam' });
  }
});

// Update exam
app.put('/api/exams/:id', async (req, res) => {
  try {
    const { title, code, subject, duration, description, is_active } = req.body;
    await pool.query(
      'UPDATE exams SET title = ?, code = ?, subject = ?, duration = ?, description = ?, is_active = ? WHERE id = ?',
      [title, code, subject, duration, description, is_active, req.params.id]
    );
    res.json({ message: 'Exam updated successfully' });
  } catch (error) {
    console.error('Error updating exam:', error);
    res.status(500).json({ error: 'Failed to update exam' });
  }
});

// Delete exam
app.delete('/api/exams/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM exams WHERE id = ?', [req.params.id]);
    res.json({ message: 'Exam deleted successfully' });
  } catch (error) {
    console.error('Error deleting exam:', error);
    res.status(500).json({ error: 'Failed to delete exam' });
  }
});

// ==================== QUESTIONS ====================

// Get questions by exam ID
app.get('/api/questions/exam/:examId', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index', [req.params.examId]);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching questions:', error);
    res.status(500).json({ error: 'Failed to fetch questions' });
  }
});

// Create question
app.post('/api/questions', async (req, res) => {
  try {
    const { exam_id, question_text, options, correct_answer, order_index } = req.body;
    const [result] = await pool.query(
      'INSERT INTO questions (exam_id, question_text, options, correct_answer, order_index) VALUES (?, ?, ?, ?, ?)',
      [exam_id, question_text, JSON.stringify(options), correct_answer, order_index]
    );
    res.json({ id: result.insertId, message: 'Question created successfully' });
  } catch (error) {
    console.error('Error creating question:', error);
    res.status(500).json({ error: 'Failed to create question' });
  }
});

// Update question
app.put('/api/questions/:id', async (req, res) => {
  try {
    const { question_text, options, correct_answer, order_index } = req.body;
    await pool.query(
      'UPDATE questions SET question_text = ?, options = ?, correct_answer = ?, order_index = ? WHERE id = ?',
      [question_text, JSON.stringify(options), correct_answer, order_index, req.params.id]
    );
    res.json({ message: 'Question updated successfully' });
  } catch (error) {
    console.error('Error updating question:', error);
    res.status(500).json({ error: 'Failed to update question' });
  }
});

// Delete question
app.delete('/api/questions/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM questions WHERE id = ?', [req.params.id]);
    res.json({ message: 'Question deleted successfully' });
  } catch (error) {
    console.error('Error deleting question:', error);
    res.status(500).json({ error: 'Failed to delete question' });
  }
});

// ==================== SESSIONS ====================

// Get all sessions
app.get('/api/sessions', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM exam_sessions ORDER BY started_at DESC');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

// Get session by ID
app.get('/api/sessions/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM exam_sessions WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching session:', error);
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

// Create session
app.post('/api/sessions', async (req, res) => {
  try {
    const { student_name, student_id, exam_id, exam_title, status } = req.body;
    const [result] = await pool.query(
      'INSERT INTO exam_sessions (student_name, student_id, exam_id, exam_title, status) VALUES (?, ?, ?, ?, ?)',
      [student_name, student_id, exam_id, exam_title, status || 'pending']
    );
    res.json({ id: result.insertId, message: 'Session created successfully' });
  } catch (error) {
    console.error('Error creating session:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

// Update session
app.put('/api/sessions/:id', async (req, res) => {
  try {
    const { status, ended_at, camera_status } = req.body;
    const updates = [];
    const values = [];
    
    if (status) {
      updates.push('status = ?');
      values.push(status);
    }
    if (ended_at) {
      updates.push('ended_at = ?');
      values.push(ended_at);
    }
    if (camera_status) {
      updates.push('camera_status = ?');
      values.push(camera_status);
    }
    
    values.push(req.params.id);
    
    await pool.query(
      `UPDATE exam_sessions SET ${updates.join(', ')} WHERE id = ?`,
      values
    );
    res.json({ message: 'Session updated successfully' });
  } catch (error) {
    console.error('Error updating session:', error);
    res.status(500).json({ error: 'Failed to update session' });
  }
});

// ==================== VIOLATIONS ====================

// Get violations by session ID
app.get('/api/violations/session/:sessionId', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM violations WHERE session_id = ? ORDER BY timestamp DESC', [req.params.sessionId]);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching violations:', error);
    res.status(500).json({ error: 'Failed to fetch violations' });
  }
});

// Create violation
app.post('/api/violations', async (req, res) => {
  try {
    const { session_id, student_id, student_name, exam_code, type, message, severity, status } = req.body;
    const [result] = await pool.query(
      'INSERT INTO violations (session_id, student_id, student_name, exam_code, type, message, severity, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [session_id, student_id, student_name, exam_code, type, message, severity, status || 'new']
    );
    res.json({ id: result.insertId, message: 'Violation recorded successfully' });
  } catch (error) {
    console.error('Error recording violation:', error);
    res.status(500).json({ error: 'Failed to record violation' });
  }
});

// ==================== SNAPSHOTS ====================

// Get snapshots by session ID
app.get('/api/snapshots/session/:sessionId', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM snapshots WHERE session_id = ? ORDER BY timestamp DESC', [req.params.sessionId]);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching snapshots:', error);
    res.status(500).json({ error: 'Failed to fetch snapshots' });
  }
});

// Create snapshot
app.post('/api/snapshots', async (req, res) => {
  try {
    const { session_id, student_id, student_name, exam_code, image_data } = req.body;
    const [result] = await pool.query(
      'INSERT INTO snapshots (session_id, student_id, student_name, exam_code, image_data) VALUES (?, ?, ?, ?, ?)',
      [session_id, student_id, student_name, exam_code, image_data]
    );
    res.json({ id: result.insertId, message: 'Snapshot saved successfully' });
  } catch (error) {
    console.error('Error saving snapshot:', error);
    res.status(500).json({ error: 'Failed to save snapshot' });
  }
});

// ==================== ANSWERS ====================

// Get answers by session ID
app.get('/api/answers/session/:sessionId', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM student_answers WHERE session_id = ?', [req.params.sessionId]);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching answers:', error);
    res.status(500).json({ error: 'Failed to fetch answers' });
  }
});

// Save/Update answer
app.post('/api/answers', async (req, res) => {
  try {
    const { session_id, question_id, answer, is_flagged } = req.body;
    
    // Check if answer exists
    const [existing] = await pool.query(
      'SELECT id FROM student_answers WHERE session_id = ? AND question_id = ?',
      [session_id, question_id]
    );
    
    if (existing.length > 0) {
      // Update existing answer
      await pool.query(
        'UPDATE student_answers SET answer = ?, is_flagged = ? WHERE session_id = ? AND question_id = ?',
        [answer, is_flagged || 0, session_id, question_id]
      );
      res.json({ message: 'Answer updated successfully' });
    } else {
      // Insert new answer
      const [result] = await pool.query(
        'INSERT INTO student_answers (session_id, question_id, answer, is_flagged) VALUES (?, ?, ?, ?)',
        [session_id, question_id, answer, is_flagged || 0]
      );
      res.json({ id: result.insertId, message: 'Answer saved successfully' });
    }
  } catch (error) {
    console.error('Error saving answer:', error);
    res.status(500).json({ error: 'Failed to save answer' });
  }
});

// ==================== ACTIVITIES ====================

// Get activities by session ID
app.get('/api/activities/session/:sessionId', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM session_activities WHERE session_id = ? ORDER BY timestamp DESC', [req.params.sessionId]);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching activities:', error);
    res.status(500).json({ error: 'Failed to fetch activities' });
  }
});

// Create activity
app.post('/api/activities', async (req, res) => {
  try {
    const { session_id, activity_type, description, metadata } = req.body;
    const [result] = await pool.query(
      'INSERT INTO session_activities (session_id, activity_type, description, metadata) VALUES (?, ?, ?, ?)',
      [session_id, activity_type, description, JSON.stringify(metadata)]
    );
    res.json({ id: result.insertId, message: 'Activity recorded successfully' });
  } catch (error) {
    console.error('Error recording activity:', error);
    res.status(500).json({ error: 'Failed to record activity' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Database server running on http://localhost:${PORT}`);
});
