# 🚀 Quick Reference Card

## ⚡ Start Commands

```bash
# Start everything
npm run dev:all

# Or individually
npm run dev        # Frontend (port 5173)
npm run db-server  # Database API (port 3001)
npm run signaling  # WebRTC (port 8081)
```

## 🔑 Default Credentials

**Student Login:**
- Exam Code: `OS2024`
- Name: `John Doe`
- ID: `STU001`
- Email: `student@test.com`
- Password: `Student123!`

**Proctor Login:**
- Email: `proctor@test.com`
- Password: `Proctor123!`

## 🗄️ MySQL Quick Setup

```bash
mysql -u root -p
SOURCE server/database-schema.sql;
```

## 🌐 URLs

- Frontend: http://localhost:5173
- Database API: http://localhost:3001/api
- Signaling: ws://localhost:8081

## 📊 Sample Exams

| Code | Title | Duration | Questions |
|------|-------|----------|-----------|
| OS2024 | Operating Systems | 120 min | 5 |
| DS2024 | Data Structures | 90 min | 3 |
| DB2024 | Database Management | 60 min | 2 |

## 🎨 Face Mesh Colors

- 🟢 **Green** = Eyes
- 🟡 **Yellow** = Eyebrows
- 🔵 **Cyan** = Lips
- 🔴 **Red** = Iris centers
- ⚪ **Gray** = Face mesh

## ⚠️ Violation Triggers

- Looking away (left/right/up/down)
- Excessive talking
- No face detected
- Multiple faces
- Tab switching

## 🎯 Testing Checklist

- [ ] MySQL running
- [ ] Database created
- [ ] `.env.local` configured
- [ ] Servers started
- [ ] Camera allowed
- [ ] Face mesh visible
- [ ] Data persists after logout

## 🐛 Quick Fixes

**MySQL not connecting:**
```bash
mysql -u root -p
```

**Port in use:**
```bash
# Change port in .env.local
DB_SERVER_PORT=3002
```

**Face mesh not loading:**
- Check internet (CDN required)
- Allow camera permissions
- Wait 10 seconds

## 📁 Key Files

- `server/db-server.js` - Database API
- `server/database-schema.sql` - MySQL schema
- `src/services/databaseService.ts` - Frontend service
- `.env.local` - Configuration

## 🔧 Environment Variables

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=smart_proctor
VITE_DB_API_URL=http://localhost:3001/api
```

## 📚 Documentation

1. **README_COMPLETE.md** - Complete guide
2. **MYSQL_SETUP.md** - MySQL setup
3. **FEATURES.md** - Feature details
4. **QUICK_START.md** - Testing guide
5. **VISUAL_GUIDE.md** - Visual reference

## ✨ New Features

✅ Face mesh with eyeball/eyebrow/mouth tracking  
✅ Advanced warning system  
✅ Stop exam button (orange)  
✅ Logout button (red)  
✅ MySQL persistent storage  
✅ Multi-tab login support  

## 🎯 Success Indicators

- Face mesh visible with colors
- Gaze direction shown
- Warnings appear when looking away
- Data survives logout
- Multiple tabs work independently

---

**Need Help?** See README_COMPLETE.md or MYSQL_SETUP.md
