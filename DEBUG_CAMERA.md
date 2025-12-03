# 🔍 Debug Camera Connection - Session Mon12MN

## ✅ Signaling Server Status: RUNNING

Port 8081 is active with 2 established connections.

---

## 🎯 Next Steps to Debug

### Step 1: Check Student Tab

Open browser console (F12) in the **student tab** and run:

```javascript
// Check if exam is started
console.log('Exam started:', examStarted);

// Check student ID
console.log('Student ID:', studentId);

// Check if StudentVideoStream component is active
const videos = document.querySelectorAll('video');
console.log('Number of video elements:', videos.length);

// Check each video's stream
videos.forEach((video, index) => {
  console.log(`Video ${index}:`, {
    srcObject: video.srcObject,
    tracks: video.srcObject?.getTracks().map(t => ({
      kind: t.kind,
      enabled: t.enabled,
      readyState: t.readyState
    }))
  });
});

// Check for "Live monitoring active" text
const monitoringText = document.body.innerText.includes('Live monitoring active');
console.log('Is monitoring active:', monitoringText);
```

**Expected Output:**
```
Exam started: true
Student ID: Mon12MN
Number of video elements: 1 or more
Video 0: { srcObject: MediaStream, tracks: [...] }
Is monitoring active: true
```

---

### Step 2: Check Proctor Tab

Open browser console (F12) in the **proctor tab** and run:

```javascript
// Check student data
console.log('Viewing student:', viewingStudent);

// Check if ProctorVideoReceiver is rendered
const proctorVideos = document.querySelectorAll('video');
console.log('Proctor video elements:', proctorVideos.length);

// Check WebSocket connections
console.log('WebSocket connections:', performance.getEntriesByType('resource').filter(r => r.name.includes('8081')));
```

---

### Step 3: Check Network Tab (Both Tabs)

#### Student Tab:
1. Open DevTools (F12)
2. Go to **Network** tab
3. Filter: **WS** (WebSocket)
4. Look for `localhost:8081`
5. Click on it
6. Go to **Messages** tab

**Should see:**
```json
↑ {"type":"join","role":"student","sessionId":"Mon12MN","studentId":"Mon12MN"}
↓ {"type":"joined","key":"student_Mon12MN"}
↑ {"type":"offer","offer":{...},"target":"proctor_Mon12MN"}
```

#### Proctor Tab:
1. Same steps as above

**Should see:**
```json
↑ {"type":"join","role":"proctor","sessionId":"Mon12MN","studentId":"Mon12MN"}
↓ {"type":"joined","key":"proctor_Mon12MN"}
↓ {"type":"offer","offer":{...}}
↑ {"type":"answer","answer":{...},"target":"student_Mon12MN"}
```

---

## 🔧 Quick Fixes

### Fix 1: Restart Student Stream

**In student tab console:**
```javascript
// Force stop monitoring
setIsMonitoringActive(false);

// Wait 1 second, then restart
setTimeout(() => {
  setIsMonitoringActive(true);
}, 1000);
```

### Fix 2: Refresh Both Tabs

1. Close proctor view (if open)
2. Refresh student tab (F5)
3. Start exam again
4. Refresh proctor tab (F5)
5. Click "View" again

### Fix 3: Clear Everything and Restart

**Close both tabs, then in terminal:**
```bash
# Stop servers (Ctrl+C)

# Restart
npm run dev:all
```

**Then:**
1. Open student tab → Login → Start exam
2. Wait for "🔴 Live monitoring active"
3. Open proctor tab → Approve → View

---

## 🎯 Specific Checks for Your Session

**Session ID:** Mon12MN  
**Student ID:** Mon12MN  
**Exam:** DBMS123VZ4M

### Check 1: Is Student Actually Streaming?

**Student tab - Look for this in UI:**
- "🔴 Live monitoring active" text
- Green pulsing dot
- "Active" status

**If NOT visible:**
- Student hasn't started exam properly
- Click "Start Exam" button again

### Check 2: WebSocket Messages

**Both tabs should show in Network → WS → Messages:**

Student sends:
```json
{
  "type": "join",
  "role": "student", 
  "sessionId": "Mon12MN",
  "studentId": "Mon12MN"
}
```

Proctor sends:
```json
{
  "type": "join",
  "role": "proctor",
  "sessionId": "Mon12MN", 
  "studentId": "Mon12MN"
}
```

**If messages don't match** → Session ID mismatch!

---

## 🐛 Common Issues for "Waiting..." Status

### Issue 1: Student Not Streaming
**Symptom:** Proctor stuck on "Waiting..."  
**Cause:** Student exam not actually started  
**Fix:** Student must click "Start Exam" and see "Live monitoring active"

### Issue 2: WebSocket Not Connected
**Symptom:** No WS connection in Network tab  
**Cause:** Signaling server issue or browser blocking  
**Fix:** Check console for WebSocket errors

### Issue 3: Offer/Answer Not Exchanged
**Symptom:** WebSocket connected but no video  
**Cause:** WebRTC negotiation failed  
**Fix:** Check ICE candidates being exchanged

### Issue 4: Camera Permission Denied
**Symptom:** Student can't start streaming  
**Cause:** Browser blocked camera  
**Fix:** Grant camera permission, refresh

---

## 📊 Expected Timeline

```
0s  - Proctor clicks "View"
     Status: Idle → Connecting

1s  - WebSocket connects
     Status: Connecting → Waiting

2s  - Student offer received
     Status: Waiting → Waiting (processing)

3s  - ICE candidates exchanged
     Status: Waiting → Connected

4s  - Video starts playing
     Status: Connected (🔴 Live)
```

**If stuck at "Waiting..." for >5 seconds:**
- Student is not streaming
- Or WebSocket messages not being relayed

---

## 🎬 Action Plan

1. **Student Tab:**
   - Check console for errors
   - Verify "Live monitoring active" is visible
   - Check video elements have streams
   - Check Network → WS → Messages

2. **Proctor Tab:**
   - Check console for errors
   - Verify session ID matches: Mon12MN
   - Check Network → WS → Messages
   - Look for offer/answer exchange

3. **If Still Not Working:**
   - Copy all console errors
   - Copy WebSocket messages from both tabs
   - Check if student video element has srcObject

---

## 💡 Most Likely Issue

Based on "Waiting..." status with signaling server running:

**Student is not actually streaming yet!**

**Verify:**
- Student clicked "Start Exam" (not just logged in)
- Student sees "🔴 Live monitoring active"
- Student's camera light is ON
- Student console shows no errors

**If student IS streaming but proctor still waiting:**
- Check WebSocket messages match
- Verify session IDs are identical
- Look for WebRTC errors in console

---

**Run the console commands above and share the output to debug further!** 🔍
