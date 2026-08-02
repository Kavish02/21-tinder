const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { initDB, getDB, save } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure upload directories exist
const uploadDir = path.join(__dirname, 'public', 'uploads');
const rootUploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
if (!fs.existsSync(rootUploadDir)) fs.mkdirSync(rootUploadDir, { recursive: true });

// Helper to save base64 image data to disk
function saveBase64Image(base64Str) {
  if (!base64Str) return '';
  if (!base64Str.includes('base64,')) return base64Str;
  try {
    const parts = base64Str.split('base64,');
    const cleanBase64 = parts[1].replace(/\s/g, '');
    const filename = `photo-${Date.now()}-${uuidv4().slice(0, 8)}.jpg`;
    const filepath = path.join(uploadDir, filename);
    fs.writeFileSync(filepath, Buffer.from(cleanBase64, 'base64'));
    return `/uploads/${filename}`;
  } catch (err) {
    console.error('Error saving base64 image:', err);
    return '';
  }
}

// Multer storage setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `photo-${Date.now()}-${uuidv4().slice(0, 8)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(null, true);
    }
  }
});

// ── Middleware ──
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'suttinder-secret-key-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 7 * 24 * 60 * 60 * 1000, httpOnly: true, sameSite: 'lax' }
}));

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

// Helper: run query and return rows
function queryAll(sql, params = []) {
  const db = getDB();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}
function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}
function run(sql, params = []) {
  const db = getDB();
  db.run(sql, params);
  save();
}

function getUserWithPhotos(id) {
  const user = queryOne('SELECT id, username, email, name, age, brand, bio, photo_url, location, hobbies, looking_for FROM users WHERE id = ?', [id]);
  if (!user) return null;
  const photos = queryAll('SELECT id, photo_url, is_primary, created_at FROM user_photos WHERE user_id = ? ORDER BY is_primary DESC, created_at DESC', [id]);
  user.photos = photos;
  if (photos.length > 0) {
    const primary = photos.find(p => p.is_primary) || photos[0];
    user.photo_url = primary.photo_url;
  }
  return user;
}

// ══════════════════════════════════
//  AUTH
// ══════════════════════════════════

