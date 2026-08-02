const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'suttinder.db');

let db;

async function initDB() {
  const SQL = await initSqlJs();

  // Load existing DB or create new
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      age INTEGER DEFAULT 21,
      brand TEXT DEFAULT 'Gold Flake',
      bio TEXT DEFAULT '',
      photo_url TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // Migrations
  try {
    db.run(`ALTER TABLE users ADD COLUMN photo_url TEXT DEFAULT ''`);
  } catch (e) {}

  try {
    db.run(`ALTER TABLE users ADD COLUMN location TEXT DEFAULT 'Connaught Place, Delhi'`);
  } catch (e) {}

  try {
    db.run(`ALTER TABLE users ADD COLUMN hobbies TEXT DEFAULT 'Music 🎵, Coffee ☕, Travel ✈️'`);
  } catch (e) {}

  try {
    db.run(`ALTER TABLE users ADD COLUMN looking_for TEXT DEFAULT 'Smoke & Chai Buddy ☕🚬'`);
  } catch (e) {}

  db.run(`
    CREATE TABLE IF NOT EXISTS user_photos (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      photo_url TEXT NOT NULL,
      is_primary INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS swipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      swiper_id TEXT NOT NULL,
      swiped_id TEXT NOT NULL,
      action TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(swiper_id, swiped_id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user1_id TEXT NOT NULL,
      user2_id TEXT NOT NULL,
      brand TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL,
      sender_id TEXT NOT NULL,
      receiver_id TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // Seed sample users with photos & location if table is empty
  const userCount = db.exec("SELECT COUNT(*) as c FROM users")[0].values[0][0];
  if (userCount === 0) {
    const seedProfiles = [
      { id: 'user-demo-1', username: 'priya_vibe', email: 'priya@suttinder.com', name: 'Priya', age: 23, brand: 'Gold Flake', bio: 'Chai + Gold Flake in rainy weather ☕✨', photo: '/images/profile_f1.png', location: 'Connaught Place, Delhi' },
      { id: 'user-demo-2', username: 'rohan_classic', email: 'rohan@suttinder.com', name: 'Rohan', age: 25, brand: 'Classic', bio: 'Work hard, smoke Classic. 🏆', photo: '/images/profile_m1.png', location: 'HSR Layout, Bangalore' },
      { id: 'user-demo-3', username: 'ananya_marlboro', email: 'ananya@suttinder.com', name: 'Ananya', age: 22, brand: 'Marlboro', bio: 'Late night rooftop conversations 🌙🐎', photo: '/images/profile_f2.png', location: 'Bandra West, Mumbai' },
      { id: 'user-demo-4', username: 'kabir_kings', email: 'kabir@suttinder.com', name: 'Kabir', age: 26, brand: 'Kings', bio: 'Looking for a tapri buddy near office 👑', photo: '/images/profile_m2.png', location: 'Cyber City, Gurgaon' },
      { id: 'user-demo-5', username: 'simran_navy', email: 'simran@suttinder.com', name: 'Simran', age: 24, brand: 'Navy Cut', bio: 'Design, code, and smoke breaks 🎨⚓', photo: '/images/profile_f3.png', location: 'Koregaon Park, Pune' },
      { id: 'user-demo-6', username: 'arjun_gudang', email: 'arjun@suttinder.com', name: 'Arjun', age: 27, brand: 'Gudang Garam', bio: 'Clove & clove scent all day 🌿', photo: '/images/profile_m3.png', location: 'Jubilee Hills, Hyderabad' },
      { id: 'user-demo-7', username: 'vikram_dunhill', email: 'vikram@suttinder.com', name: 'Vikram', age: 28, brand: 'Dunhill', bio: 'Espresso & Dunhill fine cut 🎩☕', photo: '/images/profile_m4.png', location: 'Park Street, Kolkata' }
    ];

    seedProfiles.forEach(p => {
      // password is 'password123'
      const passHash = '$2a$10$w8T0M0lH6m3N2l0/wN9F1.o9mZ8E9S5e2bZ.tK.tK.tK.tK.tK.tK';
      db.run('INSERT INTO users (id, username, email, password, name, age, brand, bio, photo_url, location) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [p.id, p.username, p.email, passHash, p.name, p.age, p.brand, p.bio, p.photo, p.location]);
      db.run('INSERT INTO user_photos (id, user_id, photo_url, is_primary) VALUES (?, ?, ?, 1)',
        ['photo-' + p.id, p.id, p.photo]);
    });
  }

  save();
  return db;
}

function save() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

function getDB() {
  return db;
}

module.exports = { initDB, getDB, save };
