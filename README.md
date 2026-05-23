# Manoj AI — ChatGPT-Style AI Chatbot Platform 🤖

A production-grade, full-stack AI chatbot platform built with **React + TypeScript** (frontend) and **Node.js + Express** (backend). Powered by **Google Gemini** as the primary AI engine, with OpenAI as a secondary fallback and a **live web search fallback** (DuckDuckGo + Wikipedia) when AI APIs are unavailable — so you always get real answers, never static templates.

> 🔗 **Live Demo:** [http://localhost:3001](http://localhost:3001) &nbsp;|&nbsp; **Backend:** [http://localhost:5000](http://localhost:5000) &nbsp;|&nbsp; **Dashboard:** [http://localhost:5000/dashboard](http://localhost:5000/dashboard)

---

## ✨ Features

- **Google Gemini AI** — Primary AI engine with multi-model fallback (`gemini-2.0-flash` → `gemini-1.5-flash` → `gemini-1.5-pro`)
- **Real-time Streaming** — Token-by-token response streaming via Server-Sent Events (SSE)
- **Smart Fallback Chain** — Gemini → OpenAI → DuckDuckGo Instant Answer → Wikipedia → Web Scrape → Honest error (no fake static answers)
- **ChatGPT-style UI** — Dark/light mode, collapsible sidebar, pinned/favorited chats, smooth animations
- **Markdown Rendering** — Full markdown support with code blocks, tables, and syntax highlighting
- **Voice Input/Output** — Speech-to-text (STT) and text-to-speech (TTS) via Web Speech API
- **File Attachments** — Drag & drop upload for PDFs, images, and documents
- **JWT Authentication** — Secure signup, login, password update, and session management
- **Dual Database** — Auto-fallback to local JSON file DB if MongoDB is not configured
- **PWA Ready** — Service worker + Web App Manifest for offline support and installability
- **Export Chats** — Download full conversation history as TXT
- **Admin Dashboard** — Live stats at `/dashboard` (users, conversations, messages, AI provider status)

---

## 🛠️ Tech Stack

| Layer | Technology |
|:---|:---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS |
| **Backend** | Node.js, Express, TypeScript, tsx |
| **AI (Primary)** | Google Gemini (`@google/generative-ai`) |
| **AI (Fallback)** | OpenAI API |
| **Web Fallback** | DuckDuckGo API, Wikipedia API, Cheerio scraping |
| **Database** | MongoDB (Mongoose) with local JSON fallback |
| **Auth** | JWT (jsonwebtoken + bcryptjs) |
| **Streaming** | Server-Sent Events (SSE) |

---

## 📂 Project Structure

```
manoj-ai/
├── backend/
│   ├── src/
│   │   ├── config/          # DB connection (Mongo + local fallback)
│   │   ├── controllers/     # Auth and chat endpoint handlers
│   │   ├── middleware/      # JWT guard, rate limiter, error handler
│   │   ├── models/          # Mongoose schemas + local JSON DB engine
│   │   ├── repositories/    # Abstract CRUD layer (works with both DBs)
│   │   ├── routes/          # API route definitions
│   │   ├── services/        # AI service (Gemini + OpenAI + web search)
│   │   ├── dashboard.html   # Admin dashboard UI
│   │   └── server.ts        # Express entry point
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── public/              # Service worker, PWA manifest
│   ├── src/
│   │   ├── components/      # MarkdownRenderer, ProtectedRoute
│   │   ├── context/         # AuthContext, ChatContext
│   │   ├── pages/           # Landing, Login, Signup, Dashboard, ForgotPassword
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
└── package.json             # Root monorepo runner
```

---

## ⚡ Quick Start

### Prerequisites
- Node.js v18+
- npm v9+

### 1. Clone & Install

```bash
git clone https://github.com/naralamanoj/chatbot.git
cd chatbot
npm run install:all
```

### 2. Configure Environment

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=your_secret_key_here

# AI Keys (at least one recommended)
GEMINI_API_KEY=your_gemini_api_key       # Get free key: https://aistudio.google.com/app/apikey
OPENAI_API_KEY=your_openai_api_key       # Optional fallback

# Database (optional — uses local JSON if not set)
# MONGODB_URI=mongodb+srv://...
```

> 💡 Get a **free Gemini API key** at [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)

### 3. Run

```bash
npm run dev
```

- Frontend → [http://localhost:3000](http://localhost:3000)
- Backend → [http://localhost:5000](http://localhost:5000)
- Dashboard → [http://localhost:5000/dashboard](http://localhost:5000/dashboard)

---

## 🤖 AI Fallback Chain

When the primary AI is unavailable (rate limited, quota exceeded, etc.), the system automatically falls back through:

```
1. Google Gemini (gemini-2.0-flash)
       ↓ fails
2. Google Gemini (gemini-1.5-flash / gemini-1.5-pro)
       ↓ fails
3. OpenAI (gpt-4o-mini)
       ↓ fails
4. DuckDuckGo Instant Answer API  ← real web data, no key needed
       ↓ fails
5. Wikipedia API                  ← full article summaries
       ↓ fails
6. DuckDuckGo HTML scrape         ← live search result snippets
       ↓ fails
7. Honest error message           ← tells you exactly what failed
```

No fake static responses. Ever.

---

## 🚀 Deployment

### Backend (Render / Railway / Heroku)

Set root directory to `backend/` and configure env vars:

```
PORT=5000
NODE_ENV=production
JWT_SECRET=your_production_secret
GEMINI_API_KEY=your_gemini_key
MONGODB_URI=your_mongodb_atlas_uri
```

Build & start command:
```bash
npm install && npm run build && npm start
```

### Frontend (Vercel / Netlify)

Set root directory to `frontend/`, build command `npm run build`, output directory `dist/`.

Update the API base URL in frontend to point to your deployed backend if hosting separately.

---

## 📸 Screenshots

> Dashboard, chat interface, voice input, file upload, and dark/light mode — all included out of the box.

---

## 📄 License

MIT — free to use, modify, and distribute.

---

## 👤 Author

**Manoj** — [github.com/naralamanoj](https://github.com/naralamanoj)