app.post('/api/signup', async (req, res) => {
  try {
    const { username, email, password, name, age, brand, bio, photo_url, photos, location, hobbies, looking_for } = req.body;
    if (!username || !email || !password || !name) return res.status(400).json({ error: 'All fields are required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    
    // Mandatory age validation (21+)
    const userAge = parseInt(age);
    if (isNaN(userAge) || userAge < 21) {
      return res.status(400).json({ error: '⚠️ You must be at least 21 years old to register on Suttinder!' });
    }

    // Enforce minimum 2 photos requirement
    const photoList = (photos && Array.isArray(photos)) ? photos.filter(p => !!p) : (photo_url ? [photo_url] : []);
    if (photoList.length < 2) {
      return res.status(400).json({ error: 'Minimum 2 photos are required to create a profile!' });
    }

    const existing = queryOne('SELECT id FROM users WHERE username = ? OR email = ?', [username.toLowerCase(), email.toLowerCase()]);
    if (existing) return res.status(409).json({ error: 'Username or email already taken' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const id = uuidv4();
    const primaryPhoto = photoList[0] || '';
    const userLoc = location || 'Connaught Place, Delhi';
    const userHobbies = hobbies || 'Music 🎵, Coffee ☕, Travel ✈️';
    const userLookingFor = looking_for || 'Smoke & Chai Buddy ☕🚬';

    run('INSERT INTO users (id, username, email, password, name, age, brand, bio, photo_url, location, hobbies, looking_for) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, username.toLowerCase(), email.toLowerCase(), hashedPassword, name, userAge, brand || 'Gold Flake', bio || '', primaryPhoto, userLoc, userHobbies, userLookingFor]);

    // Insert all uploaded photos to database and disk
    photoList.forEach((pUrl, idx) => {
      const finalUrl = saveBase64Image(pUrl);
      const photoId = uuidv4();
      run('INSERT INTO user_photos (id, user_id, photo_url, is_primary) VALUES (?, ?, ?, ?)',
        [photoId, id, finalUrl, idx === 0 ? 1 : 0]);
    });

    // Ensure user photo_url is set to the first photo's final URL
    const savedPhotos = queryAll('SELECT photo_url FROM user_photos WHERE user_id = ? ORDER BY is_primary DESC', [id]);
    if (savedPhotos.length > 0) {
      run('UPDATE users SET photo_url = ? WHERE id = ?', [savedPhotos[0].photo_url, id]);
    }

    req.session.userId = id;
    const user = getUserWithPhotos(id);
    res.json({ success: true, user });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password are required' });

    const user = queryOne('SELECT * FROM users WHERE username = ? OR email = ?', [username.toLowerCase(), username.toLowerCase()]);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    req.session.userId = user.id;
    const fullUser = getUserWithPhotos(user.id);
    res.json({ success: true, user: fullUser });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/me', requireAuth, (req, res) => {
  const user = getUserWithPhotos(req.session.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

app.put('/api/profile', requireAuth, (req, res) => {
  const { name, age, brand, bio, photo_url, location, hobbies, looking_for } = req.body;
  const userAge = parseInt(age);
  if (age !== undefined && (isNaN(userAge) || userAge < 21)) {
    return res.status(400).json({ error: '⚠️ Minimum age requirement is 21!' });
  }

  const currentUserData = queryOne('SELECT * FROM users WHERE id = ?', [req.session.userId]);
  const newName = name !== undefined ? name : currentUserData.name;
  const newAge = !isNaN(userAge) ? userAge : currentUserData.age;
  const newBrand = brand !== undefined ? brand : currentUserData.brand;
  const newBio = bio !== undefined ? bio : currentUserData.bio;
  const loc = location !== undefined ? location : (currentUserData.location || 'Connaught Place, Delhi');
  const newHobbies = hobbies !== undefined ? hobbies : (currentUserData.hobbies || 'Music 🎵, Coffee ☕, Travel ✈️');
  const newLookingFor = looking_for !== undefined ? looking_for : (currentUserData.looking_for || 'Smoke & Chai Buddy ☕🚬');

  run('UPDATE users SET name = ?, age = ?, brand = ?, bio = ?, location = ?, hobbies = ?, looking_for = ? WHERE id = ?',
    [newName, newAge, newBrand, newBio, loc, newHobbies, newLookingFor, req.session.userId]);
  if (photo_url !== undefined) {
    run('UPDATE users SET photo_url = ? WHERE id = ?', [photo_url, req.session.userId]);
  }
  const user = getUserWithPhotos(req.session.userId);
  res.json({ success: true, user });
});

// ══════════════════════════════════
//  PHOTO STORAGE & UPLOAD
// ══════════════════════════════════

app.post('/api/upload-photo', requireAuth, upload.single('photo'), (req, res) => {
  try {
    const userId = req.session.userId;
    const existingPhotos = queryAll('SELECT id FROM user_photos WHERE user_id = ?', [userId]);

    if (existingPhotos.length >= 6) {
      return res.status(400).json({ error: 'Maximum 6 photos allowed on profile!' });
    }

    let photoUrl = '';
    if (req.file) {
      photoUrl = `/uploads/${req.file.filename}`;
    } else if (req.body && req.body.photoData) {
      photoUrl = saveBase64Image(req.body.photoData);
    } else {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const photoId = uuidv4();
    const isPrimary = existingPhotos.length === 0 ? 1 : 0;

    run('INSERT INTO user_photos (id, user_id, photo_url, is_primary) VALUES (?, ?, ?, ?)',
      [photoId, userId, photoUrl, isPrimary]);

    if (isPrimary || !queryOne('SELECT photo_url FROM users WHERE id = ?', [userId])?.photo_url) {
      run('UPDATE users SET photo_url = ? WHERE id = ?', [photoUrl, userId]);
    }

    const user = getUserWithPhotos(userId);
    res.json({ success: true, photoUrl, photoId, user });
  } catch (err) {
    console.error('Photo upload error:', err);
    res.status(500).json({ error: 'Failed to upload photo' });
  }
});

app.post('/api/photos/:id/set-primary', requireAuth, (req, res) => {
  const photoId = req.params.id;
  const userId = req.session.userId;

  const photo = queryOne('SELECT * FROM user_photos WHERE id = ? AND user_id = ?', [photoId, userId]);
  if (!photo) return res.status(404).json({ error: 'Photo not found' });

  run('UPDATE user_photos SET is_primary = 0 WHERE user_id = ?', [userId]);
  run('UPDATE user_photos SET is_primary = 1 WHERE id = ?', [photoId]);
  run('UPDATE users SET photo_url = ? WHERE id = ?', [photo.photo_url, userId]);

  const user = getUserWithPhotos(userId);
  res.json({ success: true, user });
});

app.delete('/api/photos/:id', requireAuth, (req, res) => {
  const photoId = req.params.id;
  const userId = req.session.userId;

  const existingPhotos = queryAll('SELECT id FROM user_photos WHERE user_id = ?', [userId]);
  if (existingPhotos.length <= 2) {
    return res.status(400).json({ error: 'Minimum 2 photos are required on your profile!' });
  }

  const photo = queryOne('SELECT * FROM user_photos WHERE id = ? AND user_id = ?', [photoId, userId]);
  if (!photo) return res.status(404).json({ error: 'Photo not found' });

  if (photo.photo_url.startsWith('/uploads/')) {
    const filename = photo.photo_url.replace('/uploads/', '');
    const filepath = path.join(uploadDir, filename);
    if (fs.existsSync(filepath)) {
      try { fs.unlinkSync(filepath); } catch {}
    }
  }

  run('DELETE FROM user_photos WHERE id = ?', [photoId]);

  const remaining = queryAll('SELECT * FROM user_photos WHERE user_id = ? ORDER BY created_at DESC', [userId]);
  if (remaining.length > 0) {
    run('UPDATE user_photos SET is_primary = 1 WHERE id = ?', [remaining[0].id]);
    run('UPDATE users SET photo_url = ? WHERE id = ?', [remaining[0].photo_url, userId]);
  } else {
    run("UPDATE users SET photo_url = '' WHERE id = ?", [userId]);
  }

  const user = getUserWithPhotos(userId);
  res.json({ success: true, user });
});

app.get('/api/user-photos/:userId', requireAuth, (req, res) => {
  const photos = queryAll('SELECT id, photo_url, is_primary FROM user_photos WHERE user_id = ? ORDER BY is_primary DESC, created_at DESC', [req.params.userId]);
  res.json({ photos });
});

// ══════════════════════════════════
//  DISCOVER / SWIPE
// ══════════════════════════════════

app.get('/api/discover', requireAuth, (req, res) => {
  const profiles = queryAll(
    `SELECT id, name, age, brand, bio, username, photo_url, location, hobbies, looking_for FROM users
     WHERE id != ? AND id NOT IN (SELECT swiped_id FROM swipes WHERE swiper_id = ?)
     ORDER BY RANDOM() LIMIT 20`,
    [req.session.userId, req.session.userId]
  );

  profiles.forEach(p => {
    p.photos = queryAll('SELECT id, photo_url, is_primary FROM user_photos WHERE user_id = ? ORDER BY is_primary DESC, created_at DESC', [p.id]);
    if (p.photos.length > 0) {
      const primary = p.photos.find(ph => ph.is_primary) || p.photos[0];
      p.photo_url = primary.photo_url;
    }
  });

  res.json({ profiles });
});

app.post('/api/swipe', requireAuth, (req, res) => {
  const { targetId, action } = req.body;
  if (!targetId || !['like', 'nope', 'share'].includes(action))
    return res.status(400).json({ error: 'Invalid swipe' });

  try {
    run('INSERT OR REPLACE INTO swipes (swiper_id, swiped_id, action) VALUES (?, ?, ?)',
      [req.session.userId, targetId, action]);
  } catch { /* ignore dups */ }

  let matched = false, matchData = null;

  if (action === 'like' || action === 'share') {
    const theirSwipe = queryOne(
      "SELECT * FROM swipes WHERE swiper_id = ? AND swiped_id = ? AND action IN ('like','share')",
      [targetId, req.session.userId]
    );

    if (theirSwipe || action === 'share') {
      const existingMatch = queryOne(
        'SELECT * FROM matches WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)',
        [req.session.userId, targetId, targetId, req.session.userId]
      );
      if (!existingMatch) {
        const me = queryOne('SELECT brand FROM users WHERE id = ?', [req.session.userId]);
        const them = getUserWithPhotos(targetId);
        run('INSERT INTO matches (user1_id, user2_id, brand) VALUES (?, ?, ?)',
          [req.session.userId, targetId, me.brand === them.brand ? me.brand : me.brand + ' × ' + them.brand]);
        const newMatch = queryOne(
          'SELECT id FROM matches WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?) ORDER BY id DESC LIMIT 1',
          [req.session.userId, targetId, targetId, req.session.userId]
        );
        matched = true;
        matchData = { profile: them, sameBrand: me.brand === them.brand, brand: me.brand, matchId: newMatch?.id };
      }
    }
  }
  res.json({ success: true, matched, matchData });
});

app.get('/api/matches', requireAuth, (req, res) => {
  const uid = req.session.userId;
  const matches = queryAll(
    `SELECT m.id as match_id, m.brand as match_brand_combined, m.created_at as matched_at,
      CASE WHEN m.user1_id = ? THEN u2.id ELSE u1.id END as match_user_id,
      CASE WHEN m.user1_id = ? THEN u2.name ELSE u1.name END as match_name,
      CASE WHEN m.user1_id = ? THEN u2.age ELSE u1.age END as match_age,
      CASE WHEN m.user1_id = ? THEN u2.brand ELSE u1.brand END as match_brand,
      CASE WHEN m.user1_id = ? THEN u2.bio ELSE u1.bio END as match_bio,
      CASE WHEN m.user1_id = ? THEN u2.photo_url ELSE u1.photo_url END as match_photo_url,
      CASE WHEN m.user1_id = ? THEN u2.location ELSE u1.location END as match_location
     FROM matches m
     JOIN users u1 ON m.user1_id = u1.id
     JOIN users u2 ON m.user2_id = u2.id
     WHERE m.user1_id = ? OR m.user2_id = ?
     ORDER BY m.created_at DESC`,
    [uid, uid, uid, uid, uid, uid, uid, uid, uid]
  );

  matches.forEach(m => {
    m.match_photos = queryAll('SELECT photo_url FROM user_photos WHERE user_id = ? ORDER BY is_primary DESC', [m.match_user_id]);
    if (!m.match_photo_url && m.match_photos.length > 0) {
      m.match_photo_url = m.match_photos[0].photo_url;
    }
    const lastMsg = queryOne('SELECT text, sender_id, created_at FROM messages WHERE match_id = ? ORDER BY id DESC LIMIT 1', [m.match_id]);
    m.last_message = lastMsg ? lastMsg.text : 'Click to start chatting 🚬';
  });

  res.json({ matches });
});

// ══════════════════════════════════
//  CHAT / MESSAGING ROUTES
// ══════════════════════════════════

app.get('/api/matches/:matchId/messages', requireAuth, (req, res) => {
  const matchId = req.params.matchId;
  const uid = req.session.userId;

  const match = queryOne('SELECT * FROM matches WHERE id = ? AND (user1_id = ? OR user2_id = ?)', [matchId, uid, uid]);
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const messages = queryAll('SELECT id, match_id, sender_id, receiver_id, text, created_at FROM messages WHERE match_id = ? ORDER BY created_at ASC', [matchId]);
  res.json({ messages });
});

app.post('/api/matches/:matchId/messages', requireAuth, (req, res) => {
  const matchId = req.params.matchId;
  const uid = req.session.userId;
  const { text } = req.body;

  if (!text || !text.trim()) return res.status(400).json({ error: 'Message cannot be empty' });

  const match = queryOne('SELECT * FROM matches WHERE id = ? AND (user1_id = ? OR user2_id = ?)', [matchId, uid, uid]);
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const receiverId = match.user1_id === uid ? match.user2_id : match.user1_id;

  run('INSERT INTO messages (match_id, sender_id, receiver_id, text) VALUES (?, ?, ?, ?)',
    [matchId, uid, receiverId, text.trim()]);

  const newMessage = queryOne('SELECT id, match_id, sender_id, receiver_id, text, created_at FROM messages WHERE match_id = ? ORDER BY id DESC LIMIT 1', [matchId]);

  res.json({ success: true, message: newMessage });
});

app.get('/api/stats', requireAuth, (req, res) => {
  const uid = req.session.userId;
  const likes = queryOne("SELECT COUNT(*) as c FROM swipes WHERE swiper_id = ? AND action = 'like'", [uid]).c;
  const matchCount = queryOne('SELECT COUNT(*) as c FROM matches WHERE user1_id = ? OR user2_id = ?', [uid, uid]).c;
  const shared = queryOne("SELECT COUNT(*) as c FROM swipes WHERE swiper_id = ? AND action = 'share'", [uid]).c;
  res.json({ likes, matches: matchCount, shared });
});

app.get('/api/leaderboard', (req, res) => {
  const brands = queryAll('SELECT brand, COUNT(*) as count FROM users GROUP BY brand ORDER BY count DESC LIMIT 10');
  const totalUsers = queryOne('SELECT COUNT(*) as c FROM users').c;
  res.json({ brands, totalUsers });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start ──
async function start() {
  await initDB();
  app.listen(PORT, () => console.log(`🚬 Suttinder is live on http://localhost:${PORT}`));
}
start();
