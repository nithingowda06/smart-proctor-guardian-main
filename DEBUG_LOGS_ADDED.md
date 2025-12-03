# 🔍 Debug Logs Added - Ready to Diagnose

## ✅ What Was Added

I've added extensive logging to the `ProctorVideoReceiver` component to help diagnose the "Waiting..." issue.

---

## 📊 What You'll See Now

### In the Video Player:
- **Status indicator** (top left): Connecting → Waiting → Connected
- **Debug info** (bottom): Real-time status messages
- **Hint text** (below video): "Check browser console (F12) for detailed logs"

### In Browser Console:
Detailed logs showing exactly what's happening:
- `[Proctor] Initializing with: { sessionId, studentId, isOpen, WS_URL }`
- `[Proctor] Starting connection...`
- `[Proctor] WebSocket opened, sending join: {...}`
- `[Proctor] Received message: offer/answer/ice-candidate`
- `[Proctor] Successfully joined session`
- And more...

---

## 🎯 Next Steps

### 1. Refresh the Proctor Tab
- Close the camera view if open
- Refresh the page (F5)
- Click "View" again

### 2. Open Browser Console (F12)
- Look for logs starting with `[Proctor]`
- Check for any errors in red

### 3. Share the Console Output

**Look for these specific logs:**

```
[Proctor] Initializing with: { sessionId: "Mon12MN", ... }
[Proctor] Starting connection...
[Proctor] WebSocket opened, sending join: { type: "join", role: "proctor", sessionId: "Mon12MN" }
[Proctor] Received message: joined { ... }
[Proctor] Successfully joined session
```

**If stuck at "Waiting...", check if you see:**
- ❌ No "Received message: offer" log → Student not sending offer
- ❌ WebSocket error → Connection problem
- ❌ No logs at all → Component not rendering

---

## 🔍 What to Look For

### Success Path:
```
1. [Proctor] Initializing...
2. [Proctor] Starting connection...
3. [Proctor] WebSocket opened
4. [Proctor] Received message: joined
5. [Proctor] Received message: offer  ← KEY!
6. [Proctor] Sending answer
7. [Proctor] Adding ICE candidate (multiple)
8. Status: Connected ✅
```

### If Stuck at "Waiting...":
```
1. [Proctor] Initializing... ✅
2. [Proctor] Starting connection... ✅
3. [Proctor] WebSocket opened ✅
4. [Proctor] Received message: joined ✅
5. ❌ NO "Received message: offer" ← PROBLEM!
```

**This means:** Student is not sending the offer!

---

## 🎯 Student Side Check

If proctor is stuck waiting, we need to check the student side.

### Student Tab - Open Console (F12):

**Look for logs starting with `[Student]`:**
```
[Student] Starting stream...
[Student] WebSocket opened
[Student] Sending offer
```

**If you DON'T see these logs:**
- StudentVideoStream component not active
- Check if `isExamActive` is true
- Check if exam actually started

---

## 🔧 Quick Test

### In Proctor Tab Console:
```javascript
// Check if component is receiving props correctly
console.log('Session ID:', 'Mon12MN');
console.log('Student ID:', 'Mon12MN');
```

### In Student Tab Console:
```javascript
// Check if streaming
console.log('Exam started:', examStarted);
console.log('Student ID:', studentId);

// Check for StudentVideoStream component
const streamComponent = document.querySelector('[data-component="student-video-stream"]');
console.log('Stream component found:', !!streamComponent);
```

---

## 📋 Diagnostic Checklist

When you refresh and click "View", check:

- [ ] Console shows `[Proctor] Initializing...`
- [ ] Console shows `[Proctor] WebSocket opened`
- [ ] Console shows `[Proctor] Successfully joined session`
- [ ] Console shows `[Proctor] Received message: offer` ← **Critical!**
- [ ] Video player shows debug info at bottom
- [ ] Status changes from "Waiting..." to something else

**If you see "Received message: offer"** → Connection should work!  
**If you DON'T see "Received message: offer"** → Student not sending!

---

## 🎬 Action Plan

1. **Refresh proctor tab** (F5)
2. **Open console** (F12)
3. **Click "View"** on student Mon12MN
4. **Watch the console logs**
5. **Share the output** - especially:
   - Any errors (red text)
   - All `[Proctor]` logs
   - Whether you see "Received message: offer"

---

## 💡 Expected Diagnosis

Based on "Waiting..." status with:
- ✅ Signaling server running
- ✅ Student exam started
- ✅ Student streaming active

**Most likely issue:**
- Student is sending offer to wrong target
- Or signaling server not relaying messages
- Or session ID mismatch in signaling

**The console logs will tell us exactly what's happening!**

---

**Refresh the proctor tab now and check the console logs!** 🔍
