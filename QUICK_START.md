# 🚀 Quick Start Guide - Multi-Tab Testing

## Prerequisites
- Node.js installed
- Camera/webcam available
- Modern browser (Chrome/Edge recommended)

## Installation & Setup

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The app will open at `http://localhost:5173`

## 🎭 Multi-Tab Testing Workflow

### Step 1: Setup Test Data (First Time Only)

1. Open the app in your browser
2. Go to **Sign Up** tab
3. Create two accounts:
   
   **Student Account:**
   - Email: `student@test.com`
   - Password: `Student123!`
   - Role: Student
   
   **Proctor Account:**
   - Email: `proctor@test.com`
   - Password: `Proctor123!`
   - Role: Teacher/Proctor

### Step 2: Create an Exam (Proctor)

1. Login as proctor
2. Navigate to Dashboard
3. Create a new exam:
   - Title: "Sample Exam"
   - Code: `TEST2024`
   - Duration: 30 minutes
   - Add some questions
4. **Activate** the exam

### Step 3: Multi-Tab Testing

#### Tab 1 - Student View 🎓

1. Open `http://localhost:5173` in **Tab 1**
2. Login as Student:
   - Exam Code: `TEST2024`
   - Full Name: `John Doe`
   - Student ID: `STU001`
   - Email: `student@test.com`
   - Password: `Student123!`
3. **Allow camera access** when prompted
4. Position your face in the frame
5. Wait for face mesh to appear (colorful mesh overlay)
6. Observe the tracking:
   - ✅ Green eyes tracking
   - ✅ Yellow eyebrows
   - ✅ Cyan lips
   - ✅ Red iris dots
7. Check the overlay info showing:
   - Face count
   - Gaze direction
   - Talking status
   - Eyebrow status

#### Tab 2 - Proctor View 👨‍🏫

1. Open `http://localhost:5173` in **Tab 2** (new tab)
2. Click "Teacher/Proctor? Go to Proctor Login"
3. Login as Proctor:
   - Email: `proctor@test.com`
   - Password: `Proctor123!`
4. View the dashboard showing:
   - Active students
   - Live video feeds
   - Violation alerts
   - Real-time monitoring

#### Tab 3 - Additional Student (Optional) 👥

1. Open `http://localhost:5173` in **Tab 3**
2. Login as another student:
   - Same exam code: `TEST2024`
   - Different name: `Jane Smith`
   - Different ID: `STU002`
   - Same or different email
3. Now proctor can monitor multiple students

## 🧪 Testing Face Mesh Features

### Test Eyeball Tracking 👀

**In Student Tab:**
1. Look at the camera (center) - Status: `Gaze: center` ✅
2. Look left - Status: `Gaze: left` ⚠️ (Warning after ~1 second)
3. Look right - Status: `Gaze: right` ⚠️
4. Look up - Status: `Gaze: up` ⚠️
5. Look down - Status: `Gaze: down` ⚠️

**Expected Behavior:**
- Green status when looking center
- Yellow/Red warning when looking away
- Violation logged after sustained gaze away
- Warning appears in Advanced Warning System panel

### Test Talking Detection 🗣️

**In Student Tab:**
1. Keep mouth closed - Status: Silent ✅
2. Open mouth wide - Status: Talking ⚠️
3. Talk/speak - Status: Talking ⚠️
4. Move lips continuously - Violation triggered

**Expected Behavior:**
- Cyan lip tracking visible
- Talking icon appears when mouth moves
- Warning after sustained talking (~2 seconds)
- Alert in warning system

### Test Eyebrow Detection 😮

**In Student Tab:**
1. Relax face - Status: Neutral ✅
2. Raise eyebrows - Status: Surprised 😮
3. Keep raised - Indicator shows eyebrows raised

**Expected Behavior:**
- Yellow eyebrow lines visible
- Emoji changes from 😐 to 😮
- Real-time tracking in overlay

### Test Face Count Violations 👥

**In Student Tab:**
1. **No Face:** Move out of frame
   - Status: `Faces: 0` ❌
   - Warning: "No face detected"
   - Violation after ~1 second

2. **Multiple Faces:** Have someone join you
   - Status: `Faces: 2` ❌
   - Warning: "Multiple faces detected"
   - Immediate violation

3. **Single Face:** Return to normal
   - Status: `Faces: 1` ✅
   - Status clears after ~0.5 seconds

## 📊 Monitoring the Warning System

### In Student Tab - Right Sidebar

**Advanced Warning System Panel:**
- **Violation Level Progress Bar:**
  - Green (0-40%): Safe
  - Yellow (40-70%): Caution
  - Red (70-100%): Critical

- **Current State Indicators:**
  - Face count with checkmark/X
  - Gaze direction with eye icon
  - Speech detection status
  - Expression indicator

- **Recent Warnings List:**
  - Scrollable violation history
  - Timestamps
  - Severity badges
  - Icon-based categorization

