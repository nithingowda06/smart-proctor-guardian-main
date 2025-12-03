# 🔍 Complete Debugging Steps

## 🎯 Current Situation

**Student side:** Shows "streaming" with green checkmark  
**Proctor side:** Stuck on "Waiting..." or "idle"  
**Problem:** Offer not reaching proctor

---

## 📊 Step-by-Step Debugging

### Step 1: Check Signaling Server Terminal

**CRITICAL:** We need to see what the signaling server is doing.

**Look at the terminal where you ran `npm run signaling` or `npm run dev:all`**

**You should see:**
```
[signaling] WebSocket signaling server listening on ws://localhost:8081
[signaling] student joined: student_Mon12MN
[signaling] proctor joined: proctor_Mon12MN
[signaling] Relaying offer to proctor_Mon12MN
[signaling] ✓ Sent offer to proctor_Mon12MN
```

**If you DON'T see these logs:**
- Signaling server not running properly
- Need to restart it

**If you see "✗ Target not found":**
- Proctor not connected when offer sent
- Timing issue

---

### Step 2: Use Debug Button

I added a **"Debug: Resend Offer"** button in the student sidebar.

**How to use:**
1. Student: Start exam (should show "streaming")
2. Proctor: Click "View" (should show "Waiting...")
3. **Student: Press ESC to exit fullscreen**
4. **Student: Click "Debug: Resend Offer" button**
5. **Check both consoles**

**Expected:**
- Student console: `[Student] DEBUG: Offer resent!`
- Signaling server: `[signaling] Relaying offer to proctor_Mon12MN`
- Proctor console: `[Proctor] Received message: offer`

**If proctor receives it after clicking debug button:**
- Timing issue confirmed
- First offer sent too early

---

### Step 3: Check Student Console

**After starting exam, student console should show:**
```
[Student] Effect triggered - isExamActive: true, sessionId: Mon12MN
[Student] Exam is active, starting fresh stream...
[Student] Starting stream...
[Student] WebSocket opened, sending join: {type: "join", role: "student", ...}
[Student] WebSocket ready, starting media...
[Student] Requesting camera access...
[Student] Camera access granted, tracks: 1
[Student] Creating peer connection...
[Student] Adding track: video
[Student] Creating offer...
[Student] Sending offer to: proctor_Mon12MN WebSocket state: 1
[Student] Offer sent successfully!
[Student] Now streaming!
```

**If you DON'T see "Offer sent successfully!":**
- WebSocket not ready
- Check WebSocket state number (should be 1)

**If WebSocket state is 0, 2, or 3:**
- 0 = CONNECTING (not ready yet)
- 2 = CLOSING
- 3 = CLOSED
- Problem: Offer sent before WebSocket ready

---

### Step 4: Check Proctor Console

**After clicking "View", proctor console should show:**
```
[Proctor] Initializing with: {sessionId: "Mon12MN", ...}
[Proctor] Effect running, hasStarted: false
[Proctor] Starting connection...
[Proctor] WebSocket opened, sending join: {...}
[Proctor] Successfully joined session
[Proctor] Received message: offer  ← KEY!
[Proctor] Received offer, creating answer...
[Proctor] Sending answer
[Proctor] Peer connection state: connected
Status: Connected ✅
```

**If you DON'T see "Received message: offer":**
- Offer not reaching proctor
- Check signaling server logs

---

### Step 5: Check Network Tab

**Student tab:**
1. Open DevTools (F12)
2. Go to Network tab
3. Filter by "WS" (WebSocket)
4. Click on `localhost:8081`
5. Go to "Messages" tab
6. **Should see:**
   - ↑ (sent) `{"type":"join","role":"student",...}`
   - ↓ (received) `{"type":"joined",...}`
   - ↑ (sent) `{"type":"offer",...}` ← KEY!

**Proctor tab:**
1. Same steps
2. **Should see:**
   - ↑ (sent) `{"type":"join","role":"proctor",...}`
   - ↓ (received) `{"type":"joined",...}`
   - ↓ (received) `{"type":"offer",...}` ← KEY!
   - ↑ (sent) `{"type":"answer",...}`

