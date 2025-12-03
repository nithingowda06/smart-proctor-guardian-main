# 🚀 How to Start All Servers

## ✅ Quick Start (Recommended)

**Run this ONE command to start everything:**

```bash
npm run dev:all
```

This starts:
- ✅ Vite dev server (port 5173)
- ✅ Database server (port 3001)
- ✅ **Signaling server (port 8081)** ← Required for camera!

---

## 📊 What You Should See

### Terminal Output:

```
[1] > vite
[2] > node server/db-server.js
[3] > node server/signaling-server.cjs

[1] VITE v5.4.1  ready in 500 ms
[1] ➜  Local:   http://localhost:5173/
[2] Database server running on http://localhost:3001
[3] [signaling] WebSocket signaling server listening on ws://localhost:8081
```

**Look for line [3]** - This is the signaling server!

---

## ⚠️ If Signaling Server Not Starting

### Check if port 8081 is already in use:

**Windows:**
```bash
netstat -ano | findstr "8081"
```

**If something is using port 8081:**
```bash
# Find the PID (last column)
# Kill it:
taskkill /PID <PID> /F
```

Then restart:
```bash
npm run dev:all
```

---

## 🔧 Alternative: Start Servers Separately

### Terminal 1 - Vite:
```bash
npm run dev
```

### Terminal 2 - Database:
```bash
npm run db-server
```

### Terminal 3 - Signaling (IMPORTANT!):
```bash
npm run signaling
```

---

## ✅ Verify Signaling Server is Running

### Method 1: Check Terminal
Look for this line:
```
[signaling] WebSocket signaling server listening on ws://localhost:8081
```

### Method 2: Browser Console
Open browser console (F12) and run:
```javascript
const ws = new WebSocket('ws://localhost:8081');
ws.onopen = () => console.log('✅ Signaling server is running!');
ws.onerror = () => console.log('❌ Signaling server is NOT running!');
```

---

## 🎯 Testing Camera Connection

### Step 1: Start Servers
```bash
npm run dev:all
```

### Step 2: Open Student Tab
1. Go to `http://localhost:5173`
2. Login as student
3. Enter exam code: `DBMS123VZ4M`
4. Grant camera permission
5. Wait for approval
6. **Click "Start Exam"**
7. Look for: "🔴 Live monitoring active"

### Step 3: Open Proctor Tab
1. Open NEW tab: `http://localhost:5173`
2. Login as proctor
3. Find student: Mon12MN
4. Click "Approve"
5. Click "View" button

### Step 4: Expected Result
- Status changes: Connecting → Waiting → **Connected**
- Video shows student camera
- Status: "🔴 Live" (red pulsing)

---

## 🐛 Still "Waiting..."?

### Check Student Tab Console:
```javascript
// Should see these logs:
console.log('Student ID:', studentId); // Mon12MN
console.log('Exam started:', examStarted); // true
console.log('Session ID:', studentId); // Mon12MN
```

### Check Proctor Tab Console:
```javascript
// Should see these logs:
console.log('Student ID:', student.id); // Mon12MN
console.log('Session ID:', student.id); // Mon12MN
```

### Check Network Tab:
1. Open DevTools (F12)
2. Go to Network tab
3. Filter: WS
4. Look for connection to `localhost:8081`
5. Click on it
6. Check "Messages" tab
7. Should see:
   - Student: `{"type":"join","role":"student","sessionId":"Mon12MN"}`
   - Proctor: `{"type":"join","role":"proctor","sessionId":"Mon12MN"}`

---

## 💡 Common Issues

### Issue 1: "Cannot find module 'ws'"
```bash
npm install
```

### Issue 2: Port 8081 in use
```bash
# Windows
netstat -ano | findstr "8081"
taskkill /PID <PID> /F

# Then restart
npm run dev:all
```

### Issue 3: "EADDRINUSE"
Another process is using the port. Kill it or change port in `.env`:
```env
SIGNALING_PORT=8082
```

### Issue 4: Signaling server crashes
Check `server/signaling-server.cjs` exists:
```bash
dir server\signaling-server.cjs
```

If missing, check `server/signaling-server.js` and update package.json:
```json
"signaling": "node server/signaling-server.js"
```

---

## 🎉 Success Checklist

Before testing camera:

- [ ] Ran `npm run dev:all`
- [ ] See 3 servers running in terminal
- [ ] Signaling server shows: `listening on ws://localhost:8081`
- [ ] Can access `http://localhost:5173`
- [ ] Student logged in and started exam
- [ ] Student shows "🔴 Live monitoring active"
- [ ] Proctor approved student
- [ ] Clicked "View" button

If all checked, camera should connect within 2-3 seconds!

---

**Current Session:**
- Session ID: `Mon12MN`
- Student ID: `Mon12MN`
- Exam: `DBMS123VZ4M`

**Next Step:** Make sure signaling server is running, then refresh both tabs and try again!
