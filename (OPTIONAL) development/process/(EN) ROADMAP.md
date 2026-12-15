# ROADMAP.md — Essence and implementation plan for the "AI-Project-Architect (ARCH)" project

---

## [Project Essence]
**Purpose:** Detailed description of the product and its value, as well as the development roadmap from the start of development (v.0.1.0) to the v1.0.0 release.

---

## Project Essence

**AI-Project-Architect** is a specialized web tool for developers, startup founders, and students that turns a single raw phrase (e.g., *"Make a Telegram clone"*) into a structured development plan: technology stack, data schema, interfaces, risks, and roadmap. Unlike general-purpose chats (ChatGPT, Claude), the project guides the user through a fixed methodology "idea → requirements → stack → … → risks → roadmap" and returns **not a wall of text but strictly structured JSON**, suitable for rendering as cards, diagrams, and export to working artifacts (README.md, schema.sql, openapi.yaml, Mermaid).

Key differences from a regular AI assistant:
- **Methodology instead of free chat.** The user does not need to know how to prompt — the tool sets the structure itself.
- **Structured output in two modes (discriminated union on `kind`).**
  - `plan` — structured development plan: only `summary`, `stack`, and `risks` are required; between `stack` and `risks` are dynamic `sections[]` (tables and lists) that AI generates for the specific project type.
  - `answer` — free Markdown answer for clarifying questions (definitions, follow-up, comparisons).
  The plan is not tied to web development: `stack` is an array of areas (`area`) with 2–4 alternatives (`options[]`), sorted by popularity; suitable for games, ML, CLI, mobile apps, etc.
- **Model comparison (Multi-LLM).** One request in parallel to 2+ models via a unified AI layer (Google Gemini + Groq) — side-by-side view.
- **Collapsible cards with compression.** The full answer is always saved, but the feed shows only `summary` (key bullets), expandable by click.
- **Zero Server Storage.** Chat history lives only in the tab's `sessionStorage`. Explicit red "Clear history" button. Export to Markdown/JSON.
- **Prompt transparency.** The user can view and edit the system prompt (role, constraints, JSON format).
- **Quality metrics.** Latency, token usage, approximate cost, and comparison of model answers.

**Target audience:** startup founders at the idea stage, developers for pet projects, students for coursework, team leads for a quick draft spec.

---

## Status Legend
- **[+]** — step fully completed.
- **[~]** — next steps, implemented first.
- **[x]** — planned tasks, not started yet.
- **[!]** — task deleted/cancelled (kept for decision history).

---

## Stage 0: Infrastructure and deployment (completed) ✅
| Task | Status |
|--------|--------|
| Creating a GitHub repository and the `backend/` + `frontend/` structure | [+] |
| Installing all backend dependencies (Express, helmet, cors, dotenv, express-rate-limit, openai SDK) | [+] |
| Installing all frontend dependencies (React, TS, Vite, MUI, Axios, React Router) | [+] |
| Configuring `tsconfig.json` (CommonJS, strict) on the backend and Vite config with `/api` proxy on the frontend | [+] |
| Creating `.env` (backend: `PORT`, `GOOGLE_API_KEY`, `GROQ_API_KEY`, `FRONTEND_URL`, `NODE_ENV`) | [+] |
| Configuring `.env.example`, `.gitignore` in both parts of the project | [+] |
| Deploying the backend to Render (Root Directory = `backend`, build `npm install && npm run build`, start `npm start`) | [+] |
| Deploying the frontend to Vercel (Root Directory = `frontend`, rewrites in `vercel.json`) | [+] |
| Obtaining API keys: `GOOGLE_API_KEY` (Google AI Studio) and `GROQ_API_KEY` (Groq Console), adding them to Render environment variables | [+] |
| Configuring Cron-Job.org: ping `/api/health` every 5 minutes (combating cold start) | [+] |

---

