# 🔧 WebRTC "Waiting..." Troubleshooting Guide

## ❌ Issue: Proctor View Stuck on "Waiting..."

When the proctor clicks "View" or "Camera", the video shows "Waiting..." status and never connects.

---

## 🔍 Root Causes & Solutions

### 1. **Signaling Server Not Running** ⚠️

**Most Common Issue!**

**Check:**
```bash
# Look for this in your terminal:
# "Signaling server running on ws://localhost:8081"
```

**Solution:**
```bash
# Option 1: Start everything
npm run dev:all

# Option 2: Start signaling server separately
npm run signaling
```

**Verify it's running:**
- Open browser console
- Look for WebSocket connection errors
- Should see: `WebSocket connection to 'ws://localhost:8081' succeeded`

---

### 2. **Student Not Streaming** 📹

**The student must have started the exam for streaming to begin.**

**Check Student Side:**
1. ✅ Student logged in
2. ✅ Entered exam code
3. ✅ Granted camera permission
4. ✅ Got proctor approval
5. ✅ **Clicked "Start Exam"** ← Critical!
6. ✅ Exam is active (not just on waiting screen)

**Verify Streaming:**
In student tab, look for:
- "🔴 Live monitoring active" text
- Or "Streaming" status indicator

**If not streaming:**
- Student needs to click "Start Exam"
- Check if exam started successfully
- Look for errors in student console

---

### 3. **Session ID Mismatch** 🔗

**Both student and proctor must use the same session identifier.**

**Check in Browser Console:**

**Student Tab:**
```javascript
// Open console and check:
console.log('Student ID:', studentId);
// Should show something like: "STU001"
```

**Proctor Tab:**
```javascript
// Open console and check:
console.log('Student ID:', student.id);
// Should show the SAME value: "STU001"
```

**If they don't match:**
- There's a data sync issue
- Student might be using different ID
- Check localStorage for student data

---

### 4. **WebSocket Connection Failed** 🌐

**Check Browser Console for Errors:**

**Common Errors:**

❌ `WebSocket connection to 'ws://localhost:8081' failed`
- **Solution:** Start signaling server

❌ `ERR_CONNECTION_REFUSED`
- **Solution:** Signaling server not running on port 8081

❌ `WebSocket is closed before the connection is established`
- **Solution:** Firewall blocking port 8081

❌ `Mixed Content` error (http/https)
- **Solution:** Use same protocol for all connections

---

### 5. **Browser Permissions** 🔒

**Student must grant camera permission.**

**Check:**
1. Look for camera icon in browser address bar
2. Should show "Camera allowed"
3. Green light on camera (if physical camera)

**If blocked:**
1. Click camera icon in address bar
2. Select "Always allow"
3. Refresh page
4. Grant permission again

---

### 6. **Firewall/Network Issues** 🛡️

**Ports must be accessible.**

**Required Ports:**
- `5173` - Vite dev server
- `3001` - Database API
- `8081` - Signaling server (WebSocket)

**Check Firewall:**
```bash
# Windows: Check if port is listening
netstat -an | findstr "8081"

# Should show: TCP 0.0.0.0:8081 LISTENING
```

**If blocked:**
- Add firewall exception for port 8081
- Or temporarily disable firewall for testing

---

## 🎯 Step-by-Step Debugging

### Step 1: Verify Signaling Server

**Terminal:**
```bash
npm run signaling
```

**Expected Output:**
```
Signaling server running on ws://localhost:8081
```

**If error:**
- Port 8081 already in use → Kill process or use different port
- Module not found → Run `npm install`

---

### Step 2: Check Student Streaming

**Student Tab - Browser Console:**
```javascript
// Check if exam started
console.log('Exam started:', examStarted);
// Should be: true

// Check student ID
console.log('Student ID:', studentId);
// Should be: "STU001" or similar

// Check session ID
console.log('Session ID:', studentId);
// Should match student ID
```

**Look for:**
- "🔴 Live monitoring active" in UI
- No errors in console
- Camera light is ON

---

### Step 3: Check Proctor Connection

**Proctor Tab - Browser Console:**
```javascript
// Check student ID
console.log('Student ID:', student.id);
// Should match student's ID

// Check WebSocket
console.log('WebSocket URL:', 'ws://localhost:8081');
```

**Look for:**
- WebSocket connection established
- No connection errors
- Status shows "Waiting..." (waiting for student)

---

### Step 4: Check WebRTC Signaling

**Both Tabs - Network Tab:**

1. Open DevTools → Network tab
2. Filter: WS (WebSocket)
3. Look for connection to `localhost:8081`

**Student Side Should Send:**
```json
{
  "type": "join",
  "role": "student",
  "sessionId": "STU001",
  "studentId": "STU001"
}
```

