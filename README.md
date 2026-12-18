# AI Project Architect (ARCH)

**AI-powered project architecture planning and documentation with multi-provider LLM support.**

---
<img width="1280" height="644" alt="ezgif com-optimize" src="https://github.com/user-attachments/assets/ea7593d7-60d1-49e2-a1e3-92ffb5bc8aaa" />

---

## About

AI Project Architect (ARCH) helps users turn project requirements into structured architecture plans and technical documentation. It provides a chat-based workflow for generating, reviewing, comparing, and exporting project plans.

The application supports multiple AI providers and keeps chat sessions in the browser rather than storing user sessions in a server-side database.

---
<img width="200" height="330" alt="ezgif com-optimize (1)" src="https://github.com/user-attachments/assets/3a8b52fc-6e4a-4da0-8431-0d7c004dbf91" />


## Key Features

- Generate structured project architecture plans from natural-language requirements.
- Work with Google Gemini, Groq, and OpenRouter.
- Discover eligible OpenRouter free models dynamically through the backend.
- Compare responses from multiple AI models.
- Stream assistant responses to the frontend using Server-Sent Events (SSE).
- Track token usage when usage information is provided by the selected provider.
- Export chat sessions and generated plans into supported formats, including Markdown, JSON, SQL schema, OpenAPI, and Mermaid.
- Import and export chat sessions.
- Render Mermaid architecture diagrams.
- Keep session history in browser `sessionStorage`.
- Use a responsive React and Material UI interface.

## Architecture Overview

The project is split into two applications:

- **Frontend:** React, TypeScript, Vite, and Material UI.
- **Backend:** Node.js, TypeScript, and Express.

The backend exposes the chat and model-related API endpoints. Provider-specific streaming is implemented behind a shared AI service and provider configuration.

There is no server-side database by design. Chat session state is held in the browser and is cleared when the browser tab session ends.

## AI Providers

| Provider | Integration |
|---|---|
| Google Gemini | Native `@google/genai` SDK |
| Groq | OpenAI-compatible API through the OpenAI SDK |
| OpenRouter | OpenAI-compatible API through the OpenAI SDK |

The available OpenRouter free models are retrieved dynamically by the backend. The backend applies its configured model whitelist and fallback behavior.

## Technology Stack

### Frontend

- React 19
- TypeScript
- Vite
- Material UI (MUI)
- React Router
- Axios
- react-markdown
- remark-gfm
- Mermaid

### Backend

- Node.js (LTS)
- TypeScript
- Express 5
- OpenAI SDK for OpenAI-compatible providers
- Google GenAI SDK
- Helmet
- CORS
- express-rate-limit
- dotenv

## Repository Structure

```text
AI-Project-Architect/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   ├── types/
│   │   └── utils/
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
├── CONTRIBUTING.md
├── SECURITY.md
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── LICENSE
└── README.md
```

The structure above is a high-level overview. Refer to the source tree for the complete and current file layout.

## Prerequisites

- Node.js 18, 20, or 22 LTS.
- npm.
- API credentials for the providers you intend to use.

## Local Development

### 1. Clone the repository

```bash
git clone <repository-url>
cd AI-Project-Architect
```

Replace `<repository-url>` with the URL of your GitHub repository.

### 2. Configure the backend

```bash
cd backend
npm install
cp .env.example .env
```

Add the API keys and other required values to `backend/.env`. Use the variable names documented in `backend/.env.example`.

Start the backend development server:

```bash
npm run dev
```

The backend listens on port `3000` by default, unless configured otherwise.

### 3. Configure the frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
```

For local development, leave `VITE_API_URL` empty when using the Vite development proxy.

Start the frontend development server:

```bash
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

## API Overview

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Backend health check |
| `/api/chat` | POST | Stream an AI response using SSE |
| `/api/models/openrouter-free` | GET | Retrieve eligible OpenRouter free models |
| `/api/quota` | GET | Retrieve model quota information |

The chat endpoint uses Server-Sent Events. Keep frontend and backend changes compatible with the existing streaming contract, including completion, error, abort, and optional usage events.

## Environment Variables

The authoritative environment variable list is maintained in:

- `backend/.env.example`
- `frontend/.env.example`

Do not commit real API keys, secrets, or local `.env` files.

## Deployment

The documented deployment setup uses:

- **Frontend:** Vercel.
- **Backend:** Render.
- **Health monitoring:** Cron-Job.org periodically requests `/api/health`.

Configure production environment variables in the corresponding hosting provider dashboards. Do not place provider API keys in frontend environment variables.

## Development Principles

- Preserve the existing frontend/backend API contracts.
- Keep provider-specific behavior inside the provider/service layer.
- Keep TypeScript strictness and existing project conventions.
- Preserve browser storage compatibility unless a migration is explicitly planned.
- Avoid introducing a server-side database or server-side session persistence without an explicit architectural decision.
- Prefer additive, backward-compatible changes.

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution and code-style requirements.

## Security

Please report security vulnerabilities privately. Do not publish exploitable details in public Issues or Pull Requests. See [SECURITY.md](SECURITY.md).

## License

This project is distributed under the MIT License. See [LICENSE](LICENSE).

---

**Built by jun-bolony.**