## Stage 1: Backend — core and integration with Google Gemini + Groq (completed) ✅
| Task | Status |
|--------|--------|
| Entry point `server.ts` with helmet, cors (strictly to `FRONTEND_URL`), `express.json` (1 MB limit) | [+] |
| Endpoint `GET /api/health` (returns `text/plain`, used by Cron-Job.org) | [+] |
| Config `config/aiProviders.ts` — provider registry (Google: `generativelanguage.googleapis.com/v1beta/openai/`, Groq: `api.groq.com/openai/v1`), provider selection by model, strict error on unknown model | [+] |
| Provider `services/providers/googleProvider.ts` — wrapper over OpenAI SDK for Google Gemini | [+] |
| Provider `services/providers/groqProvider.ts` — wrapper over OpenAI SDK for Groq | [+] |
| Unified service `services/aiService.ts` — provider selection by model and stream delegation | [+] |
| Async generator `streamChatCompletion(messages, model)` for streaming chunks | [+] |
| Utility `utils/stripThinkBlocks.ts` — streaming filter for reasoning blocks `<think>...</think>` (correctly handles tags split between chunks) | [+] |
| Explicit `max_tokens: 8192` in both providers — protection against truncation of long structured answers | [+] |
| Controller `chatController.ts` — sets SSE headers, streams chunks via `res.write()`, ends with `data: [DONE]` | [+] |
| Route `POST /api/chat` via `chatRoutes.ts` | [+] |
| Middleware `errorHandler.ts` (unified `ApiResponse` format) and `asyncHandler.ts` (async error interception) | [+] |
| Middleware `rateLimiter.ts` — common limit 100 requests / 15 min / IP (aligned with Google and Groq free-tier limits) | [+] |
| Types `ChatMessage`, `ChatRequest` in `types/chat.ts` | [+] |
| Manual streaming check via cURL / Postman | [+] |

---

## Stage 2: Frontend — skeleton (completed) ✅
| Task | Status |
|--------|--------|
| Creating the project via `npm create vite@latest -- --template react-ts` | [+] |
| Installing MUI, Emotion, MUI Icons, Axios, React Router | [+] |
| Installing `react-markdown` + `remark-gfm` (GFM: tables, strikethrough, task-list) | [+] |
| Configuring `vite.config.ts` (proxy `/api` → `http://localhost:3000`) | [+] |
| Configuring `vercel.json` (rewrites for SPA routing) | [+] |
| Configuring `eslint.config.js` and `tsconfig.app.json` (with `resolveJsonModule` for future translations) | [+] |

---

## Stage 3: Frontend — basic chat interface (reconceived, completed) ✅
| Task | Status |
|--------|--------|
| Creating `types/chat.ts` on the frontend (`UIMessage`, `ApiResponse`, `AVAILABLE_MODELS`) | [+] |
| Creating `services/api.ts` — `streamChat()` function via `fetch` + `ReadableStream` (SSE parsing) | [+] |
| Component `ChatPage.tsx` — message feed + input field + send button | [+] |
| Component `ChatInput.tsx` — text field with `Enter` to send, `Shift+Enter` for a new line | [+] |
| Component `ChatMessage.tsx` — rendering `user`/`assistant` messages with visual separation | [+] |
| **Model selector** (MUI `Select`) in the `ChatPage` header — selection from `AVAILABLE_MODELS`, locked during streaming | [+] |
| **Markdown rendering** of assistant answers: new `MarkdownContent.tsx` component based on `react-markdown` + `remark-gfm`; support for headings, lists, tables, code blocks, quotes, links | [+] |
| Rendering split: `user` — plain text with `whiteSpace: pre-wrap`; `assistant` — full Markdown | [+] |
| "AI is typing…" indicator during streaming (blinking cursor) | [+] |
| Streaming error handling via `ErrorSnackbar` | [+] |
| Routing in `App.tsx`: single route `/` → `ChatPage` | [+] |
| Replacing the default Vite template in `App.tsx` with the real application skeleton | [+] |
| End-to-end check: `Google Gemini` and `Groq` models respond without truncation, Markdown displays correctly, Qwen `<think>` blocks are hidden | [+] |

---

