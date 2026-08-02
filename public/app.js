/* ══════════════════════════════════════════════════
   SUTTINDER — Match on your cigarette brand
   Full-stack version with auth + real API
   ══════════════════════════════════════════════════ */

const BRANDS = [
  { name:'Gold Flake', emoji:'✨' },
  { name:'Classic',    emoji:'🏆' },
  { name:'Marlboro',   emoji:'🐎' },
  { name:'Navy Cut',   emoji:'⚓' },
  { name:'Kings',      emoji:'👑' },
  { name:'Gudang Garam', emoji:'🌿' },
  { name:'Dunhill',    emoji:'🎩' },
  { name:'Lucky Strike', emoji:'🎯' },
  { name:'Benson',     emoji:'🌟' },
];

const AVATARS = ['🧑','👩','👨','🧔','👩‍🦰','👨‍🦱','👩‍🦳','🧑‍🦲','👲','🧕','👳','👷'];

// ── State ──
let currentUser = null;
let selectedBrand = 'Gold Flake';
let deck = [];
let currentCardIndex = 0;
let isDragging = false;
let startX = 0, startY = 0, currentX = 0, currentY = 0;
let dragCard = null;

const $ = id => document.getElementById(id);
const screens = document.querySelectorAll('.screen');

// ── API helper ──
async function api(url, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ── Init ──
document.addEventListener('DOMContentLoaded', async () => {
  createSmoke();
  renderBrandGrid();
  bindEvents();
  // Check if already logged in
  try {
    const data = await api('/api/me');
    currentUser = data.user;
    selectedBrand = currentUser.brand;
    enterApp();
  } catch {
    showScreen('splash');
  }
});

// ── Smoke ──
function createSmoke() {
  const c = $('smokeContainer');
  for (let i = 0; i < 20; i++) {
    const s = document.createElement('div');
    s.classList.add('smoke');
    s.style.left = Math.random() * 100 + '%';
    s.style.animationDuration = (8 + Math.random() * 12) + 's';
    s.style.animationDelay = Math.random() * 10 + 's';
    s.style.width = s.style.height = (2 + Math.random() * 4) + 'px';
    c.appendChild(s);
  }
}

// ── Brand Grid ──
function renderBrandGrid() {
  const grid = $('brandGrid');
  grid.innerHTML = '';
  BRANDS.forEach(b => {
    const chip = document.createElement('div');
    chip.className = 'brand-chip' + (b.name === selectedBrand ? ' selected' : '');
    chip.innerHTML = `<span class="brand-emoji">${b.emoji}</span>${b.name}`;
    chip.addEventListener('click', () => {
      grid.querySelectorAll('.brand-chip').forEach(c => c.classList.remove('selected'));
      chip.classList.add('selected');
      selectedBrand = b.name;
    });
    grid.appendChild(chip);
  });
}

// ── Navigation ──
function showScreen(id) {
  screens.forEach(s => s.classList.remove('active'));
  $(id).classList.add('active');
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
}

function getBrandEmoji(brand) {
  return (BRANDS.find(x => x.name === brand) || {}).emoji || '🚬';
}

function getAvatar(name) {
  const idx = name ? name.charCodeAt(0) % AVATARS.length : 0;
  return AVATARS[idx];
}

// ══════════════════════════════════
//  AUTH
// ══════════════════════════════════

function bindEvents() {
  // Splash
  $('btnGoLogin').addEventListener('click', () => showScreen('login'));
  $('btnGoSignup').addEventListener('click', () => showScreen('signup'));

  // Auth nav
  $('loginBack').addEventListener('click', () => showScreen('splash'));
  $('signupBack').addEventListener('click', () => showScreen('splash'));
  $('loginToSignup').addEventListener('click', e => { e.preventDefault(); showScreen('signup'); });
  $('signupToLogin').addEventListener('click', e => { e.preventDefault(); showScreen('login'); });

  // Password toggles
  document.querySelectorAll('.pass-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = $(btn.dataset.target);
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.textContent = input.type === 'password' ? '👁' : '🙈';
    });
  });

  // Login form
  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('loginError');
    const btn = $('loginBtn');
    err.textContent = '';
    btn.disabled = true;
    btn.querySelector('.btn-text').style.display = 'none';
    btn.querySelector('.btn-loader').style.display = 'inline-block';

    try {
      const data = await api('/api/login', 'POST', {
        username: $('loginUser').value.trim(),
        password: $('loginPass').value,
      });
      currentUser = data.user;
      selectedBrand = currentUser.brand;
      enterApp();
    } catch (e) {
      err.textContent = e.message;
      err.classList.add('show');
      setTimeout(() => err.classList.remove('show'), 500);
    } finally {
      btn.disabled = false;
      btn.querySelector('.btn-text').style.display = '';
      btn.querySelector('.btn-loader').style.display = 'none';
    }
  });

  // Signup form
  $('signupForm').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('signupError');
    const btn = $('signupBtn');
    err.textContent = '';
    btn.disabled = true;
    btn.querySelector('.btn-text').style.display = 'none';
    btn.querySelector('.btn-loader').style.display = 'inline-block';

    try {
      const data = await api('/api/signup', 'POST', {
        name: $('signupName').value.trim(),
        age: parseInt($('signupAge').value) || 21,
        username: $('signupUsername').value.trim(),
        email: $('signupEmail').value.trim(),
        password: $('signupPass').value,
        brand: selectedBrand,
        bio: $('signupBio').value.trim(),
      });
      currentUser = data.user;
      enterApp();
    } catch (e) {
      err.textContent = e.message;
      err.classList.add('show');
      setTimeout(() => err.classList.remove('show'), 500);
    } finally {
      btn.disabled = false;
      btn.querySelector('.btn-text').style.display = '';
      btn.querySelector('.btn-loader').style.display = 'none';
    }
  });

  // Swipe buttons
  $('btnNope').addEventListener('click', () => triggerSwipe('left'));
  $('btnLike').addEventListener('click', () => triggerSwipe('right'));
  $('btnShare').addEventListener('click', () => triggerSwipe('up'));

  // Nav tabs
  document.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => showScreen(btn.dataset.tab));
  });

  // Match modal
  $('btnKeepSwiping').addEventListener('click', () => $('matchOverlay').classList.remove('show'));
  $('btnSendSutti').addEventListener('click', () => {
    $('matchOverlay').classList.remove('show');
    $('shareOverlay').classList.add('show');
  });

  // Share modal
  $('btnCloseShare').addEventListener('click', () => $('shareOverlay').classList.remove('show'));
  document.querySelectorAll('.share-option').forEach(opt => {
    opt.addEventListener('click', () => {
      const type = opt.dataset.share;
      const msg = encodeURIComponent(`I matched with someone on Suttinder! We both love smoking 🚬🔥 Join the vibe!`);
      if (type === 'whatsapp') window.open(`https://wa.me/?text=${msg}`, '_blank');
      else if (type === 'instagram') alert('Screenshot this match and share on your Instagram story! 📸');
      else if (type === 'copy') {
        navigator.clipboard.writeText(decodeURIComponent(msg));
        opt.querySelector('span').textContent = 'Copied!';
        setTimeout(() => opt.querySelector('span').textContent = 'Copy Link', 2000);
      }
      setTimeout(() => $('shareOverlay').classList.remove('show'), 500);
    });
  });

  // Leaderboard
  $('btnFilter').addEventListener('click', showLeaderboard);
  $('btnCloseLeaderboard').addEventListener('click', () => $('leaderboardOverlay').classList.remove('show'));
  $('btnGoMatches').addEventListener('click', () => { loadMatches(); showScreen('matches'); });

  // Logout
  $('btnLogout').addEventListener('click', async () => {
    if (confirm('Logout?')) {
      await api('/api/logout', 'POST');
      currentUser = null;
      showScreen('splash');
    }
  });

  // Global mouse/touch for drag
  document.addEventListener('mousemove', onDragMove);
  document.addEventListener('mouseup', onDragEnd);
  document.addEventListener('touchmove', e => {
    if (isDragging) onDragMove(e.touches[0]);
  }, { passive: true });
  document.addEventListener('touchend', onDragEnd);
}

