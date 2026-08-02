/* ══════════════════════════════════════════════════
   SUTTINDER — Match on your cigarette brand
   Full-stack version with auth, photo storage & photo matching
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
let latestMatchContext = null;
let shouldOpenProfileEditor = false;
let isDragging = false;
let startX = 0, startY = 0, currentX = 0, currentY = 0;
let dragCard = null;



// Photo state
let signupPhotos = [null, null, null, null, null];
let viewerProfile = null;
let viewerPhotoIndex = 0;

// Chat state
let activeChatMatch = null;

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
  bindPhotoEvents();
  bindChatEvents();
  bindEditProfileEvents();
  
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

function getAvatarHtml(name, photoUrl, extraClass = '') {
  if (photoUrl) {
    return `<img src="${photoUrl}" alt="${name}" class="${extraClass}">`;
  }
  const idx = name ? name.charCodeAt(0) % AVATARS.length : 0;
  return AVATARS[idx];
}

// ══════════════════════════════════
//  AUTH & EVENTS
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

  // Terms & Conditions modal handlers
  const openTermsModal = e => { e.preventDefault(); $('termsOverlay').classList.add('show'); };
  $('linkTermsSignup')?.addEventListener('click', openTermsModal);
  $('linkTermsSplash')?.addEventListener('click', openTermsModal);
  $('btnCloseTerms')?.addEventListener('click', () => $('termsOverlay').classList.remove('show'));
  $('btnAcceptTerms')?.addEventListener('click', () => {
    const chk = $('signupTerms');
    if (chk) chk.checked = true;
    $('termsOverlay').classList.remove('show');
  });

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

    // Validate mandatory age 21+
    const ageVal = parseInt($('signupAge').value);
    if (isNaN(ageVal) || ageVal < 21) {
      err.textContent = '⚠️ You must be at least 21 years old to register!';
      err.classList.add('show');
      setTimeout(() => err.classList.remove('show'), 2000);
      return;
    }

    // Validate Terms & Conditions agreement
    const termsChecked = $('signupTerms')?.checked;
    if (!termsChecked) {
      err.textContent = '⚠️ You must agree to the Terms & Conditions!';
      err.classList.add('show');
      setTimeout(() => err.classList.remove('show'), 2000);
      return;
    }

    // Validate minimum 2 photos uploaded
    const validPhotos = signupPhotos.filter(p => !!p);
    if (validPhotos.length < 2) {
      err.textContent = '⚠️ Minimum 2 profile photos are required!';
      err.classList.add('show');
      setTimeout(() => err.classList.remove('show'), 2000);
      return;
    }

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
        location: $('signupLocation')?.value.trim() || 'Connaught Place, Delhi',
        hobbies: $('signupHobbies')?.value.trim() || 'Music 🎵, Coffee ☕, Travel ✈️',
        looking_for: $('signupLookingFor')?.value || 'Smoke & Chai Buddy ☕🚬',
        photos: validPhotos
      });
      currentUser = data.user;
      shouldOpenProfileEditor = true;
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
  $('btnKeepSwiping')?.addEventListener('click', () => $('matchOverlay').classList.remove('show'));
  $('btnStartChat')?.addEventListener('click', async () => {
    $('matchOverlay').classList.remove('show');
    if (!latestMatchContext) return;

    const matchData = latestMatchContext.matchData || {};
    const chatMatch = {
      match_id: matchData.matchId || matchData.match_id,
      match_name: latestMatchContext.profile.name,
      match_age: latestMatchContext.profile.age,
      match_brand: latestMatchContext.profile.brand,
      match_location: latestMatchContext.profile.location,
      match_photo_url: (latestMatchContext.profile.photos || []).find(p => p.is_primary)?.photo_url || latestMatchContext.profile.photo_url
    };

    if (!chatMatch.match_id) {
      try {
        const data = await api('/api/matches');
        const latest = (data.matches || []).sort((a, b) => new Date(b.matched_at || 0) - new Date(a.matched_at || 0))[0];
        if (latest) {
          openChatModal(latest);
          return;
        }
      } catch {}
    }

    if (chatMatch.match_id) {
      openChatModal(chatMatch);
    }
  });
  $('btnSendSutti')?.addEventListener('click', () => {
    $('matchOverlay').classList.remove('show');
    $('shareOverlay').classList.add('show');
  });

  // Share modal
  $('btnCloseShare')?.addEventListener('click', () => $('shareOverlay').classList.remove('show'));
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
  $('btnFilter')?.addEventListener('click', showLeaderboard);
  $('btnCloseLeaderboard')?.addEventListener('click', () => $('leaderboardOverlay').classList.remove('show'));
  $('btnGoMatches')?.addEventListener('click', () => { loadMatches(); showScreen('matches'); });

  // Logout
  $('btnLogout')?.addEventListener('click', async () => {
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

  // Bind photo events
  bindPhotoEvents();
}

function compressAndResizeImage(file, maxWidth = 1080, quality = 0.85) {
  return new Promise((resolve) => {
    if (!file || !file.type.startsWith('image/')) {
      resolve(null);
      return;
    }

    const fallback = () => {
      const reader = new FileReader();
      reader.onerror = () => resolve(null);
      reader.onload = function(e) {
        resolve(e.target.result);
      };
      reader.readAsDataURL(file);
    };

    const reader = new FileReader();
    reader.onerror = fallback;
    reader.onload = function(e) {
      const img = new Image();
      img.onerror = fallback;
      img.onload = function() {
        try {
          let width = img.width;
          let height = img.height;

          if (width > maxWidth || height > maxWidth) {
            if (width > height) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxWidth) / height);
              height = maxWidth;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(e.target.result);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedBase64);
        } catch (err) {
          resolve(e.target.result);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function bindPhotoEvents() {
  // Signup photo slots handling
  document.querySelectorAll('.signup-slot').forEach(slot => {
    const slotIdx = parseInt(slot.dataset.slot);
    const fileInput = slot.querySelector('.signup-file-input');
    const placeholder = slot.querySelector('.slot-placeholder');
    const img = slot.querySelector('.slot-img');
    const removeBtn = slot.querySelector('.slot-remove-btn');

    // Click slot to trigger hidden file input
    slot.addEventListener('click', e => {
      if (e.target.classList.contains('slot-remove-btn') || e.target.closest('.slot-remove-btn')) {
        return;
      }
      fileInput.click();
    });

    fileInput.addEventListener('change', async e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      placeholder.textContent = '⏳ Loading...';
      try {
        const compressedData = await compressAndResizeImage(file);
        const finalDataUrl = compressedData || await new Promise((res, rej) => {
          const r = new FileReader();
          r.onload = ev => res(ev.target.result);
          r.onerror = err => rej(err);
          r.readAsDataURL(file);
        });
        if (!finalDataUrl) throw new Error('No image data received');
        signupPhotos[slotIdx] = finalDataUrl;
        img.src = finalDataUrl;
        img.style.display = 'block';
        removeBtn.style.display = 'grid';
        placeholder.style.display = 'none';
      } catch (err) {
        alert('⚠️ Failed to load image on this device. Please try again or use a smaller image.');
      } finally {
        placeholder.textContent = '+ Upload';
      }
    });

    removeBtn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      signupPhotos[slotIdx] = null;
      fileInput.value = '';
      img.src = '';
      img.style.display = 'none';
      removeBtn.style.display = 'none';
      placeholder.style.display = 'block';
    });
  });

  // Profile photo upload
  const profilePhotoInput = $('profilePhotoInput');
  if (profilePhotoInput) {
    profilePhotoInput.addEventListener('change', async e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const compressedData = await compressAndResizeImage(file);
        await uploadUserPhoto(file, compressedData);
      } catch (err) {
        alert('⚠️ Photo upload failed on this device. Please try again.');
      } finally {
        profilePhotoInput.value = '';
      }
    });
  }

  // Photo viewer controls
  $('btnClosePhotoViewer')?.addEventListener('click', closePhotoViewer);
  $('btnPrevPhoto')?.addEventListener('click', () => navigatePhoto(-1));
  $('btnNextPhoto')?.addEventListener('click', () => navigatePhoto(1));

  // Photo viewer action buttons (swipe right on like, swipe left on pass)
  $('btnViewerNope')?.addEventListener('click', () => {
    closePhotoViewer();
    triggerSwipe('left');
  });
  $('btnViewerLike')?.addEventListener('click', () => {
    closePhotoViewer();
    triggerSwipe('right');
  });
  $('btnViewerShare')?.addEventListener('click', () => {
    closePhotoViewer();
    triggerSwipe('up');
  });
}

async function uploadUserPhoto(file, compressedData = null) {
  if (currentUser && currentUser.photos && currentUser.photos.length >= 5) {
    alert('⚠️ Maximum 5 photos allowed on your profile!');
    return;
  }

  try {
    let data;
    if (compressedData) {
      data = await api('/api/upload-photo', 'POST', { photoData: compressedData });
    } else {
      const formData = new FormData();
      formData.append('photo', file);
      const res = await fetch('/api/upload-photo', {
        method: 'POST',
        body: formData
      });
      data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
    }
    if (data.user) {
      currentUser = data.user;
      updateProfile();
    }
  } catch (err) {
    alert(err.message || 'Error uploading photo');
  }
}

function renderProfilePhotos() {
  const gallery = $('profilePhotoGallery');
  if (!gallery) return;
  gallery.innerHTML = '';

  const photos = (currentUser && currentUser.photos) || [];

  photos.forEach(photo => {
    const card = document.createElement('div');
    card.className = 'photo-card';

    card.innerHTML = `
      <img src="${photo.photo_url}" alt="User Photo">
      ${photo.is_primary ? '<span class="primary-badge">Primary</span>' : ''}
      <button class="btn-delete-photo" title="Delete photo">✕</button>
    `;

    // Click image to set primary photo
    card.querySelector('img').addEventListener('click', async () => {
      if (photo.is_primary) return;
      try {
        const data = await api(`/api/photos/${photo.id}/set-primary`, 'POST');
        currentUser = data.user;
        updateProfile();
      } catch (err) {
        alert(err.message);
      }
    });

    // Click delete photo button
    card.querySelector('.btn-delete-photo').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (photos.length <= 2) {
        alert('⚠️ Minimum 2 photos are required on your profile!');
        return;
      }
      if (!confirm('Delete this photo?')) return;
      try {
        const data = await api(`/api/photos/${photo.id}`, 'DELETE');
        currentUser = data.user;
        updateProfile();
      } catch (err) {
        alert(err.message);
      }
    });

    gallery.appendChild(card);
  });

  // Show "Add Photo" label card if fewer than 5 photos
  if (photos.length < 5) {
    const addCard = document.createElement('label');
    addCard.htmlFor = 'profilePhotoInput';
    addCard.className = 'photo-card add-photo-card';
    addCard.innerHTML = `<span class="plus-icon">+</span><span>Add Photo (${photos.length}/5)</span>`;
    gallery.appendChild(addCard);
  }
}

// ══════════════════════════════════
//  PHOTO VIEWER MODAL
// ══════════════════════════════════

function openPhotoViewer(profile, index = 0) {
  if (!profile) return;
  viewerProfile = profile;
  
  // Combine photo_url and photos array
  let photoList = profile.photos || [];
  if (photoList.length === 0 && profile.photo_url) {
    photoList = [{ photo_url: profile.photo_url }];
  }
  if (photoList.length === 0) return;

  viewerPhotoIndex = Math.max(0, Math.min(index, photoList.length - 1));
  updatePhotoViewerUI();
  $('photoViewerOverlay').classList.add('show');
}

function updatePhotoViewerUI() {
  if (!viewerProfile) return;
  let photoList = viewerProfile.photos || [];
  if (photoList.length === 0 && viewerProfile.photo_url) {
    photoList = [{ photo_url: viewerProfile.photo_url }];
  }

  const currentPhoto = photoList[viewerPhotoIndex];
  $('photoViewerName').textContent = `${viewerProfile.name}, ${viewerProfile.age}`;
  $('photoViewerCounter').textContent = `${viewerPhotoIndex + 1} / ${photoList.length}`;
  $('photoViewerImg').src = currentPhoto.photo_url;
  $('photoViewerBrand').textContent = `${getBrandEmoji(viewerProfile.brand)} ${viewerProfile.brand}`;
  $('photoViewerBio').textContent = viewerProfile.bio || 'Just vibing 🚬';

  // Toggle prev/next nav buttons
  $('btnPrevPhoto').style.display = photoList.length > 1 ? 'grid' : 'none';
  $('btnNextPhoto').style.display = photoList.length > 1 ? 'grid' : 'none';
}

function navigatePhoto(direction) {
  if (!viewerProfile) return;
  let photoList = viewerProfile.photos || [];
  if (photoList.length === 0 && viewerProfile.photo_url) {
    photoList = [{ photo_url: viewerProfile.photo_url }];
  }
  if (photoList.length <= 1) return;

  viewerPhotoIndex = (viewerPhotoIndex + direction + photoList.length) % photoList.length;
  updatePhotoViewerUI();
}

function closePhotoViewer() {
  $('photoViewerOverlay').classList.remove('show');
  viewerProfile = null;
}

// ══════════════════════════════════
//  APP ENTRY
// ══════════════════════════════════

async function enterApp() {
  showScreen('swipe');
  updateProfile();
  loadStats();
  loadDeck();

  if (shouldOpenProfileEditor) {
    shouldOpenProfileEditor = false;
    setTimeout(() => {
      showScreen('profile');
      openEditProfileModal();
    }, 250);
  }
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
    
    // Photo or Emoji fallback
    let photoHtml = '';
    const photos = p.photos || [];
    const primaryPhoto = photos.find(ph => ph.is_primary);
    const displayUrl = (primaryPhoto && primaryPhoto.photo_url) || p.photo_url || (photos[0] && photos[0].photo_url);
    const hasPhoto = !!displayUrl;

    if (hasPhoto) {
      const photoCount = photos.length || 1;
      photoHtml = `
        <div class="card-photo-wrap" style="cursor: pointer;">
          <img src="${displayUrl}" alt="${p.name}">
          <div class="view-photos-badge">📸 ${photoCount} photo${photoCount > 1 ? 's' : ''}</div>
        </div>
      `;
    } else {
      const avatar = getAvatarHtml(p.name);
      photoHtml = `<div class="card-photo">${avatar}</div>`;
    }

    card.innerHTML = `
      <div class="match-pct ${pctClass}">${matchPct}% match</div>
      ${photoHtml}
      <div class="card-info">
        <div class="card-name">${p.name} <span class="card-age">${p.age}</span></div>
        <div class="card-brand">${getBrandEmoji(p.brand)} ${p.brand}</div>
        <div class="card-location-badge">📍 ${p.location || 'Connaught Place, Delhi'}</div>
        <div class="card-bio" style="margin-top:4px;">${p.bio || 'Just vibing 🚬'}</div>
        <div class="card-tags-row" style="display:flex; flex-wrap:wrap; gap:4px; margin-top:6px;">
          <span style="font-size:0.72rem; background:rgba(255,255,255,0.18); backdrop-filter:blur(4px); padding:2px 7px; border-radius:10px;">🎨 ${p.hobbies || 'Music 🎵, Coffee ☕'}</span>
          <span style="font-size:0.72rem; background:rgba(255,107,0,0.3); backdrop-filter:blur(4px); padding:2px 7px; border-radius:10px; border:1px solid rgba(255,107,0,0.4);">🎯 ${p.looking_for || 'Smoke & Chai Buddy ☕🚬'}</span>
        </div>
      </div>
      <div class="stamp like-stamp">LIKE</div>
      <div class="stamp nope-stamp">NOPE</div>
      <div class="stamp share-stamp">SHARE 🚬</div>
    `;

    // Click card photo wrapper to view full resolution photos in modal
    if (hasPhoto) {
      const photoWrap = card.querySelector('.card-photo-wrap');
      if (photoWrap) {
        photoWrap.addEventListener('click', (evt) => {
          evt.stopPropagation();
          openPhotoViewer(p, 0);
        });
      }
    }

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
      latestMatchContext = { profile, matchData: data.matchData };
      setTimeout(() => showMatchModal(profile, data.matchData), 450);
    }
  } catch { /* ignore */ }

  loadStats();
}