## Stage 4: Structured AI output (two-mode JSON, completed) ✅
| Task | Status |
|--------|--------|
| Final response schema: discriminated union on `kind` (`plan` \| `answer`) instead of a single rigid schema | [+] |
| Mandatory plan sections — only `summary`, `stack`, `risks`; hardcoded `entities`/`endpoints` removed | [+] |
| Dynamic `sections[]` between Tech Stack and Risks: AI-generated headings, two types — `table` (columns + rows) and `list` (items with title/description) | [+] |
| `stack` — array of areas `{area, options[]}`; each area has 2–4 alternatives (`name` + short `note`), sorted by popularity | [+] |
| Universal schema for any project type (web, game, ML, CLI, mobile) — without being tied to Frontend/Backend/Database | [+] |
| Language policy: UI labels (`stack[].area`, `sections[].title`, `sections[].columns`) — always English (ready for future i18n); all other content — in the language of the user's last message | [+] |
| System prompt `ARCHITECT_SYSTEM_PROMPT` (`constants/systemPrompt.ts`) requiring strict JSON without a Markdown fence and without prose | [+] |
| Robust parser `parseProjectResponse` (`utils/parseProjectPlan.ts`): extracts JSON from pure JSON, a `json` wrapper, or JSON embedded in prose | [+] |
| Parser: explicit and inferred `kind` (by `summary`/`text`), legacy shapes of `stack` (object `{frontend,backend,db}` or array `{area,recommendation}`), legacy `entities`/`endpoints` (converted to table sections) | [+] |
| Fallback: if JSON is invalid, the parser returns `null`, and `ChatPage` renders regular Markdown via `ChatMessage` | [+] |
| Component `IdeaCard.tsx` — card with mandatory Summary / Tech Stack / Risks sections and universal `WidgetsOutlined` icon for dynamic sections | [+] |
| Rendering `stack`: list of areas (`Chip`) with alternatives (`name — note`) | [+] |
| Rendering dynamic sections: `table` (columns + rows) and `list` (items with title/description) | [+] |
| Card limited to `maxHeight: 70vh` with its own vertical scrollbar (dark theme); horizontal table scroll — via `TableContainer` | [+] |
| Dispatcher in `ChatPage.tsx`: `plan` → `IdeaCard`, `answer` → Markdown message, `null` → Markdown fallback | [+] |
| FIX (MUI v9): system layout props (`alignItems`, etc.) moved from direct props on `<Stack>` to `sx` — fixed the `TS2769` error during `tsc -b` on Vercel | [+] |

---

## Stage 5: "Summary + Detail" mechanics (collapsible cards)
| Task | Status |
|--------|--------|
| `summary` field (bullets) in the AI JSON response — only it is shown in the main feed | [+] |
| Click on a bullet → animated expansion of the full text (MUI accordion) | [+] |
| The full text is stored in the same `UIMessage` object and is not deleted | [+] |
| "Collapse all" / "Expand all" button for the entire session | [+] |
| Search across the entire session history (keyword filter, including hidden text) | [+] |

---

## Stage 6: Local storage and privacy
| Task | Status |
|--------|--------|
| Utility `utils/sessionStorage.ts` — `saveHistory`, `loadHistory`, `clearHistory` (key `ai-chat-history`) | [+] |
| Autosaving history to `sessionStorage` on every new message | [+] |
| Restoring history from `sessionStorage` when `ChatPage` loads | [+] |
| Explicit red "Clear history" button with a confirmation dialog | [+] |
| Info banner "Your data is stored only in this browser tab" | [+] |

---

## Stage 7: Transparency and prompt customization
| Task | Status |
|--------|--------|
| Component `SystemPromptViewer.tsx` — modal window with the current system prompt | [+] |
| Ability to edit the system prompt (role, constraints, JSON format) | [+] |
| Prompt templates for project types: web, mobile, ML, pet-project | [+] |
| Saving the selected template in `localStorage` | [+] |
| "Reset to default prompt" button | [+] |

---

## Stage 8: Multi-LLM (model competition mode)
| Task | Status |
|--------|--------|
| Backend support for parallel sending of one request to 2+ models (`Promise.all` with two SSE streams or two separate requests) | [+] |
| Frontend `SplitView.tsx` with two columns side by side | [+] |
| "Single / Compare" toggle on the chat page | [+] |
| Dropdown model selection (Google: Gemini Flash Latest, Gemini 3.8 Flash, Gemini 3.6 Flash, Gemini 3.5 Flash; Groq: GPT-OSS 120B, GPT-OSS 20B, Qwen 3.8 27B, Qwen 3.6 27B) | [+] |
| Visual highlighting of discrepancies between model answers (by key blocks) | [+] |

---

