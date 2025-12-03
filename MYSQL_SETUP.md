# 🗄️ MySQL Database Setup Guide

## Overview

This guide will help you set up MySQL database for persistent data storage in Smart Proctor Guardian. All exam data, sessions, violations, and snapshots will be stored in MySQL instead of localStorage.

---

## 📋 Prerequisites

1. **MySQL Server** installed (MySQL 8.0+ recommended)
2. **Node.js** installed (v16+ recommended)
3. **npm** package manager

---

## 🚀 Quick Setup

### Step 1: Install MySQL

#### Windows:
1. Download MySQL Installer from [mysql.com](https://dev.mysql.com/downloads/installer/)
2. Run the installer and choose "Developer Default"
3. Set root password during installation
4. Complete the installation

#### Mac (using Homebrew):
```bash
brew install mysql
brew services start mysql
mysql_secure_installation
```

#### Linux (Ubuntu/Debian):
```bash
sudo apt update
sudo apt install mysql-server
sudo mysql_secure_installation
```

### Step 2: Create Database

Open MySQL command line:

```bash
mysql -u root -p
```

Run the database schema:

```sql
SOURCE server/database-schema.sql;
```

Or manually:

```sql
CREATE DATABASE smart_proctor CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smart_proctor;
```

Then copy and paste the entire content from `server/database-schema.sql`.

### Step 3: Install Node.js Dependencies

```bash
npm install express mysql2 cors dotenv concurrently
```

### Step 4: Configure Environment Variables

Create `.env.local` file in the project root:

```env
# MySQL Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=smart_proctor
DB_SERVER_PORT=3001

# Database API URL (Frontend)
VITE_DB_API_URL=http://localhost:3001/api

# Signaling server URL (WebSocket)
VITE_SIGNALING_SERVER_URL=ws://localhost:8081

# WebRTC ICE servers
VITE_ICE_SERVERS=[{"urls":"stun:stun.l.google.com:19302"}]
```

**Important:** Replace `your_mysql_password_here` with your actual MySQL root password.

### Step 5: Start All Servers

```bash
# Start all servers (Frontend + Database + Signaling)
npm run dev:all
```

Or start individually:

```bash
# Terminal 1: Frontend (Vite)
npm run dev

# Terminal 2: Database Server
npm run db-server

# Terminal 3: Signaling Server (for WebRTC)
npm run signaling
```

---

## 📊 Database Schema

### Tables Created:

1. **users** - User accounts (students, proctors, admins)
2. **exams** - Exam definitions
3. **questions** - Exam questions with options
4. **exam_sessions** - Active/completed exam sessions
5. **violations** - Security violations during exams
6. **snapshots** - Face detection snapshots
7. **student_answers** - Student responses to questions
8. **session_activities** - Activity logs
9. **proctor_approvals** - Proctor approval status

### Sample Data:

The schema includes sample exams:
- **OS2024** - Operating Systems Final (120 min, 5 questions)
- **DS2024** - Data Structures Midterm (90 min, 3 questions)
- **DB2024** - Database Management Quiz (60 min, 2 questions)

---

## 🔧 Verification

### Check Database Connection:

```bash
mysql -u root -p
```

```sql
USE smart_proctor;
SHOW TABLES;
SELECT * FROM exams;
```

You should see 3 sample exams.

### Check API Server:

Open browser and visit:
- http://localhost:3001/api/exams
- http://localhost:3001/api/questions/exam/1

You should see JSON responses with exam and question data.

---

## 🎯 Usage

### For Students:

1. Login with exam code (e.g., `OS2024`)
2. All answers are automatically saved to MySQL
3. Violations are recorded in real-time
4. Snapshots are stored in database
5. **Data persists even after logout!**

### For Proctors:

1. Login to proctor dashboard
2. View all active sessions from database
3. See real-time violations
4. Review student snapshots
5. All data is persistent

---

## 🔄 Data Migration

### Migrate from localStorage to MySQL:

If you have existing data in localStorage, you can migrate it:

```javascript
// In browser console on the app:
import { syncLocalStorageToMySQL } from './src/services/databaseService';
await syncLocalStorageToMySQL();
```

Or use the migration button in the app (if implemented).

---

## 📝 API Endpoints

### Exams:
- `GET /api/exams` - Get all exams
- `GET /api/exams/code/:code` - Get exam by code
- `POST /api/exams` - Create exam
- `PUT /api/exams/:id` - Update exam
- `DELETE /api/exams/:id` - Delete exam

### Questions:
- `GET /api/questions/exam/:examId` - Get questions for exam
- `POST /api/questions` - Create question
- `PUT /api/questions/:id` - Update question
- `DELETE /api/questions/:id` - Delete question

### Sessions:
- `GET /api/sessions` - Get all sessions
- `GET /api/sessions/:id` - Get session by ID
- `POST /api/sessions` - Create session
- `PUT /api/sessions/:id` - Update session

### Violations:
- `GET /api/violations/session/:sessionId` - Get violations
- `POST /api/violations` - Record violation

### Snapshots:
- `GET /api/snapshots/session/:sessionId` - Get snapshots
- `POST /api/snapshots` - Save snapshot

### Answers:
- `GET /api/answers/session/:sessionId` - Get answers
- `POST /api/answers` - Save/update answer

### Activities:
- `GET /api/activities/session/:sessionId` - Get activities
- `POST /api/activities` - Record activity

---

## 🐛 Troubleshooting

### Error: "Cannot connect to MySQL"

**Solution:**
1. Check if MySQL is running:
   ```bash
   # Windows
   net start MySQL80
   
   # Mac/Linux
   sudo systemctl status mysql
   ```

2. Verify credentials in `.env.local`
3. Test connection:
   ```bash
   mysql -u root -p
   ```

### Error: "Database 'smart_proctor' does not exist"

**Solution:**
```bash
mysql -u root -p
CREATE DATABASE smart_proctor;
SOURCE server/database-schema.sql;
```

### Error: "Port 3001 already in use"

**Solution:**
1. Change port in `.env.local`:
   ```env
   DB_SERVER_PORT=3002
   VITE_DB_API_URL=http://localhost:3002/api
   ```

2. Or kill the process using port 3001:
   ```bash
   # Windows
   netstat -ano | findstr :3001
   taskkill /PID <PID> /F
   
   # Mac/Linux
   lsof -ti:3001 | xargs kill -9
   ```

### Error: "Access denied for user 'root'@'localhost'"

**Solution:**
1. Reset MySQL root password
2. Update password in `.env.local`
3. Or create a new MySQL user:
   ```sql
   CREATE USER 'proctor_user'@'localhost' IDENTIFIED BY 'secure_password';
   GRANT ALL PRIVILEGES ON smart_proctor.* TO 'proctor_user'@'localhost';
   FLUSH PRIVILEGES;
   ```

### Data not persisting after logout

**Possible causes:**
1. Database server not running - Check `npm run db-server`
2. API URL incorrect - Verify `VITE_DB_API_URL` in `.env.local`
3. Network error - Check browser console for errors

---

## 🔒 Security Best Practices

1. **Never commit `.env.local`** - It contains sensitive passwords
2. **Use strong MySQL passwords**
3. **Create separate MySQL user** for the app (don't use root)
4. **Enable MySQL SSL** for production
5. **Implement rate limiting** on API endpoints
6. **Sanitize all inputs** to prevent SQL injection
7. **Use prepared statements** (already implemented in db-server.js)

---

## 📈 Performance Tips

1. **Connection Pooling** - Already configured (10 connections)
2. **Indexes** - Already created on frequently queried columns
3. **Limit snapshot size** - Compress images before storing
4. **Clean old data** - Run cleanup procedure:
   ```sql
   CALL CleanOldSnapshots();
   ```

5. **Monitor query performance**:
   ```sql
   SHOW PROCESSLIST;
   EXPLAIN SELECT * FROM exam_sessions WHERE student_id = 'STU001';
   ```

---

## 🎓 Database Views

### Active Sessions Summary:
```sql
SELECT * FROM active_sessions_summary;
```

Shows all active sessions with violation counts.

### Exam Statistics:
```sql
SELECT * FROM exam_statistics;
```

Shows exam completion rates and statistics.

---

## 🔮 Advanced Features

### Stored Procedures:

#### Get Student Exam Summary:
```sql
CALL GetStudentExamSummary('session_id_here');
```

#### Clean Old Snapshots:
```sql
CALL CleanOldSnapshots();
```

### Backup Database:
```bash
mysqldump -u root -p smart_proctor > backup_$(date +%Y%m%d).sql
```

### Restore Database:
```bash
mysql -u root -p smart_proctor < backup_20251010.sql
```

---

## 📚 Additional Resources

- [MySQL Documentation](https://dev.mysql.com/doc/)
- [Node.js MySQL2 Package](https://github.com/sidorares/node-mysql2)
- [Express.js Guide](https://expressjs.com/en/guide/routing.html)

---

## ✅ Checklist

Before starting the app, ensure:

- [ ] MySQL server is running
- [ ] Database `smart_proctor` is created
- [ ] Schema is loaded (tables created)
- [ ] `.env.local` is configured with correct credentials
- [ ] Node dependencies are installed (`npm install`)
- [ ] Database server starts without errors (`npm run db-server`)
- [ ] API endpoints respond (test in browser)
- [ ] Frontend connects to database API

---

## 🎉 Success!

If everything is set up correctly:

1. **Start all servers:** `npm run dev:all`
2. **Open app:** http://localhost:5173
3. **Login as student** with exam code `OS2024`
4. **Take the exam** - All data is saved to MySQL
5. **Logout and login again** - Your data is still there!
6. **Open proctor dashboard** in another tab - See real-time data

**Data now persists across sessions!** 🎯

---

**Need Help?** Check the troubleshooting section or review the error logs in the terminal.