- **Violation Summary:**
  - High severity count (red)
  - Medium severity count (orange)
  - Low severity count (yellow)

### In Proctor Tab - Dashboard

**Monitor:**
- Live student video feeds
- Real-time violation alerts
- Student status indicators
- Approve/reject controls

## 🎯 Testing Scenarios

### Scenario 1: Normal Exam Behavior ✅
1. Student looks at screen (center gaze)
2. No talking
3. Single face visible
4. No violations triggered
5. Exam proceeds normally

### Scenario 2: Looking Away ⚠️
1. Student looks left for 2 seconds
2. Warning appears: "Looking left"
3. Violation logged
4. Progress bar increases
5. Proctor sees alert

### Scenario 3: Talking During Exam ⚠️
1. Student starts talking
2. Mouth movement detected
3. Warning: "Excessive talking detected"
4. Violation severity: Medium
5. Alert sent to proctor

### Scenario 4: Multiple People ❌
1. Second person enters frame
2. Immediate detection: "2 faces detected"
3. High severity violation
4. Progress bar jumps significantly
5. Critical alert to proctor

### Scenario 5: Leaving Frame ❌
1. Student moves away from camera
2. "No face detected" warning
3. Continuous violation while absent
4. High severity
5. May trigger exam termination

### Scenario 6: Critical Violations 🚨
1. Accumulate 5 high-severity violations
2. Progress bar reaches 100%
3. Critical alert appears
4. Exam automatically terminated
5. Student redirected to portal

## 🎨 Visual Indicators Guide

### Face Mesh Colors
- **Gray mesh**: Face tessellation (468 points)
- **Green lines**: Eye contours
- **Yellow lines**: Eyebrow contours
- **Cyan lines**: Lip contours
- **Red dots**: Iris centers

### Status Colors
- **Green**: Normal/OK
- **Yellow**: Warning/Caution
- **Orange**: Medium severity
- **Red**: High severity/Critical
- **Blue**: Information

### Animation Effects
- **Pulse**: Active monitoring
- **Glow**: Eye tracking active
- **Shake**: Critical alert
- **Bounce**: New violation
- **Shimmer**: Loading state

## 🔧 Troubleshooting

### Camera Not Working
```bash
# Check browser console for errors
# Common fixes:
1. Refresh the page
2. Clear browser cache
3. Check camera permissions in browser settings
4. Close other apps using camera
5. Try different browser
```

### Face Mesh Not Appearing
```bash
# Verify MediaPipe loading:
1. Check browser console for CDN errors
2. Ensure internet connection
3. Wait 5-10 seconds for model to load
4. Check if "Loading AI Model..." appears
5. Try incognito/private mode
```

### Violations Not Triggering
```bash
# Debug steps:
1. Ensure exam has started (not just preview)
2. Check if monitoring is "Active" (green pulse)
3. Verify face is clearly visible
4. Ensure good lighting
5. Check console for JavaScript errors
```

### Multi-Tab Not Working
```bash
# Session isolation:
1. Ensure using different tabs (not windows)
2. Clear sessionStorage if needed:
   - Open DevTools > Application > Session Storage
   - Clear all entries
3. Try logging out and back in
4. Use incognito for one session
```

## 📱 Browser DevTools Tips

### Check Session Storage
```javascript
// In browser console:
console.log('Student ID:', sessionStorage.getItem('studentId'));
console.log('Exam Code:', sessionStorage.getItem('examCode'));
console.log('User Role:', sessionStorage.getItem('userRole'));
```

### Monitor Face Mesh State
```javascript
// Check if face mesh is active:
// Look for console logs:
// "Loading FaceMesh model..."
// "FaceMesh model loaded successfully"
// "Requesting camera access..."
// "Camera access granted"
```

### View Violations
```javascript
// In browser console:
const violations = JSON.parse(localStorage.getItem('proctor_violations') || '[]');
console.table(violations);
```

## 🎓 Best Practices

### For Testing
1. Use good lighting
2. Position face clearly in frame
3. Maintain ~2 feet distance from camera
4. Test one feature at a time
5. Check both student and proctor views
6. Monitor console for errors

### For Development
1. Keep DevTools open
2. Monitor network requests
3. Check console for warnings
4. Test in multiple browsers
5. Clear cache between major changes

## 📚 Additional Resources

- **FEATURES.md**: Detailed feature documentation
- **README.md**: Project overview
- **Browser Console**: Real-time debugging
- **Network Tab**: API call monitoring

## 🆘 Need Help?

1. Check browser console for errors
2. Review FEATURES.md for technical details
3. Ensure all dependencies installed
4. Verify camera permissions
5. Test in Chrome/Edge first

---

**Happy Testing! 🎉**

Remember: You can have unlimited tabs open, each with independent sessions for comprehensive testing!
