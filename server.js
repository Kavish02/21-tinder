const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const { initDB, getDB, save } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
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

// ══════════════════════════════════
//  AUTH
// ══════════════════════════════════

app.post('/api/signup', async (req, res) => {
  try {
    const { username, email, password, name, age, brand, bio } = req.body;
    if (!username || !email || !password || !name) return res.status(400).json({ error: 'All fields are required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const existing = queryOne('SELECT id FROM users WHERE username = ? OR email = ?', [username.toLowerCase(), email.toLowerCase()]);
    if (existing) return res.status(409).json({ error: 'Username or email already taken' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const id = uuidv4();
    run('INSERT INTO users (id, username, email, password, name, age, brand, bio) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, username.toLowerCase(), email.toLowerCase(), hashedPassword, name, age || 21, brand || 'Gold Flake', bio || '']);

    req.session.userId = id;
    const user = queryOne('SELECT id, username, email, name, age, brand, bio FROM users WHERE id = ?', [id]);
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
    const { password: _, ...safeUser } = user;
    res.json({ success: true, user: safeUser });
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
  const user = queryOne('SELECT id, username, email, name, age, brand, bio FROM users WHERE id = ?', [req.session.userId]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

app.put('/api/profile', requireAuth, (req, res) => {
  const { name, age, brand, bio } = req.body;
  run('UPDATE users SET name = ?, age = ?, brand = ?, bio = ? WHERE id = ?', [name, age, brand, bio, req.session.userId]);
  const user = queryOne('SELECT id, username, email, name, age, brand, bio FROM users WHERE id = ?', [req.session.userId]);
  res.json({ success: true, user });
});

// ══════════════════════════════════
//  DISCOVER / SWIPE
// ══════════════════════════════════

app.get('/api/discover', requireAuth, (req, res) => {
  const profiles = queryAll(
    `SELECT id, name, age, brand, bio, username FROM users
     WHERE id != ? AND id NOT IN (SELECT swiped_id FROM swipes WHERE swiper_id = ?)
     ORDER BY RANDOM() LIMIT 20`,
    [req.session.userId, req.session.userId]
  );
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
        const them = queryOne('SELECT id, name, age, brand, bio, username FROM users WHERE id = ?', [targetId]);
        run('INSERT INTO matches (user1_id, user2_id, brand) VALUES (?, ?, ?)',
          [req.session.userId, targetId, me.brand === them.brand ? me.brand : me.brand + ' × ' + them.brand]);
        matched = true;
        matchData = { profile: them, sameBrand: me.brand === them.brand, brand: me.brand };
      }
    }
  }
  res.json({ success: true, matched, matchData });
});

app.get('/api/matches', requireAuth, (req, res) => {
  const uid = req.session.userId;
  const matches = queryAll(
    `SELECT m.*,
      CASE WHEN m.user1_id = ? THEN u2.id ELSE u1.id END as match_user_id,
      CASE WHEN m.user1_id = ? THEN u2.name ELSE u1.name END as match_name,
      CASE WHEN m.user1_id = ? THEN u2.age ELSE u1.age END as match_age,
      CASE WHEN m.user1_id = ? THEN u2.brand ELSE u1.brand END as match_brand,
      CASE WHEN m.user1_id = ? THEN u2.bio ELSE u1.bio END as match_bio
     FROM matches m
     JOIN users u1 ON m.user1_id = u1.id
     JOIN users u2 ON m.user2_id = u2.id
     WHERE m.user1_id = ? OR m.user2_id = ?
     ORDER BY m.created_at DESC`,
    [uid, uid, uid, uid, uid, uid, uid]
  );
  res.json({ matches });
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