// ══════════════════════════════════
//  MATCH MODAL
// ══════════════════════════════════

function showMatchModal(profile, matchData) {
  latestMatchContext = { profile, matchData };
  const youAvatarContainer = $('matchYouAvatar');
  const themAvatarContainer = $('matchThemAvatar');

  const mePhoto = (currentUser && currentUser.photos && currentUser.photos.find(p => p.is_primary)?.photo_url) || (currentUser && currentUser.photo_url);
  const themPhoto = (profile && profile.photos && profile.photos.find(p => p.is_primary)?.photo_url) || (profile && profile.photo_url);

  youAvatarContainer.innerHTML = getAvatarHtml(currentUser.name, mePhoto);
  themAvatarContainer.innerHTML = getAvatarHtml(profile.name, themPhoto);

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
    const avatarHtml = getAvatarHtml(m.match_name, m.match_photo_url);
    item.innerHTML = `
      <div class="match-item-avatar">${avatarHtml}</div>
      <div class="match-detail">
        <h4>${m.match_name}, ${m.match_age} <span class="match-loc">📍 ${m.match_location || 'Delhi'}</span></h4>
        <div class="match-last-msg">${m.last_message || 'Click to chat 💬'}</div>
      </div>
      <span class="match-badge">🚬 ${m.match_brand}</span>
    `;
    item.addEventListener('click', () => {
      openChatModal(m);
    });
    list.appendChild(item);
  });
}