## Stage 9: Metrics and quality evaluation
| Task | Status |
|--------|--------|
| Measuring latency of each answer (ms) on the client | [+] |
| Extracting `usage` (prompt/completion tokens) from the final OpenAI SDK chunk on the backend | [+] |
| Displaying latency and tokens under each answer (compact badge) | [+] |
| "Save" / "Dismiss" buttons on each answer + accounting in session statistics | [+] |
| Mini session dashboard: average latency, total tokens, % of saved answers | [+] |

---

## Stage 10: Export to working artifacts
| Task | Status |
|--------|--------|
| "Export session" button in the chat header | [+] |
| Exporting the entire session to Markdown (structured document) | [+] |
| Exporting the entire session to JSON (full `UIMessage` array) | [+] |
| Exporting only the last answer: `README.md` | [+] |
| Exporting `schema.sql` (from `entities[]`) | [+] |
| Exporting `openapi.yaml` (from `endpoints[]`) | [+] |
| Exporting a Mermaid architecture diagram | [+] |
| Using the File System Access API with fallback to download | [+] |

---

## Stage 11: UX infrastructure
| Task | Status |
|--------|--------|
| Hook `useBackendHealth.ts` — ping `/api/health` with a 3 sec timeout | [+] |
| Component `WakeUpScreen.tsx` — progress bar and seconds counter during Render cold start | [+] |
| Integration into `App.tsx` (render the main app only after `isBackendReady`) | [+] |
| Component `ErrorBoundary.tsx` — global render error catching | [+] |
| Component `LoadingSpinner.tsx` (including the `fullScreen` variant) | [+] |
| Component `ErrorSnackbar.tsx` — error notifications | [+] |
| Component `GlobalNavBar.tsx` — minimal navigation (logo, language, GitHub link) | [+] |
| File `styles/scrollbar.ts` — unified scrollbar style | [+] |

---

## Stage 12: Internationalization (i18n)
| Task | Status |
|--------|--------|
| `context/LanguageContext.tsx` with the `t(key, params)` function and dot-notation support | [x] |
| Translation files `en.json` (default) and `ru.json` | [x] |
| Language toggle button (EN/RU) in `GlobalNavBar` | [x] |
| Saving the selected language in `localStorage` | [x] |
| Optional: `es.json`, `fr.json`, `de.json`, `zh.json` | [x] |

---

## Stage 13: Final polish and responsiveness
| Task | Status |
|--------|--------|
| `React.memo`, `useMemo`, `useCallback` in heavy components (feed, cards) | [+] |
| `React.lazy` + `Suspense` for `ChatPage` and secondary pages | [+] |
| Responsiveness: `SplitView` becomes a vertical stack on `xs` | [+] |
| Responsiveness of `ChatInput` (send button becomes an icon on mobile) | [+] |
| Dark theme (unified dark style, like AI products) | [+] |

---

## Stage 14: Final deployment and verification
| Task | Status |
|--------|--------|
| Checking the stability of `GOOGLE_API_KEY` and `GROQ_API_KEY` in the Render prod environment | [x] |
| Checking rate-limit under intensive requests | [x] |
| Checking Cron-Job.org (the server does not sleep) | [x] |
| Public `README.md` with project description, screenshots, and demo link | [x] |
| Community files: `LICENSE` (MIT), `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` | [x] |
| `.github/ISSUE_TEMPLATE/` (bug, feature, task, config) | [x] |
| Checking SSE operation in prod (Vercel ↔ Render ↔ Google Gemini / Groq) | [x] |
| Manual testing of all scenarios: single-chat, compare-mode, export, clear history, i18n | [x] |
| Creating a 2-minute screencast demonstrating key features | [x] |
| Release v1.0.0 | [x] |

---

## Priority Notes

1. **MVP (Stages 3–5).** Basic chat + streaming + two-mode JSON (plan/answer) + dynamic sections. Without this, the project makes no sense.
2. **Privacy and control (Stages 6–7).** `sessionStorage`, Clear history, transparent system prompt. These are key differences from ChatGPT.
3. **Multi-LLM (Stage 8).** A feature that sharply distinguishes the project among juniors. Do it after the MVP.
4. **Metrics (Stage 9).** They show maturity of thinking: an AI tool must be measurable.
5. **Export to artifacts (Stage 10).** Practical value — the reason the user returns.
6. **UX infrastructure and i18n (Stages 11–12).** Unified style with the First project, plus "portfolio integrity".
7. **Polish and release (Stages 13–14).** The screencast and README are what a recruiter sees first.