// ══════════════════════════════════
//  APP ENTRY
// ══════════════════════════════════

async function enterApp() {
  showScreen('swipe');
  updateProfile();
  loadStats();
  loadDeck();
}

// ══════════════════════════════════
//  DISCOVER / SWIPE
// ══════════════════════════════════

async function loadDeck() {
  try {
    const data = await api('/api/discover');
    deck = data.profiles;
    currentCardIndex = 0;
    renderCards();
  } catch {
    deck = [];
    renderCards();
  }
}

function renderCards() {
  const stack = $('cardStack');
  stack.innerHTML = '';
  if (currentCardIndex >= deck.length) {
    stack.innerHTML = `<div class="empty-state"><div class="empty-icon">💨</div><h3>No more profiles!</h3><p>Check back later for more smokers nearby.</p></div>`;
    return;
  }
  const count = Math.min(3, deck.length - currentCardIndex);
  for (let i = count - 1; i >= 0; i--) {
    const p = deck[currentCardIndex + i];
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.profileId = p.id;

    const matchPct = p.brand === currentUser.brand ? 90 + Math.floor(Math.random() * 10) : 25 + Math.floor(Math.random() * 45);
    const pctClass = matchPct >= 85 ? 'high' : matchPct >= 55 ? 'med' : 'low';
    const avatar = getAvatar(p.name);

    card.innerHTML = `
      <div class="match-pct ${pctClass}">${matchPct}% match</div>
      <div class="card-photo">${avatar}</div>
      <div class="card-info">
        <div class="card-name">${p.name} <span class="card-age">${p.age}</span></div>
        <div class="card-brand">${getBrandEmoji(p.brand)} ${p.brand}</div>
        <div class="card-bio">${p.bio || 'Just vibing 🚬'}</div>
      </div>
      <div class="stamp like-stamp">LIKE</div>
      <div class="stamp nope-stamp">NOPE</div>
      <div class="stamp share-stamp">SHARE 🚬</div>
    `;

    if (i > 0) {
      card.style.transform = `scale(${1 - i * 0.05}) translateY(${i * 10}px)`;
      card.style.zIndex = 3 - i;
    } else {
      card.style.zIndex = 3;
      addDragListeners(card);
    }
    stack.appendChild(card);
  }
}

