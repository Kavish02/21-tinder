# 🔥 Suttinder — Match on Your Brand 🚬

**Suttinder** is a modern adult social matchmaking web application designed to connect consenting individuals (21+) based on cigarette brand preferences, local tapri spots, hobbies, and social intents. Featuring Tinder-style swipe cards, multi-photo uploads, 1-on-1 chat with matches, and real-time brand leaderboards.

---

## 🌟 Key Features

### 1. 🔞 Mandatory 21+ Age Guard & Compliance
- **Strict Verification:** Enforces a mandatory minimum age requirement of **21 years** on both client-side forms and server-side API endpoints.
- **Health Advisories & Terms:** Built-in Terms & Conditions modal (`#termsOverlay`) containing explicit health warnings, community safety rules, and mandatory checkbox agreements upon registration.

### 2. 📸 Multi-Photo Profile Upload System
- **Mandatory 2 Photos Requirement:** Requires users to upload **at least 2 photos** (up to a maximum of 5) during account creation and profile management.
- **Photo Management:** Real-time canvas compression, primary photo selection, boundary-checked deletion (enforcing minimum 2 photos remaining), and high-res modal viewer galleries.

### 3. 🎯 Rich Profile Personalization & Questionnaire
- **Personal Details:** Edit Display Name, Age (21+), Favourite Brand, Bio, and Tapri Spot / Location.
- **Hobbies & Passions 🎨:** Express personal interests (e.g. *Music 🎵, Coffee ☕, Photography 📷*).
- **Social Purpose / Intent 🎯:** Choose what brings you to Suttinder (*Smoke & Chai Buddy ☕🚬*, *Casual Hangouts 💬*, *Late Night Rooftops 🌙*, *Match & Dating 💘*, or *Work Networking 💼*).
- **Edit Profile Modal:** Dynamic in-app modal (`#editProfileOverlay`) for updating profile info with backend database synchronization.

### 4. 🔥 Interactive Swipe & Match Engine
- **Card Stack Interface:** Smooth drag-and-drop swipe cards with visual stamps (**LIKE**, **NOPE**, **SHARE 🚬**).
- **Brand Alignment Algorithm:** Dynamic match score calculation based on cigarette brand compatibility.
- **Instant Match Popups:** Interactive match modal triggering upon mutual right swipes or "Share a Sutti" super likes.

### 5. 💬 1-on-1 Chat System
- **Match Conversation Hub:** Dedicated chat section in the Matches tab allowing users to message their matches directly.
- **Real-Time Polling:** Automated message syncing, avatar badges, location indicators, and instant scroll-to-bottom UI.

### 6. 🏆 Brand Leaderboard & Stats
- **Smoker Analytics:** Live leaderboard ranking popular cigarette brands (*Gold Flake*, *Classic*, *Marlboro Red*, *Advance*, *Ice Burst*, etc.) across the community.

---

## 🛠️ Technology Stack

- **Backend:** Node.js, Express.js
- **Database:** SQLite via `sql.js` (with automatic schema migration scripts)
- **File Uploads:** `multer` for multipart form handling & image storage
- **Authentication:** Password hashing with `bcrypt`, token management with `uuid`
- **Frontend:** HTML5, Modern CSS3 (Glassmorphism design, CSS Variables, Dark Mode, Animations), Vanilla JavaScript (ES6 Async/Await API integration)

---

## 📁 Project Structure

```
suttinder/
├── server.js               # Express API server & routes handler
├── database.js             # SQLite database initialization & migrations
├── package.json            # Project dependencies & scripts
├── public/
│   ├── index.html          # Main HTML structure & app screens
│   ├── index.css           # Custom CSS design system & responsive styling
│   ├── app.js              # Client-side SPA logic, swipe engine & chat
│   ├── images/             # Static logos & fallback avatars
│   └── uploads/            # User profile photos directory
└── README.md               # Project documentation
```

---

## 🚀 API Endpoints Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/signup` | Register new user (Enforces 21+ age & 2+ photos) |
| `POST` | `/api/login` | Authenticate user & start session |
| `GET` | `/api/me` | Fetch authenticated user profile & photos |
| `PUT` | `/api/profile` | Update profile info (Name, Age, Brand, Bio, Hobbies, Intent) |
| `POST` | `/api/upload-photo` | Upload user profile photo |
| `DELETE` | `/api/photos/:id` | Delete photo (Enforces min 2 photos) |
| `POST` | `/api/photos/:id/set-primary` | Set photo as main profile image |
| `GET` | `/api/discover` | Get swipe deck profiles |
| `POST` | `/api/swipe` | Record swipe action (`like`, `nope`, `share`) |
| `GET` | `/api/matches` | Get list of user matches |
| `GET` | `/api/matches/:id/messages` | Get chat history for a match |
| `POST` | `/api/matches/:id/messages` | Send message to a match |
| `GET` | `/api/leaderboard` | Get brand popularity rankings |

---

## 🏁 Getting Started

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Kavish02/Suttinder.git
   cd Suttinder
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the server:**
   ```bash
   node server.js
   ```

4. **Open in browser:**
   Navigate to `http://localhost:3000`

---

## ⚠️ Disclaimer
*Tobacco smoking is injurious to health. Suttinder is purely a social matchmaking platform for consenting adults (21+) to connect based on shared preferences. Suttinder does not sell, promote, or encourage tobacco consumption.*