// ══════════════════════════════════
//  CHAT & MESSAGING MODAL
// ══════════════════════════════════

function bindChatEvents() {
  $('btnCloseChat')?.addEventListener('click', closeChatModal);
  $('chatForm')?.addEventListener('submit', sendChatMessage);
}

function openChatModal(match) {
  activeChatMatch = match;
  $('chatName').textContent = `${match.match_name}, ${match.match_age}`;
  $('chatSub').textContent = `🚬 ${match.match_brand} • 📍 ${match.match_location || 'Delhi'}`;
  $('chatAvatar').innerHTML = getAvatarHtml(match.match_name, match.match_photo_url);
  $('chatOverlay').classList.add('show');
  loadChatMessages(match.match_id);
}

function closeChatModal() {
  activeChatMatch = null;
  $('chatOverlay').classList.remove('show');
  loadMatches();
}

async function loadChatMessages(matchId) {
  const container = $('chatMessages');
  container.innerHTML = `
    <div class="chat-welcome">
      <span class="chat-welcome-icon">💬</span>
      <p>Say hi or invite them for a smoke break! ☕🚬</p>
    </div>
  `;

  try {
    const data = await api(`/api/matches/${matchId}/messages`);
    if (data.messages && data.messages.length > 0) {
      container.innerHTML = '';
      data.messages.forEach(msg => {
        const isMe = msg.sender_id === currentUser.id;
        const bubble = document.createElement('div');
        bubble.className = `chat-bubble ${isMe ? 'sent' : 'received'}`;
        const timeStr = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        bubble.innerHTML = `${msg.text}<span class="chat-time">${timeStr}</span>`;
        container.appendChild(bubble);
      });
      container.scrollTop = container.scrollHeight;
    }
  } catch (err) {
    console.error('Error loading chat messages:', err);
  }
}