function addDragListeners(card) {
  const start = (x, y) => { isDragging = true; dragCard = card; startX = x; startY = y; card.style.transition = 'none'; };
  card.addEventListener('mousedown', e => start(e.clientX, e.clientY));
  card.addEventListener('touchstart', e => start(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
}

function onDragMove(e) {
  if (!isDragging || !dragCard) return;
  currentX = (e.clientX || e.pageX) - startX;
  currentY = (e.clientY || e.pageY) - startY;
  dragCard.style.transform = `translate(${currentX}px, ${currentY}px) rotate(${currentX * 0.08}deg)`;
  dragCard.classList.toggle('swiping-right', currentX > 60);
  dragCard.classList.toggle('swiping-left', currentX < -60);
  dragCard.classList.toggle('swiping-up', currentY < -80 && Math.abs(currentX) < 60);
}

function onDragEnd() {
  if (!isDragging || !dragCard) return;
  isDragging = false;
  dragCard.style.transition = '';
  if (currentX > 100) doSwipe('right');
  else if (currentX < -100) doSwipe('left');
  else if (currentY < -120 && Math.abs(currentX) < 80) doSwipe('up');
  else {
    dragCard.style.transform = '';
    dragCard.classList.remove('swiping-right', 'swiping-left', 'swiping-up');
  }
  currentX = 0; currentY = 0; dragCard = null;
}

function triggerSwipe(dir) {
  const card = document.querySelector('.card[style*="z-index: 3"]');
  if (!card) return;
  dragCard = card;
  doSwipe(dir);
}

async function doSwipe(dir) {
  if (!dragCard || currentCardIndex >= deck.length) return;
  const card = dragCard;
  const profile = deck[currentCardIndex];
  const flyClass = dir === 'right' ? 'fly-right' : dir === 'left' ? 'fly-left' : 'fly-up';
  const action = dir === 'right' ? 'like' : dir === 'left' ? 'nope' : 'share';

  card.classList.add(flyClass);
  currentCardIndex++;
  setTimeout(renderCards, 400);

  // Call API
  try {
    const data = await api('/api/swipe', 'POST', { targetId: profile.id, action });
    if (data.matched) {
      setTimeout(() => showMatchModal(profile, data.matchData), 450);
    }
  } catch { /* ignore */ }

  loadStats();
}

// ══════════════════════════════════
//  MATCH MODAL
// ══════════════════════════════════

function showMatchModal(profile, matchData) {
  $('matchYouAvatar').textContent = getAvatar(currentUser.name);
  $('matchThemAvatar').textContent = getAvatar(profile.name);
  const same = matchData && matchData.sameBrand;
  $('matchMsg').textContent = same
    ? `You both smoke ${profile.brand}! 🔥`
    : `${profile.name} wants to share a smoke with you!`;
  $('matchBrandBadge').textContent = same
    ? `🚬 ${profile.brand}`
    : `🚬 ${profile.brand} × ${currentUser.brand}`;
  $('matchOverlay').classList.add('show');
}

// ══════════════════════════════════
//  MATCHES LIST
// ══════════════════════════════════

async function loadMatches() {
  try {
    const data = await api('/api/matches');
    renderMatchesList(data.matches);
  } catch { /* ignore */ }
}

function renderMatchesList(matches) {
  const list = $('matchesList');
  if (!matches || matches.length === 0) {
    list.innerHTML = `<div class="no-matches"><div class="no-icon">💨</div><p>No matches yet. Keep swiping!</p></div>`;
    return;
  }
  list.innerHTML = '';
  matches.forEach(m => {
    const item = document.createElement('div');
    item.className = 'match-item';
    item.innerHTML = `
      <div class="match-item-avatar">${getAvatar(m.match_name)}</div>
      <div class="match-detail">
        <h4>${m.match_name}, ${m.match_age}</h4>
        <p>${m.match_bio || 'Just vibing 🚬'}</p>
      </div>
      <span class="match-badge">🚬 ${m.match_brand}</span>
    `;
    item.addEventListener('click', () => $('shareOverlay').classList.add('show'));
    list.appendChild(item);
  });
}

// ══════════════════════════════════
//  PROFILE & STATS
// ══════════════════════════════════

function updateProfile() {
  if (!currentUser) return;
  $('profileName').textContent = `${currentUser.name}, ${currentUser.age}`;
  $('profileBrand').textContent = `🚬 ${currentUser.brand} smoker`;
  $('profileBio').textContent = currentUser.bio || 'No bio yet';
  $('profileFavBrand').textContent = `${getBrandEmoji(currentUser.brand)} ${currentUser.brand}`;
  $('profileAvatar').textContent = getAvatar(currentUser.name);
}

async function loadStats() {
  try {
    const data = await api('/api/stats');
    $('statLikes').textContent = data.likes;
    $('statMatches').textContent = data.matches;
    $('statShared').textContent = data.shared;
  } catch { /* ignore */ }
}

// ══════════════════════════════════
//  LEADERBOARD
// ══════════════════════════════════

async function showLeaderboard() {
  try {
    const data = await api('/api/leaderboard');
    const container = $('leaderboardCards');
    container.innerHTML = '';
    if (data.brands.length === 0) {
      container.innerHTML = '<p style="color:var(--text-muted)">No data yet. Be the first!</p>';
    } else {
      data.brands.forEach((b, i) => {
        const div = document.createElement('div');
        div.className = 'lb-item';
        div.innerHTML = `
          <span class="lb-rank">#${i + 1}</span>
          <span class="lb-name">${getBrandEmoji(b.brand)} ${b.brand}</span>
          <span class="lb-count">${b.count} smoker${b.count > 1 ? 's' : ''}</span>
        `;
        container.appendChild(div);
      });
    }
    $('leaderboardTotal').textContent = `${data.totalUsers} total smokers on Suttinder`;
    $('leaderboardOverlay').classList.add('show');
  } catch { /* ignore */ }
}