**Proctor Side Should Send:**
```json
{
  "type": "join",
  "role": "proctor",
  "sessionId": "STU001",
  "studentId": "STU001"
}
```

**Then Should Exchange:**
- `offer` (student → proctor)
- `answer` (proctor → student)
- `ice-candidate` (both directions)

---

## 🔧 Quick Fixes

### Fix 1: Restart Everything

```bash
# 1. Stop all servers (Ctrl+C)

# 2. Clear browser cache
# - Open DevTools
# - Right-click refresh button
# - "Empty Cache and Hard Reload"

# 3. Start fresh
npm run dev:all

# 4. Open student tab first
# 5. Start exam
# 6. Then open proctor tab
# 7. Click "View"
```

---

### Fix 2: Check Environment Variables

**Create `.env` file (if not exists):**
```env
VITE_SIGNALING_SERVER_URL=ws://localhost:8081
VITE_ICE_SERVERS=[{"urls":"stun:stun.l.google.com:19302"}]
```

**Restart dev server after creating `.env`**

---

### Fix 3: Manual Session ID Check

**Student Tab Console:**
```javascript
// Get student ID
const studentId = sessionStorage.getItem('studentId') || localStorage.getItem('studentId');
console.log('Student ID:', studentId);

// Check if streaming
const videos = document.querySelectorAll('video');
console.log('Video elements:', videos.length);
videos.forEach(v => console.log('Video stream:', v.srcObject));
```

**Proctor Tab Console:**
```javascript
// Get student data
const students = document.querySelectorAll('[data-student-id]');
console.log('Students:', students);
```

---

## 📊 Connection States Explained

| State | Color | Meaning | Action |
|-------|-------|---------|--------|
| **Idle** | Gray | Not started | Click "View" to start |
| **Connecting** | Orange | Opening WebSocket | Wait... |
| **Waiting** | Yellow | Waiting for student | Check student is streaming |
| **Connected** | Red (pulse) | Live video | Success! |
| **Error** | Dark Red | Connection failed | Check console for errors |

---

## 🎯 Most Common Solutions

### 90% of Issues:

1. **Signaling server not running**
   ```bash
   npm run signaling
   ```

2. **Student hasn't started exam**
   - Student must click "Start Exam"
   - Not just logged in

3. **Wrong tab order**
   - Open student tab FIRST
   - Start exam
   - THEN open proctor tab

---

## 🔍 Advanced Debugging

### Enable Verbose Logging

**Add to ProctorVideoReceiver.tsx:**
```typescript
console.log('[Proctor] Connecting...', { sessionId, studentId });
console.log('[Proctor] WebSocket state:', wsRef.current?.readyState);
console.log('[Proctor] PeerConnection state:', pcRef.current?.connectionState);
```

**Add to StudentVideoStream.tsx:**
```typescript
console.log('[Student] Starting stream...', { sessionId, studentId });
console.log('[Student] WebSocket state:', wsRef.current?.readyState);
console.log('[Student] Stream tracks:', streamRef.current?.getTracks());
```

---

## ✅ Success Checklist

Before testing, verify:

- [ ] Signaling server running (port 8081)
- [ ] Student logged in
- [ ] Student entered exam code
- [ ] Student granted camera permission
- [ ] Proctor approved student
- [ ] Student clicked "Start Exam"
- [ ] Student sees "Live monitoring active"
- [ ] Camera light is ON
- [ ] No console errors
- [ ] Both tabs in same browser
- [ ] `.env` file configured

---

## 🎉 Expected Flow

```
1. Start signaling server
   ✅ Terminal: "Signaling server running on ws://localhost:8081"

2. Student: Login and start exam
   ✅ UI: "🔴 Live monitoring active"
   ✅ Console: "Student stream start..."

3. Proctor: Open dashboard
   ✅ UI: Student card appears

4. Proctor: Click "View"
   ✅ UI: Status changes: Connecting → Waiting → Connected
   ✅ Video: Shows student camera
   ✅ Status: "🔴 Live"

5. Success!
   ✅ Proctor sees student camera
   ✅ Video is NOT black
   ✅ Status is "Live" with red pulsing dot
```

---

## 📞 Still Not Working?

### Check These:

1. **Browser Console Errors**
   - Open DevTools (F12)
   - Check Console tab
   - Look for red errors
   - Share error messages

2. **Network Tab**
   - Check WebSocket connections
   - Look for failed requests
   - Check response codes

3. **Signaling Server Logs**
   - Check terminal running signaling server
   - Look for connection messages
   - Should see "Student joined" and "Proctor joined"

4. **Try Different Browser**
   - Chrome recommended
   - Firefox also works
   - Safari may have issues

---

**Version:** 3.7.0  
**Date:** October 10, 2025  
**Status:** 🔧 Troubleshooting Guide

💡 **Most likely issue: Signaling server not running or student hasn't started exam!**
