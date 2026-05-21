# Manoj AI - ChatGPT-Style Chatbot Platform 🤖

A production-grade, highly responsive AI chatbot platform called **Manoj AI**, with a UI and UX inspired directly by ChatGPT. Features real-time Server-Sent Events (SSE) response streaming, user authentication, file upload support, speech-to-text voice recognition, text-to-speech voice synthesis, multi-chat grouping (today, yesterday, pinned, favorited), and an automated database fallback.

---

## 🌟 Key Features

*   **Premium UI/UX**: Dark & light modes, smooth page transitions, collapsible ChatGPT-style sidebar, custom prompt suggestions, markdown rendering, and tables.
*   **Real-time Streaming**: True streaming token generation via Server-Sent Events (SSE).
*   **Dual Database Operation**: Automatic fallback to local file system database (`backend/data/local_db.json`) if MongoDB is not configured or offline. Fully functional out-of-the-box!
*   **Dual AI Engines**: Fallback to a smart streaming simulation with mock typing, markdown table generation, and custom code outputs if `OPENAI_API_KEY` is not supplied.
*   **Web Speech Synthesis (TTS)**: Synthesizes assistant messages into spoken words directly inside the browser in multiple languages.
*   **Web Speech Recognition (STT)**: Recognizes user speech input via microphone capture to fill textareas automatically.
*   **File Attachment Support**: Handles drag & drop uploads for PDFs, images, and documents (statically serves previews in chat bubbles).
*   **Export Support**: Allows downloading complete conversation history logs as TXT files.
*   **PWA Ready**: Offline caching configurations and Web App Manifest installed for desktop and mobile screen shortcuts.
*   **JWT Secure Session**: Custom signups, logins, password updates, custom system instruction presets, and profile customizations.

---

## 📂 Project Structure

```
c:/bot/
├── backend/
│   ├── src/
│   │   ├── config/          # Database configuration and adapters
│   │   ├── controllers/     # Authentication and chat endpoint handlers
│   │   ├── middleware/      # JWT auth guard, rate limiters, error catchalls
│   │   ├── models/          # Mongoose Schemas & fallback JSON-DB formats
│   │   ├── repositories/    # Transparent CRUD database abstract layer
│   │   ├── routes/          # API route definitions
│   │   ├── services/        # OpenAI API client and SSE streaming services
│   │   └── server.ts        # Express entry point
│   ├── package.json         # Backend node scripts and packages
│   ├── tsconfig.json        # TypeScript configuration
│   └── .env.example         # Template configuration env keys
├── frontend/
│   ├── public/              # Static files (service worker, manifest file)
│   ├── src/
│   │   ├── components/      # UI components (MarkdownRenderer, ProtectedRoute)
│   │   ├── context/         # AuthContext and ChatContext state managers
│   │   ├── pages/           # Landing, Login, Signup, ForgotPassword, Dashboard
│   │   ├── App.tsx          # Main React router
│   │   ├── index.css        # Global CSS, scrollbar styles, and animations
│   │   ├── main.tsx         # React mount index
│   │   └── vite-env.d.ts    # Vite environment interfaces
│   ├── package.json         # Frontend build tools and dependencies
│   └── vite.config.ts       # Vite proxy settings
└── package.json             # Root monorepo concurrent runner
```

---

## ⚡ Quick Start (Local Setup)

### Prerequisites

*   Node.js (v18 or above recommended)
*   npm (v9 or above)

### 1. Install all dependencies

Run the following command at the root directory to install dependencies for the root runner, backend, and frontend concurrently:

```bash
npm run install:all
```

### 2. Configure Environment Variables

Create `backend/.env` file from the provided template:

```bash
cp backend/.env.example backend/.env
```

By default, the `.env` uses local fallbacks. To connect real services:
*   Add a MongoDB connection string to `MONGODB_URI`.
*   Add your OpenAI API key to `OPENAI_API_KEY`.

### 3. Run in Development Mode

Run the following command in the project root to spin up both the Vite React app (port 3000) and the Express server (port 5000) concurrently:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## 🚀 Production Deployment

### 1. Deploy the Backend (e.g. Render, Heroku)
1. Set the root directory of your deployment to `backend/`.
2. Configure environmental variables on your hosting provider:
    *   `PORT=5000`
    *   `NODE_ENV=production`
    *   `JWT_SECRET=your_production_secret_key`
    *   `MONGODB_URI=your_live_mongodb_atlas_connection_string`
    *   `OPENAI_API_KEY=your_openai_api_key`
3. Run the start command:
    ```bash
    npm install && npm run build && npm start
    ```

### 2. Deploy the Frontend (e.g. Vercel, Netlify)
1. Set the root directory of your deployment to `frontend/`.
2. In `vite.config.ts`, adjust the dev server proxies if necessary, or configure your API endpoints using a relative URL (our fetch scripts use `/api` paths which fit single-domain builds perfectly). If deploying on different domains, update backend CORS origins to accept the frontend domain and supply full URLs (e.g., `https://your-backend.render.com/api`) in frontend requests.
3. Build command:
    ```bash
    npm run build
    ```
4. Build Output Directory:
    `dist/`