---

## 🐛 Common Issues & Fixes

### Issue 1: Signaling Server Not Running

**Symptom:** No logs in signaling server terminal

**Fix:**
```bash
# Stop everything
Ctrl+C

# Restart
npm run dev:all
```

### Issue 2: Offer Sent Before Proctor Joins

**Symptom:** 
- Student sends offer
- Signaling server shows "✗ Target proctor_Mon12MN not found"

**Fix:**
1. Proctor: Click "View" FIRST
2. Wait 1 second
3. Student: Start exam
4. Should work

### Issue 3: WebSocket Closes Immediately

**Symptom:** 
- Student console: `[Student] WebSocket closed`
- Right after opening

**Fix:**
1. Check signaling server is running on port 8081
2. Check no firewall blocking
3. Restart signaling server

### Issue 4: Multiple WebSocket Connections

**Symptom:** Signaling server shows multiple student/proctor connections

**Fix:**
1. Close all tabs
2. Restart signaling server
3. Open fresh tabs
4. Try again

---

## 🎯 Quick Diagnostic Commands

### In Student Console:

```javascript
// Check WebSocket state
console.log('WS state:', wsRef.current?.readyState);
// 0=CONNECTING, 1=OPEN, 2=CLOSING, 3=CLOSED

// Check if peer connection exists
console.log('PC exists:', !!pcRef.current);

// Check stream
console.log('Stream tracks:', streamRef.current?.getTracks().length);
```

### In Proctor Console:

```javascript
// Check if waiting for offer
console.log('Proctor status:', status);

// Check WebSocket
console.log('WS state:', wsRef.current?.readyState);
```

---

## 📋 Complete Test Checklist

### Before Starting:
- [ ] Signaling server running (check terminal)
- [ ] No old WebSocket connections (restart if needed)
- [ ] Fresh browser tabs

### Student Side:
- [ ] Login successful
- [ ] Exam code entered
- [ ] Camera permission granted
- [ ] Approved by proctor
- [ ] Click "Start Exam"
- [ ] Console shows "Offer sent successfully!"
- [ ] Status box shows "streaming" + green
- [ ] WebSocket state is 1 (OPEN)

### Proctor Side:
- [ ] Login successful
- [ ] Student appears in list
- [ ] Click "View"
- [ ] Console shows "Successfully joined session"
- [ ] Console shows "Received message: offer"
- [ ] Video displays
- [ ] Status shows "Connected"

### Signaling Server:
- [ ] Shows "student joined: student_Mon12MN"
- [ ] Shows "proctor joined: proctor_Mon12MN"
- [ ] Shows "Relaying offer to proctor_Mon12MN"
- [ ] Shows "✓ Sent offer to proctor_Mon12MN"
- [ ] Shows "Relaying answer to student_Mon12MN"

---

## 🚀 What to Share

**Please provide:**

1. **Signaling server terminal output** (all logs)
2. **Student console** (all `[Student]` logs)
3. **Proctor console** (all `[Proctor]` logs)
4. **Network tab** (WebSocket messages from both sides)

**Specifically:**
- Does student send offer? (check student console)
- Does signaling server receive it? (check server terminal)
- Does signaling server relay it? (check server terminal)
- Does proctor receive it? (check proctor console)

**This will tell us exactly where the flow breaks!**

---

## 💡 Try This Now

1. **Restart everything:**
   ```bash
   Ctrl+C
   npm run dev:all
   ```

2. **Proctor: Click "View" FIRST** (wait for "Successfully joined")

3. **Student: Start exam** (should send offer)

4. **If still doesn't work:**
   - Student: Press ESC
   - Student: Click "Debug: Resend Offer" button
   - Check if proctor receives it now

5. **Share all three logs:**
   - Signaling server terminal
   - Student console
   - Proctor console

---

**The debug button will help us test if the signaling path works at all!** 🔍
