-- Smart Proctor Guardian Database Schema
-- MySQL Database

CREATE DATABASE IF NOT EXISTS smart_proctor CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smart_proctor;

-- ==================== USERS TABLE ====================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255),
  role ENUM('student', 'proctor', 'admin') DEFAULT 'student',
  student_id VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_student_id (student_id),
  INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== EXAMS TABLE ====================
CREATE TABLE IF NOT EXISTS exams (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  code VARCHAR(50) UNIQUE NOT NULL,
  subject VARCHAR(100),
  duration INT NOT NULL COMMENT 'Duration in minutes',
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_by VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_code (code),
  INDEX idx_is_active (is_active),
  INDEX idx_created_by (created_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== QUESTIONS TABLE ====================
CREATE TABLE IF NOT EXISTS questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  exam_id INT NOT NULL,
  question_text TEXT NOT NULL,
  options JSON NOT NULL COMMENT 'Array of answer options',
  correct_answer VARCHAR(255),
  order_index INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  INDEX idx_exam_id (exam_id),
  INDEX idx_order (order_index)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== EXAM SESSIONS TABLE ====================
CREATE TABLE IF NOT EXISTS exam_sessions (
  id VARCHAR(100) PRIMARY KEY,
  student_name VARCHAR(255) NOT NULL,
  student_id VARCHAR(100) NOT NULL,
  exam_id INT,
  exam_title VARCHAR(255),
  status ENUM('pending', 'active', 'completed', 'stopped', 'terminated') DEFAULT 'pending',
  camera_status ENUM('pending', 'granted', 'denied') DEFAULT 'pending',
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  ended_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE SET NULL,
  INDEX idx_student_id (student_id),
  INDEX idx_exam_id (exam_id),
  INDEX idx_status (status),
  INDEX idx_started_at (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== VIOLATIONS TABLE ====================
CREATE TABLE IF NOT EXISTS violations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id VARCHAR(100),
  student_id VARCHAR(100) NOT NULL,
  student_name VARCHAR(255),
  exam_code VARCHAR(50),
  type VARCHAR(100) NOT NULL,
  message TEXT NOT NULL,
  severity ENUM('low', 'medium', 'high') DEFAULT 'medium',
  status ENUM('new', 'reviewed', 'dismissed') DEFAULT 'new',
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE,
  INDEX idx_session_id (session_id),
  INDEX idx_student_id (student_id),
  INDEX idx_severity (severity),
  INDEX idx_status (status),
  INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== SNAPSHOTS TABLE ====================
CREATE TABLE IF NOT EXISTS snapshots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id VARCHAR(100),
  student_id VARCHAR(100) NOT NULL,
  student_name VARCHAR(255),
  exam_code VARCHAR(50),
  image_data LONGTEXT NOT NULL COMMENT 'Base64 encoded image',
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE,
  INDEX idx_session_id (session_id),
  INDEX idx_student_id (student_id),
  INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== STUDENT ANSWERS TABLE ====================
CREATE TABLE IF NOT EXISTS student_answers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id VARCHAR(100) NOT NULL,
  question_id INT NOT NULL,
  answer TEXT,
  is_flagged BOOLEAN DEFAULT FALSE,
  answered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  UNIQUE KEY unique_session_question (session_id, question_id),
  INDEX idx_session_id (session_id),
  INDEX idx_question_id (question_id),
  INDEX idx_is_flagged (is_flagged)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== SESSION ACTIVITIES TABLE ====================
CREATE TABLE IF NOT EXISTS session_activities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id VARCHAR(100) NOT NULL,
  activity_type VARCHAR(100) NOT NULL,
  description TEXT,
  metadata JSON,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE,
  INDEX idx_session_id (session_id),
  INDEX idx_activity_type (activity_type),
  INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== PROCTOR APPROVALS TABLE ====================
CREATE TABLE IF NOT EXISTS proctor_approvals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(100) NOT NULL,
  exam_code VARCHAR(50) NOT NULL,
  proctor_email VARCHAR(255),
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_student_exam (student_id, exam_code),
  INDEX idx_student_id (student_id),
  INDEX idx_exam_code (exam_code),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== INSERT SAMPLE DATA ====================

-- Sample Exams
INSERT INTO exams (title, code, subject, duration, description, is_active, created_by) VALUES
('Operating Systems Final', 'OS2024', 'Computer Science', 120, 'Final exam covering OS concepts', TRUE, 'proctor@test.com'),
('Data Structures Midterm', 'DS2024', 'Computer Science', 90, 'Midterm exam on data structures', TRUE, 'proctor@test.com'),
('Database Management Quiz', 'DB2024', 'Information Technology', 60, 'Quiz on database concepts', TRUE, 'proctor@test.com');

-- Sample Questions for OS2024
INSERT INTO questions (exam_id, question_text, options, correct_answer, order_index) VALUES
(1, 'What is the primary function of an operating system?', 
 '["Manage hardware resources", "Provide user interface", "Execute applications", "All of the above"]', 
 'All of the above', 1),
(1, 'Which scheduling algorithm is non-preemptive?', 
 '["Round Robin", "FCFS", "Priority Scheduling", "Multilevel Queue"]', 
 'FCFS', 2),
(1, 'What is a deadlock?', 
 '["A situation where processes wait indefinitely", "A type of scheduling", "A memory management technique", "A file system error"]', 
 'A situation where processes wait indefinitely', 3),
(1, 'Which memory management technique divides memory into fixed-size blocks?', 
 '["Paging", "Segmentation", "Virtual Memory", "Cache Memory"]', 
 'Paging', 4),
(1, 'What is thrashing?', 
 '["Excessive paging activity", "CPU overload", "Disk failure", "Network congestion"]', 
 'Excessive paging activity', 5);

-- Sample Questions for DS2024
INSERT INTO questions (exam_id, question_text, options, correct_answer, order_index) VALUES
(2, 'What is the time complexity of binary search?', 
 '["O(n)", "O(log n)", "O(n log n)", "O(1)"]', 
 'O(log n)', 1),
(2, 'Which data structure uses LIFO principle?', 
 '["Queue", "Stack", "Tree", "Graph"]', 
 'Stack', 2),
(2, 'What is the worst-case time complexity of QuickSort?', 
 '["O(n)", "O(n log n)", "O(n²)", "O(log n)"]', 
 'O(n²)', 3);

-- Sample Questions for DB2024
INSERT INTO questions (exam_id, question_text, options, correct_answer, order_index) VALUES
(3, 'What does SQL stand for?', 
 '["Structured Query Language", "Simple Query Language", "Standard Query Language", "System Query Language"]', 
 'Structured Query Language', 1),
(3, 'Which is a DDL command?', 
 '["SELECT", "INSERT", "CREATE", "UPDATE"]', 
 'CREATE', 2);

-- ==================== VIEWS FOR REPORTING ====================

-- View: Active Sessions with Violation Counts
CREATE OR REPLACE VIEW active_sessions_summary AS
SELECT 
  es.id,
  es.student_name,
  es.student_id,
  es.exam_title,
  es.status,
  es.started_at,
  COUNT(DISTINCT v.id) as total_violations,
  SUM(CASE WHEN v.severity = 'high' THEN 1 ELSE 0 END) as high_violations,
  SUM(CASE WHEN v.severity = 'medium' THEN 1 ELSE 0 END) as medium_violations,
  SUM(CASE WHEN v.severity = 'low' THEN 1 ELSE 0 END) as low_violations
FROM exam_sessions es
LEFT JOIN violations v ON es.id = v.session_id
WHERE es.status IN ('active', 'pending')
GROUP BY es.id, es.student_name, es.student_id, es.exam_title, es.status, es.started_at
ORDER BY es.started_at DESC;

-- View: Exam Statistics
CREATE OR REPLACE VIEW exam_statistics AS
SELECT 
  e.id,
  e.title,
  e.code,
  e.subject,
  COUNT(DISTINCT es.id) as total_sessions,
  COUNT(DISTINCT CASE WHEN es.status = 'completed' THEN es.id END) as completed_sessions,
  COUNT(DISTINCT CASE WHEN es.status = 'terminated' THEN es.id END) as terminated_sessions,
  COUNT(DISTINCT q.id) as total_questions
FROM exams e
LEFT JOIN exam_sessions es ON e.id = es.exam_id
LEFT JOIN questions q ON e.id = q.exam_id
GROUP BY e.id, e.title, e.code, e.subject;

-- ==================== STORED PROCEDURES ====================

DELIMITER //

-- Procedure: Get Student Exam Summary
CREATE PROCEDURE GetStudentExamSummary(IN p_session_id VARCHAR(100))
BEGIN
  SELECT 
    es.id as session_id,
    es.student_name,
    es.student_id,
    es.exam_title,
    es.status,
    es.started_at,
    es.ended_at,
    COUNT(DISTINCT sa.id) as answered_questions,
    COUNT(DISTINCT q.id) as total_questions,
    COUNT(DISTINCT v.id) as total_violations
  FROM exam_sessions es
  LEFT JOIN student_answers sa ON es.id = sa.session_id
  LEFT JOIN exams e ON es.exam_id = e.id
  LEFT JOIN questions q ON e.id = q.exam_id
  LEFT JOIN violations v ON es.id = v.session_id
  WHERE es.id = p_session_id
  GROUP BY es.id, es.student_name, es.student_id, es.exam_title, es.status, es.started_at, es.ended_at;
END //

-- Procedure: Clean Old Snapshots (keep last 30 days)
CREATE PROCEDURE CleanOldSnapshots()
BEGIN
  DELETE FROM snapshots 
  WHERE timestamp < DATE_SUB(NOW(), INTERVAL 30 DAY);
  
  SELECT ROW_COUNT() as deleted_count;
END //

DELIMITER ;

-- ==================== INDEXES FOR PERFORMANCE ====================

-- Additional composite indexes for common queries
CREATE INDEX idx_session_student_exam ON exam_sessions(student_id, exam_id, status);
CREATE INDEX idx_violation_session_severity ON violations(session_id, severity, timestamp);
CREATE INDEX idx_answer_session_question ON student_answers(session_id, question_id);

-- ==================== COMPLETION MESSAGE ====================
SELECT 'Database schema created successfully!' as message;
SELECT 'Sample data inserted!' as message;
SELECT 'Run the following to test: SELECT * FROM exams;' as next_step;