async function sendChatMessage(e) {
  e.preventDefault();
  if (!activeChatMatch) return;
  const input = $('chatInput');
  const text = input.value.trim();
  if (!text) return;

  input.value = '';

  try {
    const data = await api(`/api/matches/${activeChatMatch.match_id}/messages`, 'POST', { text });
    if (data.success) {
      loadChatMessages(activeChatMatch.match_id);
    }
  } catch (err) {
    alert(err.message || 'Failed to send message');
  }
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
  if ($('profileLocation')) {
    $('profileLocation').textContent = `📍 ${currentUser.location || 'Connaught Place, Delhi'}`;
  }
  if ($('profileHobbies')) {
    $('profileHobbies').textContent = `🎨 ${currentUser.hobbies || 'Music 🎵, Coffee ☕, Travel ✈️'}`;
  }
  if ($('profileLookingFor')) {
    $('profileLookingFor').textContent = `🎯 ${currentUser.looking_for || 'Smoke & Chai Buddy ☕🚬'}`;
  }
  
  // Set profile avatar (uploaded photo or avatar emoji)
  const primaryPhoto = (currentUser.photos && currentUser.photos.find(p => p.is_primary)) || (currentUser.photos && currentUser.photos[0]);
  const displayUrl = (primaryPhoto && primaryPhoto.photo_url) || currentUser.photo_url;
  const avatarElem = $('profileAvatar');
  avatarElem.innerHTML = getAvatarHtml(currentUser.name, displayUrl);

  renderProfilePhotos();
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

// ══════════════════════════════════
//  EDIT PROFILE MODAL
// ══════════════════════════════════

function bindEditProfileEvents() {
  $('btnOpenEditProfile')?.addEventListener('click', openEditProfileModal);
  $('btnCloseEditProfile')?.addEventListener('click', closeEditProfileModal);
  $('editProfileForm')?.addEventListener('submit', saveProfileChanges);
}

function openEditProfileModal() {
  if (!currentUser) return;
  $('editName').value = currentUser.name || '';
  $('editAge').value = currentUser.age || 21;
  $('editBrand').value = currentUser.brand || 'Gold Flake';
  $('editBio').value = currentUser.bio || '';
  $('editLocation').value = currentUser.location || 'Connaught Place, Delhi';
  if ($('editHobbies')) $('editHobbies').value = currentUser.hobbies || 'Music 🎵, Coffee ☕, Travel ✈️';
  if ($('editLookingFor')) $('editLookingFor').value = currentUser.looking_for || 'Smoke & Chai Buddy ☕🚬';
  $('editProfileError').textContent = '';
  $('editProfileError').classList.remove('show');
  $('editProfileOverlay').classList.add('show');
}

function closeEditProfileModal() {
  $('editProfileOverlay').classList.remove('show');
}

async function saveProfileChanges(e) {
  e.preventDefault();
  const err = $('editProfileError');
  err.textContent = '';

  const name = $('editName').value.trim();
  const age = parseInt($('editAge').value);
  const brand = $('editBrand').value;
  const bio = $('editBio').value.trim();
  const location = $('editLocation').value.trim();
  const hobbies = $('editHobbies') ? $('editHobbies').value.trim() : 'Music 🎵, Coffee ☕, Travel ✈️';
  const looking_for = $('editLookingFor') ? $('editLookingFor').value : 'Smoke & Chai Buddy ☕🚬';

  if (!name) {
    err.textContent = '⚠️ Display Name is required!';
    err.classList.add('show');
    return;
  }

  if (isNaN(age) || age < 21) {
    err.textContent = '⚠️ Minimum age requirement is 21!';
    err.classList.add('show');
    return;
  }

  const btn = $('btnSaveProfile');
  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    const data = await api('/api/profile', 'PUT', { name, age, brand, bio, location, hobbies, looking_for });
    currentUser = data.user;
    selectedBrand = currentUser.brand;
    updateProfile();
    closeEditProfileModal();
  } catch (ex) {
    err.textContent = ex.message || 'Failed to update profile';
    err.classList.add('show');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Changes';
  }
}
