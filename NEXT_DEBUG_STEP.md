# 🔍 Next Debug Step - Check Student Side

## ✅ What We Know

From the proctor console logs:
- ✅ Proctor successfully joined session
- ✅ WebSocket connected
- ✅ Session ID: Mon12MN
- ❌ **No "Received message: offer" log** ← Student not sending!

---

## 🎯 Next Step: Check Student Tab

I've added extensive logging to the student side too. Now we need to check the **student tab console**.

---

## 📊 What to Do

### 1. Go to Student Tab
The tab where the exam is running (Mon12MN)

### 2. Open Console (F12)

### 3. Look for These Logs

**You should see:**
```
[Student] Component initialized: { sessionId: "Mon12MN", studentId: "Mon12MN", isExamActive: true }
[Student] Starting stream...
[Student] WebSocket opened, sending join: { type: "join", role: "student", ... }
[Student] Requesting camera access...
[Student] Camera access granted, tracks: 1
[Student] Creating peer connection...
[Student] Adding track: video
[Student] Creating offer...
[Student] Sending offer to: proctor_Mon12MN
[Student] Now streaming!
```

---

## 🔍 Diagnosis Based on Logs

### Scenario 1: No [Student] logs at all
**Problem:** StudentVideoStream component not rendering or not active  
**Cause:** `isExamActive` is false  
**Fix:** Make sure exam is actually started (not just logged in)

### Scenario 2: Logs stop at "Not starting"
```
[Student] Not starting - isExamActive: false, sessionId: Mon12MN
```
**Problem:** Exam not marked as active  
**Cause:** `examStarted` state is false  
**Fix:** Click "Start Exam" button again

### Scenario 3: Logs stop at "Requesting camera access"
```
[Student] Requesting camera access...
(no more logs)
```
**Problem:** Camera permission denied or error  
**Cause:** Browser blocking camera  
**Fix:** Grant camera permission, refresh page

### Scenario 4: Logs show "Sending offer" but proctor doesn't receive
```
[Student] Sending offer to: proctor_Mon12MN
```
**Problem:** Signaling server not relaying messages  
**Cause:** Target mismatch or server issue  
**Fix:** Check signaling server logs

---

## 🎯 Expected Complete Flow

### Student Console:
```
[Student] Component initialized: {...}
[Student] Starting stream...
[Student] WebSocket opened, sending join: {...}
[Student] Successfully joined session
[Student] Requesting camera access...
[Student] Camera access granted, tracks: 1
[Student] Creating peer connection...
[Student] Adding track: video
[Student] Creating offer...
[Student] Sending offer to: proctor_Mon12MN  ← KEY!
[Student] Now streaming!
[Student] Sending ICE candidate (multiple times)
[Student] Received message: answer
[Student] Remote description set successfully
```

### Proctor Console:
```
[Proctor] Initializing with: {...}
[Proctor] Starting connection...
[Proctor] WebSocket opened, sending join: {...}
[Proctor] Successfully joined session
[Proctor] Received message: offer  ← Should appear after student sends!
[Proctor] Sending answer
[Proctor] Adding ICE candidate (multiple times)
Status: Connected ✅
```

---

## 🔧 Quick Checks

### In Student Tab Console:

**Check 1: Is component active?**
```javascript
console.log('Exam started:', examStarted);
console.log('Student ID:', studentId);
```

**Check 2: Is StudentVideoStream rendered?**
```javascript
// Look for the component in the page
document.body.innerText.includes('Live monitoring active')
```

**Check 3: WebSocket state**
```javascript
// Check if WebSocket is connected
// (This will be in the logs automatically now)
```

---

## 💡 Most Likely Issues

Based on the symptoms:

### Issue 1: Component Not Starting
- `isExamActive` is false
- Exam not actually started
- **Fix:** Click "Start Exam" button

### Issue 2: Camera Permission Issue
- getUserMedia fails
- No camera access
- **Fix:** Grant permission, refresh

### Issue 3: WebSocket Not Connecting
- Student WebSocket fails to open
- **Fix:** Check signaling server

### Issue 4: Offer Not Being Sent
- WebSocket opens but offer not sent
- **Fix:** Check timing, may need to wait for WebSocket ready

---

## 🎬 Action Plan

1. **Go to student tab**
2. **Open console (F12)**
3. **Look for `[Student]` logs**
4. **Share the output**

Specifically, tell me:
- ✅ Do you see "[Student] Starting stream..."?
- ✅ Do you see "[Student] Sending offer to: proctor_Mon12MN"?
- ❌ Any errors in red?
- ❌ Where do the logs stop?

---

## 📋 Quick Checklist

In student tab, verify:
- [ ] Console shows `[Student]` logs
- [ ] See "Starting stream..."
- [ ] See "Camera access granted"
- [ ] See "Sending offer to: proctor_Mon12MN"
- [ ] No errors in console
- [ ] "🔴 Live monitoring active" visible in UI

---

**Please check the student tab console now and share what `[Student]` logs you see!** 🔍

The logs will tell us exactly why the offer isn't reaching the proctor.
