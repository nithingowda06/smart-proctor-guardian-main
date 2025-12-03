# 🔓 How to Exit Fullscreen & Check Student Status

## ✅ Quick Solution

### Method 1: Press ESC Key
Simply press the **ESC** key on your keyboard to exit fullscreen mode.

Then you can open DevTools (F12) to see console logs.

---

### Method 2: Check Visual Status (No Console Needed!)

I've added visible debug info to the student page. Look in the **AI Monitoring sidebar** on the right.

You should see a box showing:
```
Session: Mon12MN
Status: streaming (or connecting/idle/error)
✓ Streaming to proctor (green) 
  OR
⚠ Not streaming (orange)
```

---

## 🎯 What to Look For

### If you see:
```
✓ Streaming to proctor
Status: streaming
```
**Good!** Student IS streaming. The issue is on the proctor/signaling side.

### If you see:
```
⚠ Not streaming
Status: idle or connecting
```
**Problem!** Student is NOT streaming. This is why proctor sees "Waiting..."

---

## 🔍 Quick Check (No Console Needed)

1. **Press ESC** to exit fullscreen
2. **Look at the right sidebar** (AI Monitoring section)
3. **Find the status box** under "Live monitoring active"
4. **Check the status:**
   - ✓ **Green "Streaming to proctor"** = Working
   - ⚠ **Orange "Not streaming"** = Problem!

---

## 📊 What Each Status Means

| Status | Color | Meaning | Action |
|--------|-------|---------|--------|
| **streaming** | Green | ✓ Sending video to proctor | Good! |
| **connecting** | Yellow | Trying to connect | Wait a moment |
| **idle** | Gray | Not started | Problem! |
| **error** | Red | Connection failed | Check camera/network |

---

## 🔧 If Status is NOT "streaming"

### Problem: Student not streaming even though exam started

**Possible causes:**
1. `isExamActive` prop is false
2. `sessionId` is null
3. WebSocket connection failed
4. Camera access denied

**Quick fix:**
1. Press ESC to exit fullscreen
2. Press F5 to refresh page
3. Start exam again
4. Check status box again

---

## 🎯 Expected Flow

### When exam starts:
```
Status: idle
  ↓
Status: connecting (yellow)
  ↓
Status: streaming (green) ✓
```

### If stuck at "connecting":
- WebSocket issue
- Signaling server problem
- Check console for errors

### If stuck at "idle":
- Component not starting
- `isExamActive` is false
- Need to check why

---

## 💡 Quick Test

1. **Exit fullscreen** (ESC)
2. **Look at status box** in right sidebar
3. **Tell me what you see:**
   - Session ID?
   - Status?
   - Green checkmark or orange warning?

This will tell us if the student is actually streaming!

---

## 🚀 Alternative: Open Console While in Fullscreen

### Windows:
1. Press **F12** (might exit fullscreen automatically)
2. Or press **Ctrl + Shift + I**
3. Or right-click anywhere → "Inspect"

### If that exits fullscreen:
That's fine! We need to see the console anyway.

---

## 📋 What to Share

After exiting fullscreen, tell me:

1. **What does the status box show?**
   - Session: ?
   - Status: ?
   - Green checkmark or orange warning?

2. **If you can open console (F12):**
   - Any `[Student]` logs?
   - Any errors in red?

This will tell us exactly what's wrong!

---

**Press ESC now, check the status box in the right sidebar, and tell me what it says!** 🔍
