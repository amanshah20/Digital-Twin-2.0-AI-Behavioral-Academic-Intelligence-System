# 🧬 Digital Twin 2.0 — Behavioral Academic Intelligence System

A full-stack AI-powered SaaS application that creates a behavioral digital twin of students, predicting academic performance and providing intelligent recommendations.

## 🚀 Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   React Frontend │────▶│  Node.js Backend │────▶│   Flask AI Svc  │
│   (port 3000)    │     │   (port 5000)    │     │   (port 8000)   │
│   Vite + Tailwind│     │Express + SQLite + Mongo│ │   scikit-learn  │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

## ✨ Features

- 🔐 **Auth** — Email OTP verification, JWT tokens, refresh rotation
- 🧬 **Digital Twin** — AI-powered GPA prediction with risk analysis
- 📊 **Analytics** — Performance trends, productivity windows, social media impact
- 🧠 **Memory Mesh** — Spaced repetition revision tracker with Ebbinghaus intervals
- 💡 **AI Insights** — Personalized ML-powered recommendations
- 🎯 **What-If Simulator** — Real-time scenario modeling
- 😊 **Mood Tracker** — Emotional monitoring with burnout detection
- 🌐 **Browser Monitor** — Tab switch detection and focus scoring
- 📅 **Schedule** — Visual 24-hour timeline editor
- 🧬 **DNA Report** — Daily behavioral intelligence report with PDF export
- 🏆 **Achievements** — Gamification with milestone badges
- 🔔 **Notifications** — Real-time alerts via Socket.io + scheduled email checks

## 📋 Prerequisites

- Node.js 18+
- Python 3.9+
- npm / pip

## 🛠️ Installation

### 1. Clone and install

```bash
cd digital-twin-2/backend
npm install

cd ../frontend
npm install
```

### 2. Python AI Service

```bash
cd ../ai-service
pip install -r requirements.txt
python train.py   # Train ML models once
```

### 3. Configure Email (optional for OTP)

Edit `backend/.env`:
```
EMAIL_USER=youremail@gmail.com
EMAIL_PASS=your_gmail_app_password
```

To get Gmail App Password:
1. Google Account → Security → 2-Step Verification → App Passwords
2. Generate password for "Mail" on "Other device"

> **Note:** OTP codes also appear in development console logs and API responses (devOtp field) when `NODE_ENV=development`

### 4. Configure MongoDB (required for real-time monitoring)

Set in `backend/.env`:
```
MONGO_URI=mongodb://127.0.0.1:27017/digital_twin_monitoring
BACKEND_PUBLIC_URL=http://localhost:5000
```

## 🚀 Running

Open 3 terminals:

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — AI Service
cd ai-service && python app.py

# Terminal 3 — Frontend
cd frontend && npm run dev
```

Open http://localhost:3000

### Optional: Windows active-window collector

To stream Windows app/window activity into Browser Monitoring (after session verification):

```bash
powershell -ExecutionPolicy Bypass -File backend/tools/windows-monitor-agent.ps1 -JwtToken "<ACCESS_TOKEN>"
```

## 📁 Structure

```
digital-twin-2/
├── frontend/          React + Vite + Tailwind
├── backend/           Node.js + Express + SQLite
│   ├── routes/        API endpoints
│   ├── services/      Email, cron jobs
│   └── db/            Schema, seed data
└── ai-service/        Python Flask + scikit-learn
    ├── app.py         Main Flask server
    ├── train.py       Model training
    └── models/        Saved ML models (auto-generated)
```

## 🔧 Troubleshooting

**Models not loading:** `cd ai-service && python train.py`

**CORS errors:** Ensure `FRONTEND_URL=http://localhost:3000` in `backend/.env`

**OTP not received:** In development mode, OTP appears in the backend console and in the API response as `devOtp`

**SQLite locked:** Restart the backend server
