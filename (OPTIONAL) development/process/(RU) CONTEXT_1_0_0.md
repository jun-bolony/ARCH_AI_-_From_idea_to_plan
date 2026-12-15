# CONTEXT.md — Проект "AI-Project-Architect (ARCH)"

**Версия проекта:** v.1.0.0 
**Дата:** 15 декабря 2026 г.  
**Автор:** jun-bolony

---

## 1. Стек технологий и версии

| Компонент           | Технология / Библиотека      | Версия (примечание)           |
|---------------------|------------------------------|-------------------------------|
| **Frontend**        | React                         | 19.3.0                        |
|                     | TypeScript                    | 6.0.2 (dev)                   |
|                     | Vite                          | 8.3.0                         |
|                     | Material-UI (MUI)             | 9.4.0                         |
|                     | Axios                         | 1.20.0                        |
|                     | React Router                  | 7.18.3                        |
|                     | react-markdown                | 10.1.0                        |
|                     | remark-gfm                    | 4.0.1                         |
|                     | mermaid                       | 12.1.0                        |
|                     | unist-util-visit              | 5.1.0                         |
| **Backend**         | Node.js                       | 18.x / 20.x / 22.x (LTS)      |
|                     | TypeScript                    | 7.0.2 (dev)                   |
|                     | tsx                           | 4.23.13 (dev runner)          |
|                     | Express                       | 5.2.1                         |
|                     | express-rate-limit            | 8.7.0                         |
|                     | helmet                        | 8.3.0                         |
|                     | CORS                          | 2.8.6                         |
|                     | dotenv                        | 17.4.2                        |
|                     | openai (SDK)                  | 7.15.0 (универсальный адаптер для OpenAI-совместимых провайдеров) |
|                     | @google/genai (SDK)           | v1.x (нативный клиент Google) |
| **ИИ**              | Google Gemini API             | Нативный SDK @google/genai    |
|                     | Groq API                      | https://api.groq.com/openai/v1 (OpenAI SDK) |
|                     | OpenRouter API                | https://openrouter.ai/api/v1 (OpenAI SDK) |
|                     | Доступные модели (Google)     | gemini-flash-latest, gemini-3.8-flash, gemini-3.6-flash, gemini-3.5-flash |
|                     | Доступные модели (Groq)       | openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b |
|                     | Доступные модели (OpenRouter) | динамический whitelist из `GET /api/models/openrouter-free`, максимум 3 free-модели с поддержкой `response_format` (fallback-список из 3 моделей при недоступности API) |
|                     | Модель по умолчанию (overall) | openai/gpt-oss-120b (через `DEFAULT_MODEL`) |
| **База данных**     | ❌ Отсутствует                | Zero Server Storage (по дизайну) |
| **Хранилище сессий**| sessionStorage (браузер)      | История чата, очищается при закрытии вкладки |
| **Деплой**          | Frontend: Vercel              | –                             |
|                     | Backend: Render               | –                             |
| **"Будильник"**     | Cron-Job.org                  | Пинг /api/health каждые 5 минут |
| **Система контроля**| Git + GitHub                  | –                             |

> **v0.8.0:** Этап 11 (Multi-LLM compare mode) и последующий file-size refactor **не вводят новых npm-зависимостей**. Compare-режим использует существующие `@mui/material`, `@mui/icons-material`, `react` и типы из `types/chat.ts`.

> **v0.8.5:** Унификация OpenAI-совместимых провайдеров на бэкенде. Файл `groqProvider.ts` переименован и переформатирован в универсальный `openaiCompatibleProvider.ts`, способный обслуживать любой OpenAI SDK-совместимый upstream. В `ProviderConfig` добавлено поле `sdk: 'google-native' | 'openai-compatible'`, и `aiService.ts` теперь диспетчит провайдеров по этому полю, а не по имени. **Новых npm-зависимостей нет.** DeepSeek API был добавлен и удалён в промежуточной ревизии (у него нет бесплатного тарифа, что нарушает правило бесплатной разработки проекта) — итоговое состояние проекта: те же два провайдера (Google Gemini, Groq), что и в v0.8.0.

> **v0.9.0:** Этап 12 (Metrics and quality assessment, ROADMAP Stage 9). Стриминговый контракт провайдеров расширен: `AsyncGenerator<string>` → `AsyncGenerator<StreamChunk>`, где `StreamChunk` — discriminated union из `{ type: 'content'; text }` и `{ type: 'usage'; usage: TokenUsage }`. Бэкенд извлекает usage из нативного SDK Google (`chunk.usageMetadata`) и из финального SSE-чанка OpenAI SDK (`stream_options: { include_usage: true }`), а контроллер добавляет новый SSE-payload `{"usage":{...}}` перед `[DONE]`. Фронтенд замеряет latency клиентским `performance.now()`, сохраняет метрики и рейтинг в `UIMessage` (и, значит, в sessionStorage), рендерит компактную плашку `MessageMetricsBar` под каждым завершённым ответом и агрегатный `SessionDashboard` над лентой. **Новых npm-зависимостей и переменных окружения нет.** Формат SSE обратно совместим: клиент, не знающий про `usage`, просто игнорирует незнакомое поле.

> **v0.10.0:** Этап 13 (Export to working artifacts, ROADMAP Stage 10). Реализован экспорт сессии и последнего плана в рабочие артефакты. Backend **не менялся**. Добавлены три фронтенд-файла: `utils/exportFormats.ts` (чистые функции форматирования), `utils/fileExport.ts` (обёртка над File System Access API с fallback на Blob-скачивание) и `components/chat/ExportMenu.tsx` (кнопка + меню в шапке `ChatPage`). Формат ответа ИИ (`ProjectResponse`) не менялся: экспорт адаптирован к текущей схеме `ProjectPlan` (в которой вместо удалённых в v0.6.7 legacy-полей `entities[]` / `endpoints[]` используются универсальные `sections[]` с эвристикой по заголовкам). **Новых npm-зависимостей, переменных окружения и изменений backend нет.** `UIMessage`, `sessionStorage`-ключ `ai-chat-history`, `localStorage`-ключ `ai-prompt-settings` — без изменений.

> **v0.11.0:** Этап 14 (UX infrastructure, ROADMAP Stage 11). Реализован пакет UX-инфраструктуры: холодный старт бэкенда на Render больше не выглядит как «пустой экран» — пользователь видит `WakeUpScreen` со счётчиком секунд, пока хук `useBackendHealth` не получит успешный `GET /api/health`. Добавлены компоненты `ErrorBoundary` (глобальный перехват ошибок рендера), `LoadingSpinner` (переиспользуемый атом), `GlobalNavBar` (минимальная шапка: бренд + GitHub-ссылка) и файл `styles/scrollbar.ts` (единый стиль скроллбаров через `GlobalStyles`). Файл `App.tsx` переработан в двухуровневую shell-структуру (`App` → `AppShell`), `ChatPage.tsx` переведён с `height: '100vh'` на `height: '100%'` (страница живёт под навбаром). **Backend не менялся, новых npm-зависимостей нет, новых env-переменных нет.** `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage`, `promptStorage`, compare-режим, метрики и экспорт — без изменений.

> **v0.12.0:** Этап 15 (Final polish and adaptivity, ROADMAP Stage 13). Реализован пакет финальной полировки фронтенда: `ChatInput.tsx` получил адаптивную кнопку отправки (компактный `IconButton` на `xs`, полноразмерная `Button` с подписью «Send» на `sm+`), презентационные компоненты ленты (`MessageSideContent`, `SingleMessageRow`, `ComparePairRow` в `MessageRows.tsx`) и layout-компонент `SplitView.tsx` обёрнуты в `React.memo`, а `ChatPage` переведён на `React.lazy` + `Suspense` с `LoadingSpinner` (`fullScreen` + label «Loading chat...») в качестве fallback'а внутри `AppShell` (health gate остаётся над `Suspense`). **Backend не менялся, новых npm-зависимостей нет, новых env-переменных нет.** `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage`, `promptStorage`, compare-режим, метрики, экспорт и UX-инфраструктура (v0.11.0) — без изменений. Тёмная тема и адаптивность `SplitView` (стек на `xs`) уже реализованы ранее и не переписывались. Публичный `README.md`, файлы сообщества (`LICENSE` / `CONTRIBUTING.md` / `CODE_OF_CONDUCT.md` / `SECURITY.md`) и `.github/ISSUE_TEMPLATE/` **сознательно отложены** на финальный релиз. **ROADMAP-этап 12 (i18n) пропущен** — переводы рациональнее делать в самом конце, когда весь UI устоялся.

> **v0.16.0:** Новых npm-зависимостей нет. React разрешён в 19.3.0 (lock), декларация в `package.json` — `^19.2.8`. Backend: добавлен `utils/clientIp.ts` (только `node:` built-ins и типы Express). Frontend: `vite.config.ts` использует `node:path` / `node:url` (built-ins). `index.html` получил `<meta name="google" content="notranslate" />`. `main.tsx` получил идемпотентный defensive-patch на `Node.prototype.removeChild`. В `App.tsx` `ChatPage` переведён со `React.lazy` на статический импорт — lazy-чанк `ChatPage-<hash>.js` больше не генерируется (это осознанное отступление от правила v0.12.0, см. [v.0.16.0] ниже). Backend `server.ts` переведён на `app.set('trust proxy', 2)` и использует `getClientIp(req)` в `/api/quota`; `modelQuotaLimiter.ts` строит per-IP ключи через `getClientIp(req)`. Новые опциональные env-переменные: `DEBUG_QUOTA`, `TRUSTED_PROXY_HOPS`.

---

## 2. Архитектура проекта

Проект разделён на две независимые части: **frontend** (React SPA) и **backend** (REST API + прокси к Google Gemini и Groq). Взаимодействие — через HTTP.
Бэкенд выполняет роль безопасного прокси: он скрывает API-ключи (`GOOGLE_API_KEY`, `GROQ_API_KEY`), добавляет их к запросам к моделям и стримит ответ обратно на клиент. Выбор провайдера происходит автоматически по имени модели.

Frontend отвечает за **структурирование ответа ИИ** (Этап 4–5): перед отправкой каждого запроса в API добавляется системный промпт, требующий от модели возвращать строгий JSON одного из двух видов — `plan` (структурированный план разработки) или `answer` (Markdown-ответ на уточняющий вопрос). Ответ парсится на клиенте и рендерится либо специализированной карточкой `IdeaCard`, либо обычным Markdown-сообщением.

**Этап 5 (Summary + Detail):** план рендерится сворачиваемой карточкой. В свёрнутом состоянии видны только буллиты `summary`; Tech Stack, динамические секции и Risks раскрываются по клику. На уровне страницы доступны «Expand all / Collapse all» и поиск по всей сессии (включая текст, скрытый внутри свёрнутых карточек).

**Этап 6 (Local persistence and privacy):** история чата персистится в `sessionStorage` браузера (ключ `ai-chat-history`) и восстанавливается при монтировании `ChatPage`. Состояние раскрытия карточек не персистится (при перезагрузке все карточки свёрнуты). В шапке страницы — информационный баннер «Your data is stored only in this browser tab» и красная кнопка «Clear history» с диалогом подтверждения. Плейсхолдер стриминга никогда не пишется в storage (сохранение выполняется только при `isStreaming === false`), что исключает восстановление «недописанного» ответа.

**Этап 7 (Transparency and prompt customization):** пользователь может открыть модальное окно `SystemPromptViewer` из шапки страницы (иконка `Tune`), просмотреть текущий system-промпт, выбрать один из пяти предустановленных шаблонов (`universal` / `web` / `mobile` / `ml` / `pet`) или отредактировать текст вручную. Шаблон `universal` — это ровно `ARCHITECT_SYSTEM_PROMPT`, поэтому дефолтное поведение не изменилось. Специализированные шаблоны дополняют базовый промпт коротким блоком `ADDITIONAL CONTEXT FOR THIS SESSION` (JSON-контракт `plan`/`answer` остаётся неизменным). Активный промпт и `templateId` персистятся в `localStorage` (ключ `ai-prompt-settings`) и переживают перезапуск вкладки. Кнопка «Reset to default prompt» возвращает universal-шаблон. Очистка истории чата (`Clear history`) настройки промпта НЕ затрагивает — это независимые сущности.

**Этап 8 (Request amplification fix, v0.6.6):** устранена проблема «размножения запросов», из-за которой один клик пользователя мог приводить к 6–7 upstream-запросам к Google API и провоцировать ошибку 429. Причина была трёхсоставной: (1) агрессивный retry-цикл в `googleProvider.ts` (до 3 попыток с короткими задержками), (2) неявные автоматические повторные попытки внутри OpenAI SDK (`maxRetries` по умолчанию = 2), которые перемножались с нашим retry-циклом, и (3) отсутствие отмены upstream-запроса при дисконнекте клиента — бэкенд продолжал «долбить» Google даже после того, как фронтенд отвалился по таймауту. Решение: `maxRetries: 0` в обоих провайдерах (отключение SDK-retry), ровно 1 контролируемый retry на нашей стороне с задержкой 10 с (и приоритетом заголовка `Retry-After`, если Google его вернул), `AbortController` в `chatController.ts`, связанный с событием `res.on('close')` и проброшенный до OpenAI SDK, а также увеличенные таймауты dev-прокси Vite (120 с) и корректная обработка `AbortError` на клиенте без показа ошибки пользователю.

**Этап 9 (Structured output stabilization, v0.6.7):** устранены обрывы и структурные поломки JSON на free-tier моделях, обнаруженные после Этапа 8. Проблема проявлялась в двух формах: (1) Gemini 3.5 Flash и GPT-OSS 20B обрывали длинный структурированный ответ на середине (Tech Stack у Gemini, Risks у GPT-OSS 20B); (2) GPT-OSS 20B иногда генерировал синтаксически невалидный JSON в массиве `sections`, из-за чего Groq возвращал HTTP 400 с кодом `json_validate_failed`; (3) после перехода Google на нативный SDK Gemini начал «думать вслух» прямо внутри строковых полей JSON, если схема оставляла ему лазейку. Решение трёхсоставное: (а) system-промпт сжат (stack options строго 2, sections 0–2, max 4 строки/элемента) — снижает объём вывода под free-tier лимиты; (б) **Google переведён на нативный SDK `@google/genai`** с `responseSchema` — сэмплер Gemini на уровне токенов не может нарушить схему или оборваться раньше времени; (в) **в `RESPONSE_SCHEMA` все top-level поля помечены `required`**, а их `description` явно указывают, что возвращать в «чужом» режиме (пустой массив или пустая строка) — это закрывает и обрыв после первой секции, и «утечку рассуждений» в поле `text`; (г) **Groq получил контролируемый retry при `json_validate_failed`** (MAX_RETRIES = 2, задержка 2 с, abort-aware, с guard `hasYielded`), так как маленькие модели иногда ошибаются в синтаксисе, а свежий сэмпл почти всегда даёт валидный JSON. Groq остаётся на OpenAI SDK — это 100 % drop-in замена, менять SDK не нужно.

**Этап 10 (Chat flow stabilization, unified scroll and model registry update, v0.7.0):** закрыт остаточный пакет фронтенд-проблем после Этапа 9, а также обновлён реестр моделей.

(а) **Replay of raw JSON into the model's context.** До v0.7.0 `ChatPage.handleSend` собирал историю для API как `messages.map(m => ({ role: m.role, content: m.content }))` — то есть модель получала в контекст свои же прошлые ответы в виде **сырого JSON** (`{"kind":"plan",...}`). Это порождало два видимых бага: (1) модель начинала воспроизводить свой же JSON с едва заметными отклонениями (обёртки `json`-fence, оборванные строки, потерянные `{` в `sections`), которые `parseProjectResponse` не мог разобрать → в чат «протекал» сырой JSON вместо карточки; (2) карточки, успешно распарсенные ранее, могли «пропадать» из ленты при добавлении нового сообщения. Решение — новая утилита `normalizeAssistantContentForHistory(content)` в `ChatPage.tsx`: для `kind: 'answer'` в историю отправляется только `parsed.text`; для `kind: 'plan'` собирается компактный Markdown-рендер (`## Development Plan` → `### Summary` bullets → `### Tech Stack` → `### Sections` → `### Risks`), зеркалящий то, что видит пользователь в карточке. Неупарсенный контент передаётся как есть. Сырой JSON больше никогда не покидает браузер.

(б) **Repeated re-parsing on every render.** До v0.7.0 `useMemo(renderedMessages)` вызывал `parseProjectResponse` для каждого assistant-сообщения при каждом изменении `messages`, то есть на каждом SSE-чанке стрима (десятки вызовов на один ответ). На free-tier моделях это изредка приводило к нестабильности карточек. Решение — `parseCacheRef: Map<messageId, { content, parsed }>`: результат парсинга переиспользуется, пока `content` сообщения не изменился. Кэш автоматически прунится на каждом рендере (записи для отсутствующих id удаляются), поэтому `Clear history` не требует явной очистки кэша.

(в) **Двойной скроллбар внутри карточки.** В `IdeaCard.tsx` убраны `maxHeight: '70vh'`, `overflowY: 'auto'` и кастомные scrollbar-стили на `CardContent`. Раскрытая карточка теперь растёт на всю длину содержимого, выталкивая соседние сообщения (в том числе Markdown) вниз; единственный вертикальный скроллбар сессии живёт на `Paper`-ленте в `ChatPage`. Это устраняет конфликтную ситуацию, когда пользователь не мог листать ленту одним жестом, если на экране были одновременно карточка и обычные сообщения.

(г) **Flex-shrink сжатие карточки вместо переполнения.** MUI `Card` по умолчанию имеет `overflow: hidden` (для клиппинга border-radius), из-за чего в колоночном flex-контейнере её `min-height: auto` резолвится в `0`, и `flex-shrink: 1` сжимает карточку обратно в видимую область вместо переполнения — раскрытая карточка переставала выталкивать соседей. Решение — каждое сообщение (и `IdeaCard`, и `ChatMessage`) обёрнуто в `Box` c `flexShrink: 0` в `ChatPage`. Пустые состояния (плейсхолдеры «Describe your project idea…» и «No messages match your search») остаются вне этих обёрток, сохраняя свой `flex: 1` и вертикальное центрирование.

(д) **Model registry update.** Удалена модель `qwen/qwen3.6-27b` (Groq API возвращает 404 NOT_FOUND — модель больше не существует upstream). Введена верхнеуровневая константа `DEFAULT_MODEL = 'openai/gpt-oss-120b'` в `backend/src/config/aiProviders.ts`; `getDefaultModel()` теперь возвращает именно её, а не `providers.google.defaultModel`. В `frontend/src/types/chat.ts` массив `AVAILABLE_MODELS` переставлен: сначала три модели Groq (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`), затем четыре модели Google (`gemini-flash-latest`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash`). Первый элемент (`AVAILABLE_MODELS[0].value`) — стартовое значение `selectedModel` в `ChatPage`, поэтому UI-дефолт совпадает с бэкенд-дефолтом: `openai/gpt-oss-120b`.

**Этап 11 (Multi-LLM compare mode, v0.8.0):** реализован ROADMAP-этап 8 (режим соревнования моделей) как **чистый фронтенд-фан-аут**, за которым последовал file-size refactor. Backend **не менялся**.

(а) **Compare mode.** В шапке `ChatPage` появился `Switch` «Compare». При включении одиночный `Select` выбора модели заменяется на пару селекторов `Model A` / `Model B`. Одно сообщение пользователя запускает **два параллельных запроса** к существующему `POST /api/chat` (по одному на каждую выбранную модель) через `Promise.all` над двумя независимыми вызовами `streamChat()`. Каждый поток сохраняет свой `reader` и свою обработку `AbortError`, поэтому single-mode машинерия переиспользуется без изменений. 

- `UIMessage` получает два **опциональных** поля: `modelId?: string` (какая модель произвела ответ) и `comparePairId?: string` (группирует два ответа, относящихся к одному ходу пользователя). Оба опциональны — исторические сессии (без этих полей) восстанавливаются корректно.
- Создаются два assistant-плейсхолдера с общим `comparePairId`; каждый `onChunk` фильтрует свой плейсхолдер по `id`.
- Пары рендерятся через новый компонент `SplitView`: две равные колонки (`gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }`) на `md+`, вертикальный стек на `xs`. Над каждой стороной — `Chip` с названием модели (`getModelLabel`).
- Block-level diff вычисляется функцией `computePlanDiff()` в `frontend/src/utils/compareResponses.ts`, сравнивая блоки `summary`, `stack`, `sections`, `risks` двух распарсенных планов. При расхождении (или при различии `kind` / `answer.text`) над парой появляется `Alert` «Differs: …» с перечислением расходящихся блоков.
- Нормализация истории для API (`buildConversation`) учитывает режим: в compare-режиме каждая модель видит только свои прошлые assistant-ответы плюс все user-ходы; в single-режиме исторические compare-пары сворачиваются в один assistant-ответ (первый в паре).
- Конфигурация compare-режима (`compareMode`, `compareModelA`, `compareModelB`) живёт **только в памяти** и не персистится: это временный UI-выбор, а не пользовательское предпочтение.

(б) **File-size refactor.** После Этапа 11 файл `ChatPage.tsx` превысил 800 строк и был разделён на три файла по слоям:

- `frontend/src/pages/chatPageHelpers.ts` — чистые module-level хелперы (`generateId`, `getModelLabel`, `normalizeAssistantContentForHistory`, `buildConversation`, `groupIntoRows`, `computePairDiffLabel`), типы `RenderedMessage` / `RenderRow` и константы `DEFAULT_COMPARE_MODEL_A` / `DEFAULT_COMPARE_MODEL_B`. Никакого React, стейта и сайд-эффектов (кроме `generateId`, читающего часы и `Math.random`).
- `frontend/src/components/chat/MessageRows.tsx` — презентационные компоненты строк (`MessageSideContent`, `SingleMessageRow`, `ComparePairRow`). Они владеют визуальной структурой, но не стейтом: `isSearching`, `expandedIds` и `onToggleCard` передаются через props. Обёртка `flexShrink: 0` (контракт единого скроллбара v0.7.0) переехала внутрь этих компонентов.
- `frontend/src/pages/ChatPage.tsx` — оркестратор: состояние, эффекты, обработчики и layout-JSX. Диспетчер по `row.sides.length` выбирает `SingleMessageRow` vs `ComparePairRow`.

**Поведение при рефакторинге не изменилось.** Все хелперы перенесены байт-в-байт; `MessageSideContent` — это в точности бывший `renderSideContent` с тремя дополнительными props вместо замыкания. Обёртка `<Box sx={{ flexShrink: 0 }}>` переехала из JSX-цикла в `SingleMessageRow` / `ComparePairRow` — результирующий DOM идентичен.

(в) **Build fix (Switch onChange type).** После Этапа 11 `npm run build` падал с `TS2322` на Compare-`Switch`: `SwitchProps.onChange` в MUI v9 типизирован как `(event: React.ChangeEvent<HTMLInputElement>, checked: boolean) => void`, тогда как обработчик был типизирован как `(event: ReactMouseEvent<HTMLElement>, checked: boolean) => void` (унаследовано от более ранних MUI, где `Switch` пробрасывал `MouseEvent`). Фикс — замена типа события на `ChangeEvent<HTMLInputElement>` без каких-либо кастов. Строка `import type { MouseEvent as ReactMouseEvent } from 'react'` заменена на `import type { ChangeEvent } from 'react'`.

**v0.8.5 (OpenAI-compatible provider unification):** рефакторинг бэкенда без функциональных изменений пользовательского поведения. Файл `groqProvider.ts` переименован в `openaiCompatibleProvider.ts` и превращён в универсальный адаптер над OpenAI SDK для любого OpenAI-совместимого upstream. `ProviderConfig` получил обязательное поле `sdk: 'google-native' | 'openai-compatible'`; `aiService.ts` теперь диспетчит по `provider.sdk`, а не по `provider.name`. Все специфичные для провайдера данные (baseURL, имя env-переменной с ключом, имя провайдера для сообщения об ошибке) инжектятся через параметр `config: ProviderConfig` в вызов `openaiCompatibleProvider.streamChatCompletion(messages, model, config, signal)`. Клиент OpenAI SDK создаётся **лениво, при первом обращении**, и кэшируется в `Map<string, OpenAI>` по имени провайдера — отсутствие ключа для одного провайдера больше не валит сервер при старте. Retry-политика, `response_format: { type: 'json_object' }`, `maxRetries: 0` и abort-aware `sleep` полностью сохранены без изменений.

**Промежуточная ревизия (не в итоговом состоянии).** В процессе работы над v0.8.5 в проект пробовали добавить DeepSeek API как ещё один OpenAI-совместимый провайдер. Выяснилось, что у DeepSeek нет бесплатного тарифа (при попытке запроса API возвращает HTTP 402 `Insufficient Balance`), что нарушает правило бесплатной разработки проекта. Провайдер `deepseek` был удалён из `aiProviders.ts`, модели `deepseek-chat` / `deepseek-reasoner` — из `AVAILABLE_MODELS` во фронтенде, `DEEPSEEK_API_KEY` — из `.env.example` и из валидации в `server.ts`. **Универсальный файл-провайдер `openaiCompatibleProvider.ts` при этом сохранён** — он безвреден и полезен: любой будущий OpenAI-совместимый upstream (с бесплатным tier) подключается одной записью в `providers` без создания нового файла.

**Этап 12 (Metrics and quality assessment, v0.9.0):** реализован ROADMAP-этап 9. Один сквозной проход «провайдер → контроллер → сервис → UI» без изменения архитектуры, без новых эндпоинтов, без новых зависимостей и без новых переменных окружения.

(а) **Backend — типизированный стриминг (`StreamChunk`).** Провайдеры раньше возвращали `AsyncGenerator<string>`. Чтобы донести до контроллера финальную статистику токенов без side-channel (мутабельного объекта), генератор переведён на discriminated union `StreamChunk = { type: 'content'; text } | { type: 'usage'; usage: TokenUsage }`. `TokenUsage = { promptTokens; completionTokens; totalTokens }` — атомарная структура из трёх счётчиков, потому что все поддерживаемые провайдеры отдают их вместе. `StreamChunk` yield-ится 0+ раз для контента и максимум 1 раз для usage, строго после последнего content-чанка и только если стрим не был прерван abort-ом.

(б) **Backend — извлечение usage.** Google: нативный SDK прикрепляет `chunk.usageMetadata` (кумулятивные счётчики) к чанкам; последняя ненулевая snapshot отдаётся как `usage`-чанк. OpenAI-совместимые провайдеры: в запрос добавлен `stream_options: { include_usage: true }` — стандартная опция OpenAI API, которую Groq поддерживает; терминальный SSE-чанк приходит с пустым `choices` и заполненным `usage`. В обоих провайдерах введён guard `hasYielded`: retry запрещён после того, как хоть один токен ушёл клиенту (иначе односторонний поток продублирует префикс). Google-провайдер получил этот guard **впервые** в v0.9.0 (до этого abort во время стрима трактовался как чистое завершение без retry, но явного флага не было).

(в) **Backend — прокидка через `stripThinkBlocks`.** Фильтр `<think>` теперь работает с `StreamChunk`: контент проходит state-machine, usage-чанки пробрасываются без изменений (они всегда приходят последними, поэтому буфер уже пуст и состояние `inThink` безопасно). Логика обработки тегов и `partialTagSuffixLength` не менялась.

(г) **Backend — SSE-payload `{"usage":...}`.** `chatController.ts` пишет новый тип строки `data: {"usage":{"promptTokens":N,"completionTokens":M,"totalTokens":K}}\n\n` непосредственно перед `data: [DONE]\n\n`. Формат SSE остаётся обратно совместимым: старые клиенты игнорируют незнакомое поле. Ordering гарантирован: usage идёт один раз, после последнего content, перед `[DONE]`.

(д) **Frontend — `onUsage` в `streamChat`.** `services/api.ts` получил тип `TokenUsage` в колбэке `onUsage?: (usage: TokenUsage) => void` и функцию `parseUsagePayload`, валидирующую три числовых поля. Если провайдер не отдал usage (например, abort до терминального чанка), колбэк не вызывается и метрики остаются `undefined`. Порядок разбора: `content` → `usage` → `[DONE]`. AbortError-обработка не изменилась.

(е) **Frontend — `UIMessage` расширен.** Добавлены два **опциональных** поля: `metrics?: MessageMetrics` (latency в миллисекундах + три токен-счётчика) и `feedback?: MessageFeedback` (`'saved' | 'dismissed' | undefined`). Оба опциональны — старые записи в sessionStorage (без этих полей) валидируются и восстанавливаются как раньше; новые поля автоматически сериализуются `JSON.stringify` и сохраняются в `ai-chat-history`. Отдельного storage-ключа для метрик не вводится: они живут в том же сообщении.

(ж) **Frontend — замер latency.** В `handleSend` и в `runStream` (для compare-режима) вокруг вызова `streamChat()` обёрнут `performance.now()`: `startTime` фиксируется перед запросом, `latencyMs = Math.round(performance.now() - startTime)` — в `finally`. Usage захватывается через локальный holder-объект `{ usage: TokenUsage | undefined }`, чтобы TS control-flow narrowing не сужал тип переменной через callback-границу.

(з) **Frontend — `MessageMetricsBar` (NEW).** Компактная презентационная плашка под завершённым assistant-ответом: latency (`formatLatency` → `"123ms"` / `"1.23s"`), `totalTokens` (с tooltip про prompt/completion), две иконки-кнопки `CheckOutlined` (Save) / `CloseOutlined` (Dismiss). Повторный клик по активной кнопке снимает рейтинг (`onFeedback(undefined)`). Активная кнопка подсвечивается (`color="success"` / `color="error"`). `formatLatency` — новый хелпер в `chatPageHelpers.ts`. Плашка рендерится только при `message.role === 'assistant' && !message.isStreaming && metrics !== undefined`.

(и) **Frontend — `SessionDashboard` (NEW).** Агрегатная полоса над лентой: `Avg latency`, `Total tokens`, `Saved N (P%)`. Показывается только если есть хотя бы одно завершённое assistant-сообщение с метриками. Статистика вычисляется в `useMemo` в `ChatPage` и передаётся как `SessionStats` (`avgLatencyMs`, `totalTokens`, `savedCount`, `dismissedCount`, `ratedCount`).

(к) **Frontend — `handleMessageFeedback`.** Новый `useCallback` в `ChatPage`: `(id, feedback) => setMessages(prev => prev.map(m => m.id === id ? { ...m, feedback } : m))`. Прокинут через `SingleMessageRow` / `ComparePairRow` / `MessageSideContent` как prop `onFeedback`. Рейтинг автоматически персистится через существующий auto-save effect.

(л) **Backward compatibility.** SSE-формат остаётся обратно совместимым (новый необязательный payload). `sessionStorage.isUIMessage` type-guard не требует наличия `metrics` / `feedback` — старые записи проходят валидацию. Compare-режим работает без правок логики: каждая сторона пары независимо получает свой latency и свои токены, а `MessageMetricsBar` рендерится под каждой стороной.

**Этап 13 (Export to working artifacts, v0.10.0):** реализован ROADMAP-этап 10. Backend **не менялся**, новых npm-зависимостей и переменных окружения **нет**. Экспорт — чисто фронтендовая фича, использующая только браузерные API (`Blob`, `URL.createObjectURL`, `showSaveFilePicker`) и уже установленные MUI/иконки.

(а) **Адаптация к актуальной схеме.** ROADMAP-этап 10 формулировался до Этапа 4, когда в `ProjectPlan` были поля `entities[]` и `endpoints[]`. После Этапа 4 эти поля удалены; структура — дискриминированный union `plan`/`answer` с универсальными `sections[]` (table/list). Экспорт в SQL/OpenAPI реализован через **эвристику по заголовкам секций**: секции с ключевыми словами `data / entit / schema / model / database / db / table` трактуются как источник SQL; секции с ключевыми словами `api / endpoint / route / interface / http / rest` — как источник OpenAPI. Это **не воскрешает** удалённые legacy-поля и **не меняет** ни `ARCHITECT_SYSTEM_PROMPT`, ни `RESPONSE_SCHEMA`, ни `parseProjectResponse`.

(б) **`utils/exportFormats.ts` (NEW).** Чистый non-React модуль без сайд-эффектов и DOM-зависимостей. Экспортирует: `planToMarkdown(plan, level)`, `planToReadme(plan)`, `planToSql(plan)`, `planToOpenApi(plan)`, `planToMermaid(plan)`, `sessionToMarkdown(messages)`, `sessionToJson(messages)`, `findLastPlan(messages)`. Вспомогательные (не экспортируемые): `toIdentifier` (нормализация имён для SQL/Mermaid), `escapeMermaidLabel` (безопасные подписи узлов Mermaid), `titleMatches`, `looksLikeDataSection`, `looksLikeApiSection`. `sessionToMarkdown` включает метрики и feedback под ответами, если они есть (Stage 9-совместимость). `findLastPlan` сканирует `messages` с конца и возвращает первый успешно распарсенный `plan` (или `null`).

(в) **`utils/fileExport.ts` (NEW).** Обёртка над двумя путями сохранения файла. `supportsFileSystemAccess()` возвращает `true`, если доступен `window.showSaveFilePicker` (Chrome / Edge). `saveTextFile(filename, content, mimeType)` сначала пытается использовать File System Access API; при её отсутствии или ошибке (кроме отмены пользователем) падает в fallback — `Blob` + `<a download>` + `URL.createObjectURL` / `URL.revokeObjectURL`. **Отмена пользователем** (`AbortError` от нативного диалога) трактуется как тихий no-op: fallback не вызывается, ошибка никуда не пробрасывается. Локальные типы `FileSystemWritableFileStream` / `FileSystemFileHandle` / `SaveFilePickerOptions` / `WindowWithFileSystem` объявлены в этом же файле, чтобы избежать зависимостей от `@types/wicg-file-system-access`.

(г) **`components/chat/ExportMenu.tsx` (NEW).** Презентационный компонент: `IconButton` с иконкой `DownloadOutlined` + `Menu` с шестью `MenuItem`. Props: `{ messages: UIMessage[]; disabled?: boolean }`. Пункты «Session as Markdown» и «Session as JSON» активны при наличии хотя бы одного сообщения; пункты «Last plan as ...» (README.md / schema.sql / openapi.yaml / Mermaid diagram) дополнительно требуют успешно распарсенного `plan` в сессии (`findLastPlan(messages) !== null`). Файлы называются: `ai-project-architect-session-<timestamp>.md` / `.json` для сессии; фиксированные `README.md` / `schema.sql` / `openapi.yaml` / `architecture.mmd` для плана. Ошибки сохранения логируются в `console.error` и **не** попадают в `ErrorSnackbar` — провал экспорта не является ошибкой чата.

(д) **`ChatPage.tsx` (MODIFIED).** Импортирован `ExportMenu`; в шапке между одиночным/парным селектором модели и `TuneIcon` рендерится `<ExportMenu messages={messages} disabled={isStreaming} />`. Логика `handleSend`, метрик, feedback, compare-режима, parse-cache и auto-save в `sessionStorage` **не менялась**. Порядок в шапке: Search → Expand/Collapse all → Compare Switch → Model selector(s) → ExportMenu → TuneIcon → Clear history.

(е) **Backward compatibility.** Изменение аддитивное: `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `sessionStorage.isUIMessage`, `services/api.ts`, `MessageRows.tsx`, `MessageMetricsBar.tsx`, `SessionDashboard.tsx`, backend — не менялись. Экспорт не пишет в storage и не влияет на persisted state.

**Этап 14 (UX infrastructure, v0.11.0):** реализован ROADMAP-этап 11 (UX-инфраструктура) за один сквозной фронтенд-проход. Backend **не менялся**, новых npm-зависимостей и переменных окружения **нет**. Изменения касаются только композиции shell'а приложения и добавления нескольких переиспользуемых компонентов. Никакая существующая логика чата (стриминг, метрики, экспорт, compare-режим, промпты, storage) не переписывалась.

(а) **`hooks/useBackendHealth.ts` (NEW).** Хук холодного старта бэкенда. Один `GET ${BASE_URL}/api/health` с `AbortController` и таймаутом 3 с; при неуспехе (`!response.ok`, network error, timeout) повтор через 2 с. Параллельно `setInterval` тикает `elapsedSeconds` каждые 250 мс, чтобы `WakeUpScreen` показывал плавный счётчик. `BASE_URL` вычисляется по той же логике, что и в `services/api.ts` (`import.meta.env.VITE_API_URL` с обрезкой хвостовых слэшей), поэтому в dev запрос идёт через Vite-прокси, а в prod — на полный URL Render. Хук самоостанавливается после `isBackendReady === true`; все таймеры корректно чистятся в `cleanup`.

(б) **`components/common/WakeUpScreen.tsx` (NEW).** Экран ожидания холодного старта. Indeterminate `LinearProgress` + подпись «Waking up the backend…» + счётчик `Waiting: Ns`. Рендерится `AppShell`'ом вместо роутера, пока `useBackendHealth().isBackendReady === false`.

(в) **`components/common/LoadingSpinner.tsx` (NEW).** Переиспользуемый `CircularProgress`-атом. `fullScreen`-режим центрирует спиннер во flex-контейнере высотой в родителя (пригодится как Suspense-fallback для `React.lazy` на Этапе 15). Опциональная подпись через prop `label`.

(г) **`components/common/ErrorBoundary.tsx` (NEW).** Классовый React error boundary. Оборачивает `BrowserRouter` в `App.tsx` — любые ошибки рендера в дереве превращаются в friendly `Paper`-карточку с сообщением и кнопкой «Reload». Ошибка и stack логируются в `console.error` через `componentDidCatch`. Fallback намеренно не использует router-контекст, чтобы boundary можно было размещать над `BrowserRouter` без опасений.

(д) **`components/common/GlobalNavBar.tsx` (NEW).** Минимальная верхняя навигация. Слева — бренд «AI Project Architect», справа — `IconButton` со ссылкой на GitHub (открывается в новой вкладке через `target="_blank"` + `rel="noopener noreferrer"`). Переключатель языка **намеренно не добавлен** — он появится на Этапе 16 (i18n) вместе с `LanguageContext`. Панель — `Box component="header"` с `borderBottom: 1` и `flexShrink: 0`, чтобы не сжиматься в колоночном flex-shell'е.

(е) **`styles/scrollbar.ts` (NEW).** Экспортирует `globalScrollbarStyles` — plain-объект с `::-webkit-scrollbar` / `track` / `thumb` / `thumb:hover`. Инжектится вторым элементом массива `GlobalStyles.styles` в `App.tsx`. Firefox сохраняет нативный скроллбар (сознательно: избегаем зависимости от `scrollbar-width`-типизации). Стили применяются глобально (`*::-webkit-scrollbar`), поэтому `Paper`-лента `ChatPage` получает их без локальных правок.

(ж) **`App.tsx` (MODIFIED).** Топ-уровень теперь тонкая обёртка провайдеров: `ThemeProvider → CssBaseline → GlobalStyles (base + scrollbar) → ErrorBoundary → BrowserRouter → AppShell`. `AppShell` — новый внутренний компонент, который вызывает `useBackendHealth()` и строит layout-frame: `Box` (100% height, колоночный flex) → `GlobalNavBar` → `Box component="main"` (`flex: 1, minHeight: 0`). Внутри `main`: пока `!isBackendReady` — `<WakeUpScreen elapsedSeconds={…} />`, иначе — `<Routes>` с маршрутами `/ → ChatPage` и `* → Navigate to "/"`. Разделение `App` / `AppShell` сделано, чтобы держать компонент с хуком внутри `ErrorBoundary`, и чтобы тема/роутер/глобальные стили не зависели от состояния health-check.

(з) **`ChatPage.tsx` (MODIFIED — одна строка).** `Container maxWidth="md"` в шапке страницы сменил `height: '100vh'` на `height: '100%'`: страница теперь живёт внутри `main`-фрейма `AppShell` (под `GlobalNavBar`), и `100vh` дал бы переполнение вьюпорта на высоту навбара. Вся остальная логика `ChatPage` (стриминг, метрики, feedback, compare, parse-cache, `handleSend`, `handleConfirmClear`, `handleApplyPrompt`, автосейв) — байт-в-байт без изменений.

(и) **Backward compatibility.** Изменение аддитивное: `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage.isUIMessage`, `services/api.ts`, `MessageRows.tsx`, `MessageMetricsBar.tsx`, `SessionDashboard.tsx`, `ExportMenu.tsx`, backend — не менялись. Никаких изменений в persisted state (sessionStorage / localStorage) нет.

**Этап 15 (Final polish and adaptivity, v0.12.0):** реализована первая часть ROADMAP-этапа 13 (Final polish and adaptivity). ROADMAP-этап 12 (i18n) **сознательно пропущен** — переводы рациональнее делать в самом конце разработки, когда весь UI устоялся, а также отложены публичный `README.md`, файлы сообщества и `.github/ISSUE_TEMPLATE/` (см. пункт (е) ниже). Backend **не менялся**, новых npm-зависимостей и переменных окружения **нет**. Изменения касаются только оптимизации ре-рендеров презентационного слоя, ленивой загрузки страницы и адаптивной кнопки отправки.

(а) **`ChatInput.tsx` (MODIFIED).** Кнопка отправки стала адаптивной: на `xs` (мобильные) рендерится компактный `IconButton` с `SendIcon` и `aria-label="Send message"`; на `sm+` — полноразмерная `Button variant="contained" color="primary"` с `startIcon={<SendIcon />}` и подписью «Send». Оба контрола используют один и тот же `handleSend` и один и тот же флаг `canSend`, скрывая друг друга через `sx={{ display: { xs: 'inline-flex', sm: 'none' } }}` / `sx={{ display: { xs: 'none', sm: 'inline-flex' } }}`. Поведение `Enter` (send) / `Shift+Enter` (newline), очистка поля после отправки, `minRows={1}` / `maxRows={6}` многострочного `TextField` — без изменений. Это закрывает ROADMAP-пункт «Adaptivity ChatInput (кнопка отправки превращается в иконку на мобильных)».

(б) **`SplitView.tsx` (MODIFIED).** Компонент обёрнут в `React.memo` через `memo(function SplitView(...))` с сохранением `export default`. Адаптивность (`gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }`) уже была реализована в v0.8.0 и не менялась. `memo` добавлен только для оптимизации: пока `left` / `right` (ReactNode от мемоизированного родителя `ComparePairRow`) не изменились по ссылке, компонент пропускает повторный рендер. Контракт «не устанавливать `maxHeight` / `overflow` на детей» сохранён.

(в) **`MessageRows.tsx` (MODIFIED).** Все три презентационных компонента (`MessageSideContent`, `SingleMessageRow`, `ComparePairRow`) обёрнуты в `React.memo` через `memo(function ComponentName(...))` с сохранением named export (`export const MessageSideContent = memo(...)` и т.д.). Модуль не владеет стейтом — весь стейт (`isSearching`, `expandedIds`, `onToggleCard`, `onFeedback`) приходит через props из `ChatPage`. `ChatPage` мемоизирует `renderedMessages` через `useMemo([messages])` и создаёт строки через `groupIntoRows`, поэтому ссылки на `RenderedMessage` меняются только при реальном изменении `messages`. `memo` на презентационных компонентах гарантированно пропускает ре-рендеры, вызванные несвязанным состоянием (поиск, раскрытие другой карточки, snackbar, диалоги). Обёртка `Box sx={{ flexShrink: 0 }}` (контракт единого скроллбара v0.7.0), диспетчер по `parsed.kind` (`plan` / `answer` / `null`), рендер `MessageMetricsBar` под завершённым ответом с метриками, prop `onFeedback` — без изменений.

(г) **`App.tsx` (MODIFIED).** `ChatPage` переведён на `React.lazy(() => import('./pages/ChatPage'))` через `const ChatPage = lazy(...)`. `<Routes>` обёрнут в `<Suspense fallback={<LoadingSpinner fullScreen label="Loading chat..." />}>`. Health gate (`useBackendHealth`) остаётся **над** `Suspense`: пока `isBackendReady === false`, всё ещё рендерится `WakeUpScreen`; после готовности бэкенда `Suspense` показывает `LoadingSpinner`, пока грузится чанк `ChatPage`. Структура `App` / `AppShell`, `ErrorBoundary` над `BrowserRouter`, `GlobalNavBar`, `globalStyles` (base resets + `globalScrollbarStyles`), dark theme, `height: '100%'` у `ChatPage`-`Container` — без изменений. Это закрывает ROADMAP-пункт «React.lazy + Suspense for ChatPage» и создаёт единый паттерн загрузки для будущих ленивых страниц.

(д) **Backward compatibility.** Изменение аддитивное: `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage.isUIMessage`, `services/api.ts`, `MessageMetricsBar.tsx`, `SessionDashboard.tsx`, `ExportMenu.tsx`, `IdeaCard.tsx`, `ChatMessage.tsx`, `MarkdownContent.tsx`, `SystemPromptViewer.tsx`, `WakeUpScreen.tsx`, `ErrorBoundary.tsx`, `GlobalNavBar.tsx`, `LoadingSpinner.tsx`, `useBackendHealth.ts`, `styles/scrollbar.ts`, `constants/`, `types/chat.ts`, `utils/`, backend — не менялись. Никаких изменений в persisted state (sessionStorage / localStorage) нет.

(е) **Что сознательно не реализовано в v0.12.0 (отложено на финальный релиз).** ROADMAP-этап 12 (i18n: `LanguageContext.tsx`, `translations/en.json` + `ru.json`, кнопка переключения языка EN/RU в `GlobalNavBar`, сохранение выбранного языка в `localStorage`, опционально `es.json` / `fr.json` / `de.json` / `zh.json`) — пропущен, так как переводы рациональнее делать после стабилизации всего UI. Публичный `README.md` с описанием проекта, скриншотами и демо-ссылкой, файлы сообщества (`LICENSE` MIT, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`) и `.github/ISSUE_TEMPLATE/` (bug / feature / task / config) — отложены, так как они относятся к презентационному слою финального релиза.
```
AI-Project-Architect/                    # корень репозитория
├── backend/                             # серверная часть (v0.9.0: StreamChunk, usage extraction;
│   │                                    # v0.12.1: health-эндпоинт выше rateLimiter, всегда 200 + CORS;
│   │                                    # v0.15.0: OpenRouter + динамический whitelist free-моделей;
│   │                                    # v0.15.3: per-client-IP quota (utils/clientIp.ts) +
│   │                                    # trust proxy = 2 + /api/quota через getClientIp;
│   │                                    # v0.15.2 (diag): DEBUG_QUOTA логи в modelQuotaLimiter)
│   ├── .env                             # переменные окружения (не в Git)
│   ├── .env.example                     # шаблон переменных (+ DEBUG_QUOTA, TRUSTED_PROXY_HOPS)
│   ├── .gitignore                       # исключает node_modules, dist, .env
│   ├── package.json                     # зависимости и скрипты
│   ├── tsconfig.json                    # настройки TypeScript (CommonJS)
│   └── src/
│       ├── server.ts                    # точка входа (Express, CORS, helmet, rate-limit);
│       │                                # v0.12.1: /api/health поднят выше express.json и
│       │                                # rateLimiter, обёрнут в try/catch, всегда 200 + CORS;
│       │                                # v0.15.0: монтирует /api/models/modelRoutes,
│       │                                # /api/quota расширен динамическими OpenRouter-моделями,
│       │                                # warm-up fetch OpenRouter whitelist на старте;
│       │                                # v0.15.3: app.set('trust proxy', 2);
│       │                                # /api/quota строит ключи через getClientIp(req)
│       ├── config/
│       │   ├── rateLimits.ts            # единый источник правды по окнам/лимитам + флаг STRICT_LIMITS_ENABLED;
│       │   │                            # v0.15.0: OPENROUTER_FREE_LIMIT + getModelLimitRule(model)
│       │   └── aiProviders.ts           # реестр провайдеров (Google, Groq, OpenRouter), выбор по модели,
│       │                                # ProviderSdk ('google-native' | 'openai-compatible'),
│       │                                # верхнеуровневый DEFAULT_MODEL = openai/gpt-oss-120b;
│       │                                # v0.15.0: optional defaultHeaders + extraBodyParams в ProviderConfig,
│       │                                # openrouter запись с пустым models[] и
│       │                                # getProviderForModel() с :free-эвристикой
│       ├── controllers/
│       │   └── chatController.ts        # SSE-обработчик чата (+ AbortController, + usage payload)
│       ├── routes/
│       │   ├── chatRoutes.ts            # POST /api/chat
│       │   └── modelRoutes.ts           # NEW (v0.15.0): GET /api/models/openrouter-free
│       ├── middleware/
│       │   ├── modelQuotaLimiter.ts     # двухслойная проверка; v0.15.0: резолвит правило через
│       │   │                            # getModelLimitRule(model) вместо прямого lookup;
│       │   │                            # v0.15.2 (diag): DEBUG_QUOTA логи (pid/rawIp/clientIp/xff/keys/remaining);
│       │   │                            # v0.15.3: per-IP ключи через getClientIp(req), не req.ip
│       │   ├── errorHandler.ts          # глобальный обработчик ошибок (ApiResponse)
│       │   └── rateLimiter.ts           # общий + auth + burst / sustained / daily / global лимиты
│       ├── services/
│       │   ├── aiService.ts             # единый AI-сервис: выбор провайдера по sdk + stripThinkBlocks
│       │   ├── openrouterModels.ts      # NEW (v0.15.0): динамический кэш (6h TTL) списка free-моделей
│       │   │                            # OpenRouter с фильтром по :free + structured_outputs;
│       │   │                            # FALLBACK_MODELS для cold-start / upstream failure
│       │   └── providers/
│       │       ├── googleProvider.ts    # нативный клиент @google/genai + responseSchema + retry
│       │       │                        # + usageMetadata extraction + hasYielded guard
│       │       └── openaiCompatibleProvider.ts  # универсальный адаптер над OpenAI SDK
│       │                                        # для любого OpenAI-совместимого провайдера
│       │                                        # + stream_options.include_usage + usage extraction;
│       │                                        # v0.15.0: пробрасывает defaultHeaders / extra_body
│       ├── types/
│       │   └── chat.ts                  # ChatMessage, ChatRequest, TokenUsage, StreamChunk
│       └── utils/
│           ├── clientIp.ts              # NEW (v0.15.3): getClientIp(req) — стабильный IP из XFF-цепочки
│           │                            # (TRUSTED_PROXY_HOPS, default 2); isPrivateAddress() hint
│           ├── quotaStore.ts            # in-memory per-key bucket store
│           ├── aiError.ts               # классификатор upstream-ошибок + класс AIProviderError
│           ├── asyncHandler.ts          # перехватчик асинхронных ошибок
│           └── stripThinkBlocks.ts      # потоковый фильтр <think>...</think>
│                                        # (content фильтруется, usage pass-through)
│
└── frontend/                            # клиентская часть (v0.12.1+: diff mode как режим,
    │                                    # selection mode export, Save/Dismiss и "Differs:" удалены;
    │                                    # v0.15.0: динамический OpenRouter whitelist через modelRegistry;
    │                                    # v0.16.0: ChatPage — статический импорт, не lazy)
    ├── .env                             # VITE_API_URL (не в Git)
    ├── .env.example                     # шаблон
    ├── .gitignore
    ├── package.json
    ├── tsconfig.json                    # корневой (references)
    ├── tsconfig.app.json                # настройки для src/
    ├── tsconfig.node.json               # настройки для vite.config.ts
    ├── vite.config.ts                   # прокси /api → localhost:3000 (+ увеличенные таймауты);
    │                                    # v0.16.0: resolve.alias для react/react-dom (anchored regex),
    │                                    # resolve.dedupe (второй слой), optimizeDeps.include для React
    ├── vercel.json                      # rewrites для SPA-роутинга
    ├── eslint.config.js
    ├── index.html                       # v0.16.0: <meta name="google" content="notranslate" />
    └── src/
        ├── App.tsx                      # корневой компонент: ThemeProvider + GlobalStyles
        │                                # (+ scrollbar) + ErrorBoundary + BrowserRouter → AppShell
        │                                # v0.11.0: AppShell (health gate + GlobalNavBar + main-frame)
        │                                # v0.12.0: ChatPage через React.lazy + Suspense
        │                                # v0.16.0: ChatPage через СТАТИЧЕСКИЙ импорт;
        │                                # lazy / Suspense / LoadingSpinner убраны из shell
        ├── main.tsx                     # точка входа; v0.16.0: идемпотентный defensive-patch
        │                                # Node.prototype.removeChild (guard `__removeChildPatchedByApp__`)
        ├── constants/
        │   ├── systemPrompt.ts          # ARCHITECT_SYSTEM_PROMPT (двухрежимный JSON-промпт, сжатые лимиты)
        │   └── promptTemplates.ts       # PROMPT_TEMPLATES (universal/web/mobile/ml/pet)
        ├── types/
        │   └── chat.ts                  # UIMessage (+ modelId, comparePairId, metrics, feedback),
        │                                # ChatApiMessage, ChatRequest, ApiResponse, TokenUsage,
        │                                # MessageMetrics, MessageFeedback, AvailableModel,
        │                                # AVAILABLE_MODELS (v0.15.0: только статические Groq + Google),
        │                                # ProjectPlan/ProjectSection/ProjectResponse;
        │                                # MessageFeedback / feedback оставлены только для
        │                                # backward compatibility (UI их больше не создаёт)
        ├── services/
        │   └── api.ts                   # streamChat() через fetch + ReadableStream (SSE)
        │                                # (+ AbortError handling, + onUsage callback, + onQuota)
        ├── translations/
        │   ├── en.json
        │   ├── de.json
        │   ├── es.json
        │   ├── fr.json
        │   ├── zh-CH.json
        │   ├── index.ts
        │   └── ru.json
        ├── hooks/
        │   ├── useExpandedLabelWidth.ts
        │   ├── useQuotaStatus.ts
        │   ├── useScrolledUp.ts         # Соответствует стилю useScrollSpy / useBackendHealth
        │   ├── useScrollSpy.ts          # по образцу useBackendHealth: лёгкий, самоостанавливающийся, без побочных стейтов вне хука.
        │   ├── useSpeechRecognition.ts
        │   ├── useOpenRouterModels.ts   # NEW (v0.15.0): fetches /api/models/openrouter-free, registers
        │   │                            # результат в utils/modelRegistry; на ошибке UI остаётся
        │   │                            # со статическими Groq + Google
        │   └── useBackendHealth.ts      # v0.11.0: polls /api/health until backend is ready;
        │                                # returns { isBackendReady, elapsedSeconds }
        ├── components/
        │   ├── common/
        │   │   ├── LanguageSwitcher.tsx
        │   │   ├── AnimatedBackground.css 
        │   │   ├── AnimatedBackground.tsx
        │   │   ├── ErrorSnackbar.tsx    # уведомления об ошибках стриминга
        │   │   ├── ErrorBoundary.tsx    # v0.11.0: global rendering error boundary
        │   │   ├── GlobalNavBar.tsx     # v0.11.0: minimal top bar (brand + GitHub link)
        │   │   ├── LoadingSpinner.tsx   # v0.11.0: reusable spinner (inline / fullScreen);
        │   │   │                        # v0.12.0: использовался как Suspense fallback в App.tsx;
        │   │   │                        # v0.16.0: больше не импортируется из App.tsx
        │   │   └── WakeUpScreen.tsx     # v0.11.0: cold-start screen (progress + seconds)
        │   └── chat/                    # UI чата
        │       ├── ModelProviderIcon.tsx
        │       ├── SearchMatchBar.tsx   # Fixed-rail слева от ChatNavRail, lg+; per-anchor match count
        │       ├── SearchInput.tsx      # извлечённый из ChatPage TextField + counter x / y + prev/next IconButton
        │       ├── HighlightedText.tsx
        │       ├── ModelQuotaBadge.tsx  # v0.15.0: автоматически покрывает OpenRouter-модели
        │       │                        # через /api/quota без отдельного UI-элемента;
        │       │                        # v0.15.3: корректность цифр обеспечена server-side fix
        │       ├── RangeFilterControl.tsx        # label + два числовых `TextField` (Min / Max) + гистограмма (20 бакетов) + MUI range `Slider` с двумя thumb'ами + `valueLabelDisplay="auto"`
        │       ├── MermaidViewerDialog.tsx       # модалка для просмотра диаграммы
        │       ├── MermaidDiagram       # ленивая загрузка mermaid через динамический import(), безопасный рендер SVG из planToMermaid-строки
        │       ├── ScrollToBottomButton.tsx      # презентационный компонент, не владеет состоянием — как WakeUpScreen
        │       ├── ChatNavRail.tsx      # презентационный, React.memo, живёт вне Paper-ленты, position: fixed справа
        │       ├── ImportMenu.tsx
        │       ├── FilterSidebar.tsx    # презентационный Drawer
        │       ├── ChatMessage.tsx      # рендер сообщения (memo), Markdown для assistant
        │       ├── ChatInput.tsx        # ввод с Enter / Shift+Enter;
        │       │                        # v0.12.0: адаптивная кнопка (иконка на xs, "Send" на sm+)
        │       ├── MarkdownContent.tsx  # Markdown-рендер (react-markdown + remark-gfm)
        │       ├── IdeaCard.tsx         # сворачиваемая карточка плана (Summary/Stack/Sections/Risks),
        │       │                        # без внутреннего скролла (единый скроллбар — на ленте)
        │       ├── DiffPlanCard.tsx     # diff-aware рендер плана для режима Diff mode;
        │       │                        # per-item подсветка (unique / different / shared)
        │       ├── PairDiffPanel.tsx    # таблица статистики расхождений
        │       │                        # (Characters / Output tokens / Latency / Throughput + Delta)
        │       ├── SystemPromptViewer.tsx # модалка просмотра/редактирования промпта
        │       ├── SplitView.tsx        # 2-колоночный grid-layout для compare-пар;
        │       │                        # v0.12.0: обёрнут в React.memo
        │       ├── MessageMetricsBar.tsx  # latency + tokens под завершённым ответом
        │       ├── SessionDashboard.tsx   # агрегатные метрики сессии (Avg latency, Total tokens)
        │       ├── ExportMenu.tsx       # кнопка + меню экспорта; варианты 'icon' | 'button'
        │       │                        # + onExported + onAfterExport
        │       └── MessageRows.tsx      # SingleMessageRow, ComparePairRow, MessageSideContent —
        │                                # презентационные компоненты ленты; v0.12.0: React.memo
        ├── context/
        │   └── LanguageContext.tsx
        ├── utils/
        │   ├── sessionDashboardStorage.ts
        │   ├── leftToolbarStorage.ts
        │   ├── planLocalization.ts
        │   ├── backgroundAnimation.ts
        │   ├── rehypeSearchHighlight.ts # rehype-плагин для react-markdown (через unist-util-visit)
        │   ├── searchHighlight.ts
        │   ├── clipboard.ts             # чистая утилита, изолирована от React/DOM
        │   ├── chatNavigation.ts        # зеркало по слою с chatFilters.ts: без React, без DOM, без сайд-эффектов.
        │   ├── errorMessages.ts         # чистая функция formatErrorMessage
        │   ├── fileImport.ts            # точное зеркало fileExport.ts по слою и философии
        │   ├── importFormats.ts         # чистый non-React модуль — зеркало exportFormats.ts по слою
        │   ├── chatFilters.ts           # чистая логика (turn'ы, матчинг, маппинг messageId → turnId)
        │   ├── preferences.ts
        │   ├── modelRegistry.ts         # NEW (v0.15.0): module-level registry статических +
        │   │                            # динамических моделей; registerDynamicModels / getModelLabel /
        │   │                            # getAllModels / subscribe (для useSyncExternalStore)
        │   ├── parseProjectPlan.ts      # parseProjectResponse(): извлечение и валидация JSON-ответа
        │   ├── sessionStorage.ts        # saveHistory/loadHistory/clearHistory (ключ ai-chat-history)
        │   ├── promptStorage.ts         # savePromptSettings/loadPromptSettings (ключ ai-prompt-settings)
        │   ├── diffHighlights.ts        # computePlanHighlights (per-item status map для DiffPlanCard)
        │   │                            # и computeSideStats (charCount, tokens, latency, throughput)
        │   ├── exportFormats.ts         # чистые форматтеры экспорта
        │   │                            # (planToMarkdown/planToReadme/planToMermaid/
        │   │                            #  sessionToMarkdown/sessionToJson/findLastPlan)
        │   └── fileExport.ts            # saveTextFile() — File System Access API
        │                                # + fallback на Blob-скачивание, тихий no-op при cancel
        ├── styles/
        │   ├── glass.ts                 # оформление стеклянного интерфейса
        │   └── scrollbar.ts             # v0.11.0: globalScrollbarStyles — единый стиль
        │                                # скроллбаров через GlobalStyles (без Firefox-override)
        └── pages/
            ├── chatPageHelpers.ts       # pure helpers + types + constants;
            │                            # v0.15.0: getModelLabel делегирует в utils/modelRegistry,
            │                            # AVAILABLE_MODELS остаётся только для DEFAULT_COMPARE_*
            └── ChatPage.tsx             # orchestrator (state, effects, handlers, layout JSX);
                                         # v0.15.0: useOpenRouterModels() + getAllModels() для
                                         # трёх селекторов модели (single + Compare A/B);
                                         # v0.16.0: сам файл не менялся, но теперь импортируется
                                         # статически (без lazy-чанка)
```
### 2.2. Описание модулей

- **Backend** *(v0.8.5: рефакторинг провайдеров; v0.9.0: StreamChunk + usage extraction; v0.15.3: per-client-IP quota через utils/clientIp.ts + trust proxy = 2)*
	- `server.ts` — инициализирует Express-приложение: подключает helmet, cors (строго на FRONTEND_URL), express.json (лимит 1 МБ), глобальный rateLimiter. Определяет /api/health (для Cron-Job.org и пробуждения Render). Проверяет наличие хотя бы одного API-ключа (`GOOGLE_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY`). Монтирует /api/chat, /api/quota, /api/models. Подключает глобальный errorHandler. **Первой строкой импортирует `'dotenv/config'`.** **v0.13.0:** добавлен `/api/quota`. **v0.15.0:** warm-up fetch OpenRouter whitelist в `app.listen` callback. **v0.15.3:** `app.set('trust proxy', 2)` вместо `1` (production path: `client → Cloudflare edge → Render edge → app`); `/api/quota` строит per-IP ключи через `getClientIp(req)` из `utils/clientIp.ts`, а не через `req.ip`, чтобы бейдж совпадал с реальными счётчиками `modelQuotaPeek` / `modelQuotaConsume`.
	- `middleware/modelQuotaLimiter.ts` — двухфазная проверка free-tier квоты: `modelQuotaPeek` (read-only, идёт первым в цепочке /api/chat) и `modelQuotaConsume` (мутирующий, идёт последним). **v0.15.0:** резолвит правило через `getModelLimitRule(model)` вместо прямого lookup, чтобы OpenRouter `:free` модели получали `OPENROUTER_FREE_LIMIT` без правки `MODEL_LIMITS`. **v0.15.2 (diag):** опциональные структурные логи `[quota]` при `DEBUG_QUOTA=true` (JSON-строка на каждый peek/consume: `pid`, `rawIp`, `clientIp`, `clientIpLooksPrivate`, `xff`, `model`, `ipKey`, `globalKey`, `ipRemaining`, `globalRemaining`, `note`). При выключенном флаге — no-op, поведение не меняется. **v0.15.3:** per-IP ключи строятся через `getClientIp(req)` (стабильный client IP из XFF), не через `req.ip` (Render-internal 10.x.x.x, менялся на каждом запросе). Global-ключи `global:${model}` не изменились. Коды ответов (`MODEL_QUOTA_EXCEEDED` / `QUOTA_EXCEEDED`), `res.locals.quota` payload, retry/abort-семантика — без изменений.
	- `utils/clientIp.ts` — **NEW (v0.16.0).** Экспортирует `getClientIp(req: Request): string` — резолвит стабильный client IP из цепочки `X-Forwarded-For`, отсчитывая `TRUSTED_PROXY_HOPS` (default `2` = Render edge + Cloudflare edge) записей справа, что защищает от спуфинга левых префиксов XFF; fallback на `req.ip` при коротком XFF. Также `isPrivateAddress(address: string): boolean` — hint для диагностического лога (`clientIpLooksPrivate`), в решениях не используется. Параметр `TRUSTED_PROXY_HOPS` читается из `process.env` (default `2`; `0` полностью отключает XFF-резолвинг). Чистый модуль без сайд-эффектов.
	- `config/aiProviders.ts` — реестр поддерживаемых провайдеров. Каждый провайдер описывается `ProviderConfig` (`name`, `sdk`, `baseURL`, `apiKeyEnvVar`, `defaultModel`, `models[]`). `sdk: ProviderSdk` (`'google-native' | 'openai-compatible'`) — источник правды для диспетчеризации в `aiService.ts`. Google помечен `sdk: 'google-native'`, Groq — `sdk: 'openai-compatible'`. Экспортирует `getProviderForModel(model)` (строгая проверка: бросает `Error` с перечнем доступных моделей при неизвестной модели), `getProviderByName(name)` и `getDefaultModel()`. Верхнеуровневая константа `DEFAULT_MODEL = 'openai/gpt-oss-120b'`; `getDefaultModel()` возвращает её, а не `providers.google.defaultModel`. Модель `qwen/qwen3.6-27b` удалена из `groq.models`. Устаревшие `gemini-2.5-flash` (404) и `gemini-3.7-flash` (503) отсутствуют в реестре. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `services/providers/googleProvider.ts` — нативный SDK `@google/genai`. Клиент создаётся через `new GoogleGenAI({ apiKey })`. Функция `toGeminiContents(messages)` конвертирует `ChatMessage[]` в формат Gemini: системные сообщения извлекаются в `systemInstruction`, остальные мапятся в `contents` с ролями `user`/`model`. Экспортирует асинхронный генератор `streamChatCompletion(messages, model, signal?)`, использующий `ai.models.generateContentStream` с `config`: `systemInstruction`, `temperature: 0.7`, `maxOutputTokens: 8192`, `responseMimeType: 'application/json'` и **`responseSchema: RESPONSE_SCHEMA`**. Схема описана через `Type` (`Type.OBJECT`, `Type.ARRAY`, `Type.STRING`) и зеркалит контракт `ProjectResponse` — все top-level поля помечены `required`, а их `description` явно указывают, что возвращать в «чужом» режиме. **Retry-политика:** ровно **1 контролируемый retry** при `429 / 500 / 502 / 503 / 504`, задержка **10 секунд**. Не-retryable ошибки (400, 401, 403, 404) падают сразу. Функция `sleep(ms, signal)` — abort-aware. Все ошибки оборачиваются в `Google AI service error: ...`. **v0.9.0:** возвращаемый тип изменён с `AsyncGenerator<string>` на **`AsyncGenerator<StreamChunk>`** — генератор теперь yield-ит `{ type: 'content'; text }` вместо голых строк. Добавлен **`hasYielded` guard** (retry запрещён после первого отправленного токена). Извлекается `chunk.usageMetadata` (кумулятивные `promptTokenCount` / `candidatesTokenCount` / `totalTokenCount`); последняя ненулевая snapshot yield-ится как `{ type: 'usage'; usage }` **после** последнего content-чанка и только если `!signal?.aborted`. Retry-политика и abort-логика сохранены байт-в-байт; изменились только форма yield-а и добавленный usage-блок. **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `services/providers/openaiCompatibleProvider.ts` — универсальный адаптер над OpenAI SDK для любого OpenAI-совместимого upstream. Все специфичные для провайдера данные инжектятся через параметр `config: ProviderConfig`. Клиент OpenAI SDK создаётся **лениво** и кэшируется в `Map<string, OpenAI>`. `maxRetries: 0`. `temperature: 0.7`, `max_tokens: 8192`, **`response_format: { type: 'json_object' }`**, **`stream_options: { include_usage: true }`** (v0.9.0). **Retry-политика:** `MAX_RETRIES = 2`, задержка **2 секунды**, abort-aware `sleep`. `isRetryableError` покрывает `json_validate_failed` / вложенный `status_code 400` / `429/500/502/503/504` / строку `"Failed to generate JSON"`. Guard `hasYielded` запрещает retry после первого yield-а. Ошибки оборачиваются в `` `${config.name} AI service error: ...` ``. **v0.9.0:** возвращаемый тип изменён с `AsyncGenerator<string>` на **`AsyncGenerator<StreamChunk>`**; вместо `yield content` теперь `yield { type: 'content', text: content }`. Извлекается `chunk.usage` (стандартный OpenAI SDK-объект `prompt_tokens` / `completion_tokens` / `total_tokens`) и yield-ится как `{ type: 'usage'; usage }` после последнего content-чанка. Retry-политика, JSON-режим и abort-логика сохранены без изменений. **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `services/aiService.ts` — единая точка входа для стриминга. Определяет провайдера по модели через `getProviderForModel`, делегирует вызов соответствующему провайдеру (пробрасывая `AbortSignal`) и оборачивает результат в `stripThinkBlocks`. Диспетчеризация по `provider.sdk`: `'google-native'` → `googleProvider`, `'openai-compatible'` → `openaiCompatibleProvider` (с передачей самого `ProviderConfig` третьим аргументом). **v0.9.0:** тип возврата изменён с `AsyncGenerator<string>` на `AsyncGenerator<StreamChunk>` — теперь сервис пробрасывает типизированный discriminated union наружу, а `stripThinkBlocks` также работает с `StreamChunk`. **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `utils/stripThinkBlocks.ts` — потоковый фильтр reasoning-блоков `<think>...</think>`. Реализован как async-генератор-обёртка над `AsyncGenerator<StreamChunk>`. Корректно обрабатывает теги, разрезанные между чанками (через функцию `partialTagSuffixLength`), сохраняет инкрементальный стриминг. **v0.9.0:** сигнатура обновлена — вход и выход `AsyncGenerator<StreamChunk>`. Логика state-machine применяется **только к content-чанкам**; usage-чанки пробрасываются без фильтрации (они всегда приходят после последнего content-чанка, когда буфер уже пуст и `inThink === false`). Логика `partialTagSuffixLength`, `OPEN_TAG`, `CLOSE_TAG` и flush-логика в конце стрима не менялись. **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `chatController.ts` — принимает { messages, model }, устанавливает SSE-заголовки (text/event-stream, no-cache, keep-alive) и стримит чанки от выбранного провайдера через res.write(). Создаёт `AbortController`, подписывается на `res.on('close')` и при дисконнекте клиента вызывает `abortController.abort()`. Флаг `clientDisconnected` предотвращает запись в закрытый стрим. При обрыве клиентом `[Chat Error]` не логируется. Завершает поток маркером `data: [DONE]`. **v0.9.0:** for-await-цикл диспетчит по `chunk.type` — `'content'` пишется как `data: {"content": chunk.text}\n\n`, `'usage'` — как `data: {"usage": chunk.usage}\n\n`. Abort-логика и заголовки не менялись. **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `chatRoutes.ts` — единственный маршрут POST /api/chat. **v0.8.0, v0.8.5, v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `errorHandler.ts` — централизованно логирует ошибку и возвращает { success: false, message } со статусом 500. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `rateLimiter.ts` — общий лимит 100 запросов / 15 мин / IP; authLimiter — 10 / 15 мин. Compare-режим расходует квоту **вдвое быстрее**. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `asyncHandler.ts` — оборачивает async-контроллеры, передавая ошибки в next(err). **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**

- **Frontend** *(v0.12.0 — final polish and adaptivity; v0.15.4 — ChatPage через статический импорт; bundle hardening для React)*
	- `App.tsx` — корневой компонент: `ThemeProvider` (dark-тема MUI), `CssBaseline`, `GlobalStyles` (базовые ресеты + `globalScrollbarStyles`), `ErrorBoundary`, `BrowserRouter` → `AppShell` (health gate + `GlobalNavBar` + main-frame). **v0.11.0:** двухуровневая структура `App` / `AppShell`. **v0.12.0:** `ChatPage` подгружался через `React.lazy` + `Suspense` с `LoadingSpinner fullScreen`. **v0.15.4:** `ChatPage` импортируется **статически** (`import ChatPage from './pages/ChatPage'`); `lazy`, `Suspense`, `LoadingSpinner` удалены из файла. Причина — production-only React error #321: lazy-чанк `ChatPage-<hash>.js` через VPN-прокси (переписывает URL через `?__cpo=...`) мог получать несовместимый экземпляр React internals; alias/dedupe/optimizeDeps из `vite.config.ts` не устраняли именно chunk-boundary. Статический импорт убирает границу чанка. Health gate (`useBackendHealth`) по-прежнему стоит **над** роутером, `ErrorBoundary` — над `BrowserRouter`. Все `<Route>` и `Navigate` сохранены. Чтобы вернуть lazy-загрузку — нужен контроль над прокси и atomic-инвалидацией кэша ассетов; до этого static import — постоянное решение.
	- `main.tsx` — точка входа Vite. **v0.15.4:** установлен идемпотентный defensive-patch `Node.prototype.removeChild`: при `child.parentNode !== this` (узел уже перемещён/удалён сторонним кодом) возвращает `child` вместо `throw`, иначе вызывает оригинал. Маркер `__removeChildPatchedByApp__` на прототипе предотвращает двойное оборачивание при HMR. Цель — нейтрализовать `Failed to execute 'removeChild'` от браузерных переводчиков и расширений; первичная защита — `<meta name="google" content="notranslate" />` в `index.html`.
	- `index.html` — `<html lang="en">`, `#root`, `/src/main.tsx`. **v0.15.4:** добавлен `<meta name="google" content="notranslate" />` — страница исключена из Google / Microsoft Translator, которые мутируют DOM и провоцируют `removeChild`-сбой React.
	- `constants/systemPrompt.ts` — экспортирует `ARCHITECT_SYSTEM_PROMPT` — единый базовый системный промпт. Описывает двухрежимный JSON-формат (`plan` / `answer`). Лимиты: `stack[].options` — строго 2 альтернативы; `sections` — 0–2 блока, максимум 4 строки/элемента, столбцов 2–3; `risks` — 1–4 записи; `summary` — 3–6 коротких буллитов. Языковая политика: JSON-ключи и UI-метки — английский, весь остальной контент — на языке последнего сообщения пользователя. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `constants/promptTemplates.ts` — `PROMPT_TEMPLATES` (5 шаблонов — `universal`, `web`, `mobile`, `ml`, `pet`), `DEFAULT_TEMPLATE_ID = 'universal'`, `getTemplateById(id)`. Universal-шаблон = `ARCHITECT_SYSTEM_PROMPT` байт-в-байт. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `types/chat.ts` — `ChatRole`, `UIMessage`, `ChatApiMessage`, `ChatRequest`, `ApiResponse`, `AVAILABLE_MODELS`, типы структурированного ответа (`ProjectStackOption`, `ProjectStackArea`, `ProjectTableSection`, `ProjectListItem`, `ProjectListSection`, `ProjectSection`, `ProjectPlanRiskSeverity`, `ProjectPlanRisk`, `ProjectPlan`, `ProjectAnswer`, `ProjectResponse`). **v0.9.0:** добавлены `TokenUsage` (`promptTokens` / `completionTokens` / `totalTokens`), `MessageMetrics extends TokenUsage` (дополнительно `latencyMs`), `MessageFeedback = 'saved' | 'dismissed'`. В `UIMessage` добавлены два **опциональных** поля: `metrics?: MessageMetrics` и `feedback?: MessageFeedback` — оба сохраняются в sessionStorage автоматически через `JSON.stringify`, оба опциональны, поэтому старые записи валидны. **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `services/api.ts` — `streamChat()` через `fetch` + `ReadableStream` + `AbortSignal`. Парсит SSE-строки `data: {"content":"..."}`, `data: {"usage":{...}}`, `data: [DONE]`, обрабатывает `data: {"error":"..."}`. **v0.9.0:** в `StreamChatOptions` добавлен `onUsage?: (usage: TokenUsage) => void`. Функция `parseUsagePayload` валидирует `usage` payload (три числовых поля). Логика разбора SSE: `content` → `onChunk`, `usage` → `parseUsagePayload` → `onUsage`, `[DONE]` → `onDone`. Порядок сохраняется линейно по стриму. AbortError-обработка не менялась. **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `hooks/useBackendHealth.ts` — **NEW (v0.11.0).** Хук холодного старта бэкенда. Один `GET /api/health` с `AbortController` и таймаутом 3 с; при неуспехе — retry каждые 2 с, пока компонент смонтирован. `elapsedSeconds` инкрементируется `setInterval` каждые 250 мс для плавного счётчика в `WakeUpScreen`. `BASE_URL` резолвится по той же схеме, что и в `services/api.ts` (`import.meta.env.VITE_API_URL` с обрезкой хвостовых слэшей) — в dev запрос идёт через Vite-прокси, в prod — на полный Render-URL. Возвращает `{ isBackendReady, elapsedSeconds }`. Хук самоостанавливается после `isBackendReady === true`; `cleanup` чистит оба таймера. **v0.12.0 не менял этот файл.**
	- `utils/parseProjectPlan.ts` — `parseProjectResponse(raw): ProjectResponse | null`. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `utils/sessionStorage.ts` — `saveHistory` / `loadHistory` / `clearHistory` (ключ `ai-chat-history`). Все операции в `try/catch`. `saveHistory` фильтрует сообщения с `isStreaming === true`. `loadHistory` валидирует записи через type-guard `isUIMessage`. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл:** новые поля `metrics` / `feedback` опциональны, поэтому `JSON.stringify` / `JSON.parse` работают как раньше, а type-guard не требует их наличия.
	- `utils/promptStorage.ts` — `PromptSettings`, `getDefaultPromptSettings()`, `savePromptSettings()`, `loadPromptSettings()`, `clearPromptSettings()`. Ключ `ai-prompt-settings` (localStorage). **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `utils/compareResponses.ts` — `PlanDiff` и `computePlanDiff(a, b)` — блочное exact-match сравнение распарсенных планов. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `utils/exportFormats.ts` — **NEW (v0.10.0).** Чистый non-React модуль без сайд-эффектов и DOM-зависимостей (аналог `chatPageHelpers.ts` по слою). Экспортирует: `planToMarkdown(plan, level)`, `planToReadme(plan)`, `planToSql(plan)`, `planToOpenApi(plan)`, `planToMermaid(plan)`, `sessionToMarkdown(messages)`, `sessionToJson(messages)`, `findLastPlan(messages)`. Вспомогательные (не экспортируемые): `toIdentifier`, `escapeMermaidLabel`, `titleMatches`, `looksLikeDataSection`, `looksLikeApiSection`. Эвристика SQL/OpenAPI базируется на ключевых словах в заголовках `sections[]` (`data/entit/schema/model/database/db/table` → SQL; `api/endpoint/route/interface/http/rest` → OpenAPI). Mermaid строится из `stack[]` + `sections[]`. `sessionToMarkdown` рендерит план через `planToMarkdown(plan, 3)` и добавляет `_Latency…_` / `_Feedback…_` строки, если у сообщения есть `metrics` / `feedback`. **v0.11.0 и v0.12.0 не меняли этот файл.**
	- `utils/fileExport.ts` — **NEW (v0.10.0).** Экспортирует `supportsFileSystemAccess(): boolean` и `saveTextFile(filename, content, mimeType): Promise<void>`. Сначала пробует File System Access API (`window.showSaveFilePicker`); при отсутствии или ошибке (кроме отмены пользователем) падает в fallback — `Blob` + `<a download>` + `URL.createObjectURL` / `URL.revokeObjectURL` (через `setTimeout(..., 0)`). Отмена пользователем (`AbortError` от нативного диалога) — тихий no-op, fallback не вызывается. Локальные типы `FileSystemWritableFileStream` / `FileSystemFileHandle` / `SaveFilePickerOptions` / `WindowWithFileSystem` определены в этом же файле (без зависимостей от `@types/wicg-file-system-access`). Никаких React-импортов. **v0.11.0 и v0.12.0 не меняли этот файл.**
	- `styles/scrollbar.ts` — **NEW (v0.11.0).** Экспортирует `globalScrollbarStyles` — plain-объект с `::-webkit-scrollbar`, `::-webkit-scrollbar-track`, `::-webkit-scrollbar-thumb`, `::-webkit-scrollbar-thumb:hover`. Инжектится вторым элементом массива `GlobalStyles.styles` в `App.tsx`. Применяется глобально (`*::-webkit-scrollbar`), поэтому все скроллбары (включая `Paper`-ленту `ChatPage`) получают единый стиль без локальных правок. Firefox оставлен с нативным скроллбаром — сознательный отказ от `scrollbar-width`-типизации. **v0.12.0 не менял этот файл.**
	- `components/common/ErrorSnackbar.tsx` — глобальный snackbar (MUI Alert) для ошибок стриминга и сети. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.** Ошибки экспорта в него **не** попадают (логируются в `console.error`).
	- `components/common/ErrorBoundary.tsx` — **NEW (v0.11.0).** Классовый React error boundary. Props: `{ children: ReactNode }`. State: `{ hasError: boolean; message: string }`. `getDerivedStateFromError` фиксирует сообщение; `componentDidCatch` логирует `error` и `info` в `console.error`. Fallback — `Paper` с заголовком «Something went wrong», сообщением и кнопкой «Reload» (`window.location.reload()`). Fallback намеренно не использует router-контекст, поэтому boundary можно размещать **над** `BrowserRouter` без риска. В `App.tsx` оборачивает `<BrowserRouter>` целиком. **v0.12.0 не менял этот файл.**
	- `components/common/GlobalNavBar.tsx` — **NEW (v0.11.0).** Минимальная верхняя навигация: `Box component="header"` с `borderBottom: 1`, `borderColor: 'divider'`, `flexShrink: 0`. Слева — `Typography` «AI Project Architect» (bold, single-line с ellipsis); справа — `IconButton component="a"` на GitHub (`target="_blank"` + `rel="noopener noreferrer"`) с `Tooltip` «View on GitHub». Переключатель языка **намеренно отсутствует** — появится вместе с `LanguageContext` (i18n отложен на финальный этап). **v0.12.0 не менял этот файл.**
	- `components/common/LoadingSpinner.tsx` — **NEW (v0.11.0).** Переиспользуемый `CircularProgress`-атом. Props: `{ size?: number; fullScreen?: boolean; label?: string }`. `fullScreen` центрирует спиннер в `Box` с `flex: 1, minHeight: 0`. Опциональная подпись через `label`. **v0.12.0:** теперь используется как `Suspense`-fallback в `App.tsx` (`<LoadingSpinner fullScreen label="Loading chat..." />`) — ранее компонент был создан «про запас», а сейчас подключён к роутингу. Сам файл не менялся.
	- `components/common/WakeUpScreen.tsx` — **NEW (v0.11.0).** Экран холодного старта бэкенда. Props: `{ elapsedSeconds: number }`. Centered `Box` с заголовком «Waking up the backend…», описанием, `LinearProgress variant="indeterminate"` и подписью `Waiting: {elapsedSeconds}s`. Рендерится `AppShell`'ом вместо роутера, пока `useBackendHealth().isBackendReady === false`. **v0.12.0 не менял этот файл.**
	- `components/chat/ChatMessage.tsx` — мемоизированный рендер сообщения. Для `user` — plain text с `whiteSpace: pre-wrap`. Для `assistant` — полный Markdown через `MarkdownContent`. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `components/chat/MarkdownContent.tsx` — мемоизированный компонент на базе `react-markdown` + `remark-gfm`. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `components/chat/ChatInput.tsx` — многострочное поле с `Enter` — отправка и `Shift+Enter` — новая строка. **v0.12.0:** кнопка отправки стала адаптивной — на `xs` рендерится компактный `IconButton` с `SendIcon` и `aria-label="Send message"`; на `sm+` — полноразмерная `Button variant="contained" color="primary"` с `startIcon={<SendIcon />}` и подписью «Send». Оба контрола используют один и тот же `handleSend` и один и тот же флаг `canSend`; видимость переключается через `sx={{ display: { xs: 'inline-flex', sm: 'none' } }}` / `sx={{ display: { xs: 'none', sm: 'inline-flex' } }}`. Поведение `Enter` / `Shift+Enter`, очистка поля после отправки, `minRows={1}` / `maxRows={6}` `TextField`, `variant="outlined"` — без изменений. **v0.9.0, v0.10.0 и v0.11.0 не меняли этот файл.**
	- `components/chat/IdeaCard.tsx` — контролируемый сворачиваемый компонент (`{ plan, expanded, onToggle }`). Состояние раскрытия живёт в `ChatPage` (Set id). Раскрытие — CSS-grid (`grid-template-rows: 0fr / 1fr`), **без MUI `<Collapse>`** (он ломает `scrollHeight` внутри `overflow: auto`-родителя). **Без внутреннего скролла** — единственный вертикальный скроллбар сессии на `Paper`-ленте. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `components/chat/SplitView.tsx` — layout-компонент (`grid`, `1fr 1fr` на `md+`, стек на `xs`). Не устанавливает `maxHeight` / `overflow` на детей. **v0.12.0:** обёрнут в `React.memo` через `memo(function SplitView(...))` с сохранением `export default`. Адаптивность (`gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }`) не менялась. `memo` добавлен только для оптимизации: пока `left` / `right` (`ReactNode` от мемоизированного родителя `ComparePairRow`) не изменились по ссылке, компонент пропускает повторный рендер. **v0.9.0, v0.10.0 и v0.11.0 не меняли этот файл.**
	- `components/chat/MessageMetricsBar.tsx` — **NEW (v0.9.0).** Презентационная плашка под завершённым assistant-ответом. Props: `{ metrics: MessageMetrics; feedback?: MessageFeedback; onFeedback: (feedback: MessageFeedback | undefined) => void }`. Содержит: `formatLatency(metrics.latencyMs)`, `metrics.totalTokens.toLocaleString()` (внутри `Tooltip` с prompt/completion breakdown), иконки `CheckOutlined` (Save) / `CloseOutlined` (Dismiss). Повторный клик по активной кнопке снимает рейтинг (`onFeedback(undefined)`). Активная кнопка подсвечивается (`color="success"` / `color="error"`). Компонент контролируемый — состояние рейтинга живёт в `UIMessage.feedback`. **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `components/chat/SessionDashboard.tsx` — **NEW (v0.9.0).** Презентационная полоса над лентой. Props: `{ stats: SessionStats }`. Экспортирует тип `SessionStats { avgLatencyMs; totalTokens; savedCount; dismissedCount; ratedCount }`. Показывает `Avg latency` (`formatLatency`), `Total tokens` (locale-formatted), `Saved: N` с опциональным процентом `(P%)` от `ratedCount`. Показывается только если `stats !== null` (т.е. есть хотя бы одно завершённое сообщение с метриками). **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `components/chat/ExportMenu.tsx` — **NEW (v0.10.0).** Презентационный `IconButton` (`DownloadOutlined`) + `Menu` с шестью `MenuItem`. Props: `{ messages: UIMessage[]; disabled?: boolean }`. Пункты: `Session as Markdown` / `Session as JSON` (активны при `messages.length > 0`); `Last plan as README.md` / `Last plan as schema.sql` / `Last plan as openapi.yaml` / `Last plan as Mermaid diagram` (активны дополнительно при `findLastPlan(messages) !== null`). Имена файлов: `ai-project-architect-session-<timestamp>.md` / `.json` для сессии; фиксированные `README.md` / `schema.sql` / `openapi.yaml` / `architecture.mmd` для плана. Ошибки сохранения логируются в `console.error` и не пробрасываются в `ErrorSnackbar`. **v0.11.0 и v0.12.0 не меняли этот файл.**
	- `components/chat/MessageRows.tsx` — презентационные компоненты строк, извлечённые из `ChatPage.tsx` (file-size refactor v0.8.0). Экспортирует `MessageSideContent`, `SingleMessageRow`, `ComparePairRow`. **v0.9.0:** добавлен prop `onFeedback: (id: string, feedback: MessageFeedback | undefined) => void`, который пробрасывается сквозь все три компонента. `MessageSideContent` рендерит `MessageMetricsBar` **под** контентом сообщения, если `message.role === 'assistant' && !message.isStreaming && message.metrics !== undefined`. Обёртка `Box sx={{ flexShrink: 0 }}` в `SingleMessageRow` / `ComparePairRow` не менялась (единый скроллбар). **v0.12.0:** все три компонента обёрнуты в `React.memo` через `memo(function ComponentName(...))` с сохранением named export. `memo` пропускает ре-рендеры, вызванные несвязанным состоянием `ChatPage` (поиск, раскрытие другой карточки, snackbar, диалоги) — так как `ChatPage` мемоизирует `renderedMessages` через `useMemo([messages])`, а `groupIntoRows` создаёт новые строки только при реальном изменении `messages`. Логика диспетчера по `parsed.kind`, prop-контракт, обёртка `flexShrink: 0` — без изменений. **v0.10.0 и v0.11.0 не меняли этот файл.**
	- `components/chat/SystemPromptViewer.tsx` — контролируемая модалка просмотра/редактирования промпта. **v0.9.0, v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `pages/chatPageHelpers.ts` — чистый non-React модуль. Экспортирует типы `RenderedMessage` / `RenderRow`, константы `DEFAULT_COMPARE_MODEL_A` / `DEFAULT_COMPARE_MODEL_B`, хелперы `generateId` / `getModelLabel` / `normalizeAssistantContentForHistory` / `buildConversation` / `groupIntoRows` / `computePairDiffLabel`. **v0.9.0:** добавлен `formatLatency(ms: number): string` — компактное форматирование latency (`< 1000ms` → `"Nms"`, `>= 1000ms` → `"N.NNs"`, невалидное значение → `"-"`). Используется в `MessageMetricsBar` и `SessionDashboard`. **v0.10.0, v0.11.0 и v0.12.0 не меняли этот файл.**
	- `pages/ChatPage.tsx` — оркестратор. Управляет состоянием `messages`, `isStreaming`, `errorMessage`, `selectedModel`, `expandedIds`, `searchQuery`, `isClearDialogOpen`, `promptSettings`, `isPromptDialogOpen`, `compareMode`, `compareModelA`, `compareModelB`. **v0.9.0:** в `handleSend` (single) и в `runStream` (compare) добавлены замер latency (`performance.now()` вокруг `streamChat()`) и захват usage через holder-объект `{ usage: TokenUsage | undefined }`. Callback `onUsage` в `streamChat` пишет в holder. В `finally` формируется `MessageMetrics` (`{ latencyMs, promptTokens, completionTokens, totalTokens }`) и записывается в сообщение вместе со сбросом `isStreaming: false`. Если usage не пришёл (abort / ошибка) — `metrics` остаётся `undefined`, плашка не рендерится. Добавлен `handleMessageFeedback(id, feedback)` — `useCallback`, обновляет `feedback` у сообщения. Прокидывается через `SingleMessageRow` / `ComparePairRow` как prop `onFeedback`. Добавлен `useMemo` `sessionStats`, агрегирующий `avgLatencyMs`, `totalTokens`, `savedCount`, `dismissedCount`, `ratedCount` по сообщениям с метриками; результат передаётся в `<SessionDashboard />`. Рендер `SessionDashboard` — между info-Alert и `Paper`-лентой. `Clear history` по-прежнему не сбрасывает `promptSettings`, `compareMode` и т.п.; метрики и feedback очищаются вместе с сообщениями естественным путём (они часть `UIMessage`). **v0.10.0:** импортирован `ExportMenu`; в шапке между селектором(ами) модели и `TuneIcon` рендерится `<ExportMenu messages={messages} disabled={isStreaming} />`. **v0.11.0:** `Container maxWidth="md"` использует `height: '100%'` вместо `height: '100vh'` — страница теперь живёт внутри `<Box component="main" sx={{ flex: 1, minHeight: 0 }}>` в `AppShell`, под `GlobalNavBar`. **v0.12.0:** сам файл не менялся; изменился только способ его загрузки — теперь он подгружается через `React.lazy` из `App.tsx`. Вся внутренняя логика (`handleSend`, метрики, feedback, compare-режим, parse-cache, auto-save, `handleConfirmClear`, `handleApplyPrompt`, `renderedMessages` / `renderedRows` / `planIds` / `visibleRows` / `sessionStats` в `useMemo`) — без изменений.
	- `vite.config.ts` — прокси `/api → http://localhost:3000` с `timeout: 120000` / `proxyTimeout: 120000`. **v0.15.4:** `__dirname` через `fileURLToPath(import.meta.url)` (ESM-safe); `resolve.alias` для `react` / `react/jsx-runtime` / `react/jsx-dev-runtime` / `react-dom` / `react-dom/client` / `react-dom/server` — anchored regex (`/^react$/` и т.д.) на абсолютные пути `node_modules`; `resolve.dedupe: ['react', 'react-dom']` сохранён как второй слой; `optimizeDeps.include: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client']`. Цель — единый экземпляр React во всех чанках (фикс `Invalid hook call` в production).

---

## 3. Текущий статус (v.1.0.0)

✅ **Что уже работает и настроено:**

- **Репозиторий на GitHub создан**, структура backend/ + frontend/ готова к коммиту.
- **Backend** (полностью готов к использованию; v0.9.0 добавляет типизированный стриминг и usage-метрики; v0.10.0, v0.11.0 и v0.12.0 backend не меняли):
	- TypeScript настроен (tsconfig.json с module: CommonJS, strict: true, outDir: ./dist).
	- Скрипты в `package.json`: `dev → tsx watch src/server.ts`, `build → tsc`, `start → node dist/server.js`.
	- Установлены зависимости: express, cors, helmet, express-rate-limit, dotenv, openai, @google/genai.
	- Установлены dev-зависимости: typescript, tsx, @types/node, @types/express, @types/cors.
	- Эндпоинт /api/health возвращает text/plain с 'ok'.
	- Эндпоинт POST /api/chat возвращает поток SSE от выбранного провайдера. **v0.9.0:** перед `[DONE]` в поток добавляется новый необязательный payload `data: {"usage":{...}}\n\n` с токен-счётчиками.
	- Настроены middleware: helmet, cors, rateLimiter, errorHandler, asyncHandler.
	- Ключи `GOOGLE_API_KEY` и `GROQ_API_KEY` читаются из переменных окружения; `'dotenv/config'` импортируется первой строкой `server.ts`.
	- `config/aiProviders.ts` — единый реестр провайдеров и моделей.
	- `aiService.ts` делегирует стриминг нужному провайдеру (с пробросом `AbortSignal`) и применяет `stripThinkBlocks`. **v0.9.0:** возвращаемый тип — `AsyncGenerator<StreamChunk>`.
	- Оба провайдера устанавливают лимит вывода 8192 токенов.
	- **NEW (v0.6.6, request amplification fix):** `maxRetries: 0` в OpenAI SDK-клиентах, ровно 1 контролируемый retry у Google, abort-aware `sleep`, `AbortController` в `chatController`, корректная обработка `AbortError` на клиенте, увеличенные таймауты dev-прокси Vite.
	- **NEW (v0.6.7, structured output stabilization):** Google на нативном SDK с `responseSchema`, все top-level поля `required`, Groq получил `response_format: { type: 'json_object' }` и контролируемый retry при `json_validate_failed`, сжатый system-промпт.
	- **NEW (v0.7.0):** `DEFAULT_MODEL = 'openai/gpt-oss-120b'`, удаление `qwen/qwen3.6-27b`.
	- **NEW (v0.8.5):** `groqProvider.ts` → `openaiCompatibleProvider.ts`, `ProviderConfig.sdk`, ленивая инициализация OpenAI SDK-клиента.
	- **NEW (v0.9.0, metrics and quality assessment):**
		- В `types/chat.ts` введены `TokenUsage` и `StreamChunk` (discriminated union по `type`).
		- Провайдеры теперь возвращают `AsyncGenerator<StreamChunk>`. Google: `chunk.usageMetadata` → `usage`-чанк. OpenAI-совместимые: `stream_options: { include_usage: true }` и `chunk.usage` → `usage`-чанк.
		- В `googleProvider.ts` добавлен `hasYielded` guard (retry запрещён после первого yield-а). В `openaiCompatibleProvider.ts` он уже был — сохранён.
		- `stripThinkBlocks` работает с `StreamChunk`; usage-чанки проходят без фильтрации.
		- `chatController.ts` пишет `{"usage":...}` в SSE непосредственно перед `[DONE]`.
		- Формат SSE обратно совместим: старые клиенты игнорируют незнакомое поле.
		- **Поведение, retry-политика, JSON-режим, abort-логика — идентичны v0.8.5.** Единственное функциональное изменение — добавление финального usage-чанка.
	- **v0.10.0 backend не меняла.**
	- **v0.11.0 backend не меняла.**
	- **v0.12.0 backend не меняла.**
- **Frontend (Этапы 3–15 завершены; ROADMAP-этап 12/i18n сознательно пропущен и отложен на финальный релиз):**
	- Проект создан через Vite (React + TS).
	- Установлены: MUI, Emotion, MUI Icons, Axios, React Router, react-markdown, remark-gfm. **Этапы 12, 13, 14 и 15 не требовали новых фронтенд-пакетов.**
	- Настроен vite.config.ts с прокси /api и увеличенными таймаутами (120 с).
	- Настроен vercel.json с rewrites.
	- `App.tsx` с MUI `ThemeProvider` (dark), `CssBaseline`, `GlobalStyles` (+ scrollbar-стили), `ErrorBoundary`, `BrowserRouter` → `AppShell` (health gate + `GlobalNavBar` + main-frame). **v0.12.0:** `ChatPage` подгружается через `React.lazy` внутри `<Suspense fallback={<LoadingSpinner fullScreen label="Loading chat..." />}>`.
	- Реализован `streamChat()` на `fetch` + `ReadableStream` (парсинг SSE) с корректной обработкой `AbortError`. **v0.9.0:** добавлен callback `onUsage` и валидация `usage` payload.
	- Реализованы компоненты `ChatPage`, `ChatMessage`, `ChatInput`, `MarkdownContent`, `ErrorSnackbar`. **v0.12.0:** `ChatInput` получил адаптивную кнопку отправки.
	- Селектор модели, Markdown-рендеринг ответов, «печатающий» курсор, `ErrorSnackbar`.
	- **Этап 4:** `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `IdeaCard`.
	- **Этап 5:** универсализация, Summary + Detail, `expandedIds`, `searchQuery`, Expand/Collapse all.
	- **Этап 6:** `sessionStorage.ts` с `saveHistory` / `loadHistory` / `clearHistory`, кнопка «Clear history», информационный баннер.
	- **Этап 7:** `promptTemplates.ts`, `promptStorage.ts`, `SystemPromptViewer.tsx`, персистентность промпта в localStorage.
	- **Этап 8 (v0.6.6):** `isAbortError` в `api.ts`, увеличенные таймауты Vite.
	- **Этап 9 (v0.6.7, internal):** нормализация истории, parse cache, единый скроллбар.
	- **Этап 10 (v0.7.0, internal):** `normalizeAssistantContentForHistory`, parse-cache, единый скроллбар, переупорядоченный `AVAILABLE_MODELS`.
	- **Этап 11 (v0.8.0):** compare-режим (`Switch`, `Model A` / `Model B`), `SplitView`, `utils/compareResponses.ts`, `pages/chatPageHelpers.ts`, `components/chat/MessageRows.tsx`, переписанный `ChatPage.tsx` как оркестратор, `ChangeEvent<HTMLInputElement>` для `Switch`.
	- **Этап 12 (v0.9.0, metrics):**
		- `UIMessage` расширен опциональными `metrics?: MessageMetrics` и `feedback?: MessageFeedback`.
		- `streamChat()` принимает `onUsage` callback.
		- `formatLatency()` в `chatPageHelpers.ts`.
		- **`MessageMetricsBar.tsx`** (NEW) — плашка latency + tokens + Save/Dismiss под каждым завершённым ответом.
		- **`SessionDashboard.tsx`** (NEW) — агрегатная полоса над лентой (Avg latency, Total tokens, Saved %).
		- `ChatPage.tsx`: замер latency через `performance.now()` вокруг `streamChat()`, захват usage через holder-объект, `handleMessageFeedback`, `useMemo` `sessionStats`, рендер `SessionDashboard`.
		- `MessageRows.tsx`: новый prop `onFeedback`, рендер `MessageMetricsBar` внутри `MessageSideContent`.
		- Метрики и рейтинг персистятся в sessionStorage автоматически (часть `UIMessage`). `Clear history` очищает их вместе с сообщениями.
	- **Этап 13 (v0.10.0, export to working artifacts):**
		- **`utils/exportFormats.ts`** (NEW) — чистые форматтеры: `planToMarkdown` / `planToReadme` / `planToSql` / `planToOpenApi` / `planToMermaid` / `sessionToMarkdown` / `sessionToJson` / `findLastPlan`. SQL/OpenAPI строятся эвристикой по заголовкам `sections[]` (ключевые слова `data/entit/schema/model/database/db/table` и `api/endpoint/route/interface/http/rest`).
		- **`utils/fileExport.ts`** (NEW) — `saveTextFile()` на File System Access API с fallback на `Blob` + `<a download>`. Отмена пользователем (`AbortError`) — тихий no-op.
		- **`components/chat/ExportMenu.tsx`** (NEW) — `IconButton` + `Menu` с шестью пунктами в шапке `ChatPage`. Пункты «Last plan as ...» активны только при наличии распарсенного плана.
		- `ChatPage.tsx` — `ExportMenu` добавлен в шапку между селектором(ами) модели и `TuneIcon`.
		- Backend не менялся; новых npm-зависимостей и env-переменных нет.
		- Экспорт не пишет в storage и не влияет на persisted state.
	- **Этап 14 (v0.11.0, UX infrastructure):**
		- **`hooks/useBackendHealth.ts`** (NEW) — пинг `/api/health` с таймаутом 3 с, retry каждые 2 с, `elapsedSeconds` тикает каждые 250 мс. Возвращает `{ isBackendReady, elapsedSeconds }`.
		- **`components/common/WakeUpScreen.tsx`** (NEW) — экран холодного старта: indeterminate `LinearProgress` + счётчик секунд.
		- **`components/common/LoadingSpinner.tsx`** (NEW) — переиспользуемый `CircularProgress` (inline / `fullScreen` + опциональная подпись). **v0.12.0:** теперь используется как Suspense-fallback.
		- **`components/common/ErrorBoundary.tsx`** (NEW) — классовый boundary; оборачивает `BrowserRouter`; fallback с кнопкой Reload.
		- **`components/common/GlobalNavBar.tsx`** (NEW) — минимальная верхняя панель (бренд + GitHub-ссылка). Переключатель языка появится вместе с i18n (отложен на финал).
		- **`styles/scrollbar.ts`** (NEW) — `globalScrollbarStyles`; инжектится через `GlobalStyles` в `App.tsx`, применяется ко всем скроллбарам.
		- `App.tsx` — переработан в `App` → `AppShell`; `AppShell` использует `useBackendHealth()`, рендерит `WakeUpScreen` до готовности бэкенда, далее `GlobalNavBar` + `<Routes>` внутри flex-frame (`main`, `flex: 1, minHeight: 0`).
		- `ChatPage.tsx` — `Container` переведён с `height: '100vh'` на `height: '100%'` (страница живёт под `GlobalNavBar`).
		- Backend не менялся; новых npm-зависимостей и env-переменных нет.
	- **Этап 15 (v0.12.0, final polish and adaptivity; ROADMAP Stage 13; ROADMAP Stage 12/i18n пропущен):**
		- **`ChatInput.tsx`** — адаптивная кнопка отправки: `IconButton` (иконка) на `xs`, `Button variant="contained"` с подписью «Send» на `sm+`. Общий `handleSend` и `canSend`. Поведение Enter / Shift+Enter не изменилось.
		- **`SplitView.tsx`** — обёрнут в `React.memo` (`memo(function SplitView(...))`). Адаптивность (`gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }`) сохранена.
		- **`MessageRows.tsx`** — все три компонента (`MessageSideContent`, `SingleMessageRow`, `ComparePairRow`) обёрнуты в `React.memo` с сохранением named export.
		- **`App.tsx`** — `ChatPage` переведён на `React.lazy(() => import('./pages/ChatPage'))`; `<Routes>` обёрнут в `<Suspense fallback={<LoadingSpinner fullScreen label="Loading chat..." />}>`. Health gate (`useBackendHealth`) остаётся **над** `Suspense` — сначала `WakeUpScreen`, потом `Suspense` + `Routes`.
		- Backend не менялся; новых npm-зависимостей и env-переменных нет.
		- Persisted state (sessionStorage / localStorage) не менялся.
		- **Отложено на финальный релиз:** i18n (ROADMAP Stage 12: `LanguageContext`, `translations/en.json` + `ru.json`, кнопка EN/RU в `GlobalNavBar`, сохранение языка в localStorage, опционально `es/fr/de/zh`), публичный `README.md`, файлы сообщества (`LICENSE` MIT, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`), `.github/ISSUE_TEMPLATE/` (bug / feature / task / config).
	- **FIX (v0.4.0):** системные layout-пропсы в `IdeaCard.tsx` — через `sx`.
	- **FIX (v0.5.0):** `TextField` на `slotProps.htmlInput` / `slotProps.input`; CSS-grid вместо `<Collapse>` в `IdeaCard`.
	- **FIX (v0.6.0):** `DeleteOutline` → `DeleteOutlined`.
- **Деплой**:
	- Frontend подключён к Vercel (автодеплой из ветки main). Изменения v0.9.0 (`types/chat.ts`, `services/api.ts`, `pages/chatPageHelpers.ts`, `pages/ChatPage.tsx`, `components/chat/MessageRows.tsx`, `components/chat/MessageMetricsBar.tsx` [NEW], `components/chat/SessionDashboard.tsx` [NEW]), v0.10.0 (`utils/exportFormats.ts` [NEW], `utils/fileExport.ts` [NEW], `components/chat/ExportMenu.tsx` [NEW], `pages/ChatPage.tsx`), v0.11.0 (`App.tsx`, `pages/ChatPage.tsx`, `hooks/useBackendHealth.ts` [NEW], `styles/scrollbar.ts` [NEW], `components/common/WakeUpScreen.tsx` [NEW], `components/common/LoadingSpinner.tsx` [NEW], `components/common/ErrorBoundary.tsx` [NEW], `components/common/GlobalNavBar.tsx` [NEW]) и v0.12.0 (`App.tsx`, `components/chat/ChatInput.tsx`, `components/chat/SplitView.tsx`, `components/chat/MessageRows.tsx`) деплоятся автоматически; изменений в `vercel.json` или переменных окружения не требуется. На сборке Vite автоматически выделит чанк для `ChatPage` в `dist/assets/`.
	- Backend подключён к Render: Build Command `npm install && npm run build`, Start Command `npm start`, переменные окружения `GOOGLE_API_KEY`, `GROQ_API_KEY`, `FRONTEND_URL`, `NODE_ENV=production`. Изменения v0.9.0 (`types/chat.ts`, `services/providers/googleProvider.ts`, `services/providers/openaiCompatibleProvider.ts`, `utils/stripThinkBlocks.ts`, `services/aiService.ts`, `controllers/chatController.ts`) деплоятся автоматически; переменных окружения менять не нужно. **v0.10.0, v0.11.0 и v0.12.0 backend не меняли — пересборка не требуется.**
	- Cron-Job.org настроен: пингует `/api/health` каждые 5 минут. **v0.11.0:** тот же эндпоинт теперь ещё и «пробуждает» бэкенд для фронтенд-хука `useBackendHealth` — Cron-Job.org снижает вероятность, что пользователь увидит `WakeUpScreen` при первом заходе.
- **Fixed (v0.15.3, per-client-IP quota):** `middleware/modelQuotaLimiter.ts` строит per-IP ключи через `getClientIp(req)` из `utils/clientIp.ts`, а не через `req.ip`. `server.ts` поднял `app.set('trust proxy', 2)` и перевёл `/api/quota` на тот же `getClientIp`. Render-логи показали `pid: 85` (один процесс), но `req.ip = 10.x.x.x` менялся на каждом запросе — каждый запрос попадал в новый bucket, и per-IP квота не срабатывала. Фикс закрывает весь класс: model-quota, burst, sustained, daily, global.
- **Fixed (v0.15.4, React #321 через VPN-прокси):** `ChatPage` больше не в отдельном lazy-чанке — статический импорт в `App.tsx`. Плюс bundle hardening в `vite.config.ts` (alias + dedupe + optimizeDeps) — защита от рассинхронизации React internals между чанками.
- **Fixed (v0.15.4, `removeChild`-краш у переводчиков):** `<meta name="google" content="notranslate" />` в `index.html` + идемпотентный `Node.prototype.removeChild` patch в `main.tsx` (`__removeChildPatchedByApp__` guard).
- **v0.15.2 (диагностический):** опциональные `[quota]`-логи при `DEBUG_QUOTA=true` в `modelQuotaLimiter.ts` (`pid`, `rawIp`, `clientIp`, `clientIpLooksPrivate`, `xff`, `model`, ключи, `remaining`, `note`). Оставить в коде как инструмент будущих жалоб на квоты; off по умолчанию.
- **Новые env-переменные:** `DEBUG_QUOTA`, `TRUSTED_PROXY_HOPS` — обе опциональны, обе на бэкенде. Первый деплой v0.16.0 рекомендуется делать без них (default `TRUSTED_PROXY_HOPS=2` уже правильный для текущей цепочки Cloudflare → Render).

## Дополнительные улучшения (после v.0.12.0)

[v.0.12.1]:

- **Health-эндпоинт всегда возвращает 200 + исправлен CORS на `/api/health`**:
  - Маршрут `GET /api/health` перенесён выше `express.json` и `rateLimiter`, но ниже `helmet` и `cors`: всплеск трафика к `/api/chat` больше не может вернуть 429 на health-проверке, а ответ всегда содержит CORS-заголовки.
  - Обработчик обёрнут в `try/catch` с явным `res.status(200)` — процесс не падает на health-пробе даже при неожиданных сбоях.
  - Исправлена проблема «бесконечного WakeUpScreen»: без CORS-заголовков браузер блокировал валидный ответ 200, `useBackendHealth` входил в бесконечный retry-цикл. Рекомендуемая dev-конфигурация — `VITE_API_URL` пустой, чтобы запросы шли через Vite-прокси.
- **Подпись модели над ответами ИИ в одиночном режиме**:
  - Рендер `Chip` с `getModelLabel(message.modelId)` перенесён из `ComparePairRow` в `MessageSideContent` — теперь подпись появляется над любым assistant-ответом, а не только в режиме Сравнения.
  - Single-mode placeholders получают `modelId: selectedModel`.
  - `ComparePairRow` больше не дублирует чип.
- **Кнопка Stop для прерывания генерации**:
  - Красная кнопка **Stop** в шапке `ChatPage` появляется только во время стриминга.
  - `handleSend` создаёт `AbortController` на каждый вызов и пробрасывает `signal` в `streamChat`; в compare-режиме один общий контроллер отменяет оба параллельных потока.
  - Пустые (без контента) прерванные плейсхолдеры удаляются автоматически — в ленте не остаётся «пустых пузырей».
- **Удаление сообщений по одному**:
  - У каждого сообщения появилась иконка удаления в правом верхнем углу (проявляется по hover, скрыта во время стриминга).
  - `handleDeleteMessage` удаляет сообщение из состояния и из `expandedIds`; кэш парсера очищается автоматически через `renderedMessages`.
  - Если удалить одну сторону compare-пары, оставшаяся сторона рендерится как single-row через `groupIntoRows`.
- **Backward compatibility**: изменён только `backend/src/server.ts`; новых npm-зависимостей и переменных окружения нет. `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare-режим, метрики, экспорт и UX-инфраструктура — без изменений.

[v.0.12.2]:

- **Diff-режим для compare-пар**:
  - В каждой compare-паре появился собственный тумблер **Diff mode** (эфемерное состояние, не персистится; активируется только после завершения стриминга обеих сторон).
  - При включении над парой рендерится статистическая панель `PairDiffPanel`: количество символов, output-токены, latency и throughput (tokens/sec) для каждой стороны + колонка Delta (кто быстрее / у кого больше).
  - Внутри карточек плана обеих сторон включается построчная подсветка расхождений: оранжевый — элемент уникален для этой стороны, синий — тот же ключ (`area` / `section.title` / `item.title` / `risk.title`), но отличается содержимое; идентичные элементы не подсвечиваются.
  - Новые файлы: `utils/diffHighlights.ts` (чистая логика подсветки + `computeSideStats`), `components/chat/DiffPlanCard.tsx` (diff-aware рендер плана с CSS-grid раскрытием), `components/chat/PairDiffPanel.tsx` (панель статистики).
  - `ComparePairRow` расширен props `diffModeEnabled` / `onToggleDiffMode`; `MessageSideContent` принимает опциональный `diffHighlights`, при котором `IdeaCard` заменяется на `DiffPlanCard`.
- **Удалена панель «Differs: …» рядом с Diff mode**:
  - Индикатор всегда перечислял одни и те же секции и дублировал информацию, которую точнее передаёт inline-подсветка в `DiffPlanCard`.
  - Из `ComparePairRow` убран prop `diffLabel`; из `ChatPage` — вызов `computePairDiffLabel`; из `chatPageHelpers.ts` — сам хелпер.
  - Файл `utils/compareResponses.ts` (`PlanDiff` + `computePlanDiff`) удалён целиком как неиспользуемый.
- **Убраны кнопки рейтинга Save / Dismiss**:
  - Из `MessageMetricsBar` удалены иконки ✓ / ✕ и props `feedback` / `onFeedback`; плашка стала чисто информационной (latency + total tokens + tooltip с разбивкой prompt/completion).
  - Из `SessionDashboard` удалены счётчики `Saved / Dismissed / Rated`; `SessionStats` сокращён до `{ avgLatencyMs; totalTokens }`.
  - Цепочка `onFeedback` вычищена из `MessageRows.tsx` и `ChatPage.tsx` (вместе с `handleMessageFeedback`).
  - `MessageFeedback` и опциональное `UIMessage.feedback` **оставлены в типах** только для обратной совместимости со старыми записями `sessionStorage`; новые сообщения это поле не заполняют.
- **Режим выбора сообщений для точечного экспорта**:
  - Два входа: основная иконка **Export** в шапке (входит в режим с предвыбором **всех** сообщений) и мелкая иконка **Export** под каждым завершённым ответом ИИ (предвыбор **только этого** сообщения).
  - В режиме выбора `ChatInput` заменяется парой кнопок **Back** (выход без экспорта) и **Export** (трансформированный Send, открывающий `ExportMenu`); у каждого сообщения слева появляется круглый чекбокс, тела сообщений сдвигаются вправо; кнопки удаления и мелкого экспорта в этом режиме скрыты.
  - `ExportMenu` расширен props `variant: 'icon' | 'button'` и `onAfterExport`; массив `messages` фильтруется `ChatPage` до текущего выделения, поэтому пункты «Last plan as …» активны только при наличии распарсенного плана среди выделенных.
  - После выбора пункта экспортируется только выделенное, режим закрывается автоматически.
  - `selectionMode` / `selectedMessageIds` — эфемерные (не персистятся), сбрасываются вместе с `Clear history`.
- **Backward compatibility**: изменений в backend нет; новых npm-зависимостей и env-переменных нет; `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage` — без изменений. Старые сессии (в том числе с `feedback: 'saved'` / `'dismissed'`) загружаются корректно.

[v.0.12.3]:

- **Многослойная защита free-tier через rate limiter**:
  - Новый конфиг `backend/src/config/rateLimits.ts` — единый источник правды по окнам/лимитам, флаг `STRICT_LIMITS_ENABLED` (true только в `production` или при `RATE_LIMIT_STRICT=true`).
  - В `backend/src/middleware/rateLimiter.ts` добавлены четыре независимых лимитера поверх старого `rateLimiter` / `authLimiter` (которые оставлены для обратной совместимости):
    - `burstLimiter` — 3 запроса / 10 сек / IP;
    - `sustainedLimiter` — 10 запросов / 15 мин / IP;
    - `dailyLimiter` — 40 запросов / 24 ч / IP;
    - `globalLimiter` — 800 запросов / 24 ч на всех (общий bucket, защищает free-tier Google/Groq от распределённого спама).
  - В `server.ts` добавлен `app.set('trust proxy', 1)` (без него на Render все клиенты делят один IP) и цепочка `burst → sustained → daily → global` смонтирована на `/api/chat`. Глобальный `app.use(rateLimiter)` снят — его роль теперь покрыта цепочкой.
  - `/api/health` остаётся **вне** лимитеров (контракт v0.12.1 сохранён).
  - В dev лимиты выключены по умолчанию; включаются либо в prod (`NODE_ENV=production`), либо флагом `RATE_LIMIT_STRICT=true`. Новых обязательных env-переменных нет.
  - В `frontend/src/services/api.ts` добавлена отдельная ветка для `429`, читающая `Retry-After` и показывающая пользователю конкретное окно ожидания вместо generic-сообщения.
- **Исправлена ошибка "Too many requests. Please slow down" в Compare-режиме**:
  - Причина: `minInterval` middleware (2 секунды между запросами с одного IP) отбивал второй запрос пары — `Promise.all` отправляет оба `fetch` из одной вкладки с одного IP в пределах миллисекунд, и второй попадал в 429. Первый запрос продолжал стримить, второй терялся, `groupIntoRows` рендерил выжившего как `SingleMessageRow` — отсюда «остаётся только Сингл-ответ».
  - Решение: файл `backend/src/middleware/minInterval.ts` удалён целиком, импорт и вызов убраны из `server.ts`, поле `minIntervalMs` убрано из `RATE_LIMITS`. Защитная роль `minInterval` полностью покрывается `burstLimiter` (3 / 10 сек), который не наказывает легитимные параллельные запросы пары.
  - Дополнительно в `cors()` добавлен `exposedHeaders: ['Retry-After']`, чтобы в cross-origin prod-сценарии (Vercel → Render) фронтенд мог прочитать кулдаун из 429-ответа. Ранее в dev через Vite-прокси это работало (same-origin), а в prod заголовок был невидим — это была вторая независимая причина generic-сообщения.
- **Возвращены лайки/дизлайки под ответами ИИ + адаптивные предпочтения**:
  - В `MessageMetricsBar.tsx` восстановлены две кнопки рейтинга в виде стандартных `ThumbUpOutlined` / `ThumbDownOutlined`. Внутренние значения `MessageFeedback` не менялись: 👍 → `'saved'`, 👎 → `'dismissed'` — старые sessionStorage-записи из v0.9.0 автоматически валидны и сразу учитываются. Повторный клик снимает рейтинг (`onFeedback(undefined)`).
  - Цепочка `onFeedback` восстановлена в `MessageRows.tsx` (`MessageSideContent`, `SingleMessageRow`, `ComparePairRow`) и проброшена в `ChatPage.tsx` через `handleMessageFeedback`.
  - В `SessionDashboard.tsx` восстановлены счётчики: `Liked N (P%)` и индикатор `Personalized from N liked / M disliked`, видимый когда профиль перешёл порог сигнала.
  - Новый чистый модуль `frontend/src/utils/preferences.ts` — `computePreferenceProfile(messages)` считает агрегаты по liked/disliked планам (`avgSummaryBullets`, `avgSections`, `avgRisks`, `preferDetailed`) и флаг `ready`. `formatPreferenceBlock(profile)` формирует короткий текстовый блок директив (≈60–80 prompt-токенов), который конкатенируется с system prompt **только** после порога `MIN_LIKED = 2 && MIN_TOTAL_RATED = 3`.
  - `chatPageHelpers.buildConversation` получил опциональный аргумент `preferenceBlock?: string | null`. Когда он `null` или пустой, эффективный промпт байт-в-байт равен оригинальному system prompt — первые запросы сессии не затрагиваются.
  - Блок намеренно **не few-shot**: он не содержит примеров ответов ассистента, только аксиомы («Liked plans average N bullets»), и завершается обязательной строкой `Apply these preferences. Do not mention them in your output.` — без неё маленькие free-tier модели любят «проговаривать» предпочтения прямо в `summary`.
  - Профиль **не персистится отдельно**: он детерминированно вычисляется из `UIMessage[]` на каждом запросе через `useMemo`. `Clear history`, удаление сообщений и восстановление из sessionStorage автоматически сбрасывают/обновляют его. Отдельного storage-ключа нет.
  - В compare-режиме оба потока получают **один и тот же** preference block — профиль общий для сессии, не привязан к модели.
  - `SystemPromptViewer` показывает **только оригинальный** промпт пользователя — preference block транзиентный и не входит в `promptSettings`.
- **Backward compatibility**: новых npm-зависимостей и обязательных env-переменных нет (опциональный `RATE_LIMIT_STRICT` для тестирования лимитов в dev). `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare-режим, diff-режим, экспорт, selection mode, метрики, UX-инфраструктура — без изменений. Старые сессии (включая записи v0.9.0 с `feedback: 'saved' | 'dismissed'`) загружаются корректно и сразу учитываются профилем.

[v.0.12.4]:

- **Боковая панель фильтрации сообщений**:
  - Новый чистый non-React модуль `frontend/src/utils/chatFilters.ts`: типы `ChatFilters` / `FeedbackFilter` / `ModeFilter` / `IntegrityFilter`, константа `DEFAULT_FILTERS`, хелперы `isFiltersActive` / `countActiveFilters` / `computeConversationTurns` / `computeVisibleTurnIds` / `mapMessagesToTurns`.
  - Новый презентационный компонент `frontend/src/components/chat/FilterSidebar.tsx` — MUI `Drawer` (`anchor="left"`, `temporary`) с радио-группами Feedback (Any / Liked / Disliked / Unrated), Mode (Any / Single model / Compare pair), Integrity (All / Complete / Orphaned), чекбокс-списком реально встречающихся в сессии моделей, полями Min/Max total tokens per turn, счётчиком `X / Y turns` и кнопкой Reset.
  - В шапке `ChatPage.tsx` появилась иконка `FilterListIcon` внутри `Badge` (число активных фильтров); `FilterSidebar` рендерится перед `ErrorSnackbar`.
  - Фильтрация — **чисто визуальная**: скрытые строки не удаляются из `UIMessage[]`, `sessionStorage` или conversation, отправляемой в API. `visibleRows` фильтруется по `visibleMessageIds` перед keyword-search.
  - Фильтры работают над **conversation turns**, а не над отдельными сообщениями: turn — это один user message плюс все assistant-ответы, которые идут за ним. Скрытие turn'а автоматически скрывает и запрос, и все относящиеся к нему ответы.
  - При старте стриминга (`handleSend`) фильтры сбрасываются и панель закрывается — в полёте ответа не может быть скрыт устаревшим фильтром. `Clear history` тоже сбрасывает фильтры и закрывает панель.
  - Состояние фильтров и открытость панели — **эфемерные**, не персистятся в `sessionStorage` / `localStorage`.
- **Integrity-фильтр сужен до трёх значений**:
  - `IntegrityFilter` сжат с `'any' | 'complete' | 'orphanedUser' | 'orphanedAssistant'` до `'any' | 'complete' | 'orphaned'`.
  - Новая семантика `'orphaned'` покрывает оба направления неполной пары: user-запрос без ответа и assistant-ответ без запроса.
  - В `FilterSidebar.tsx` секция Integrity показывает три радио: **All**, **Complete (question + answer)**, **Orphaned (missing pair)**.
- **Осиротение стало необратимым (timestamp-based guard)**:
  - В `chatFilters.ts` введена константа `MAX_TURN_JOIN_GAP_MS = 1000`.
  - `computeConversationTurns` расширен правилом: user-turn принимает assistant только если `Math.abs(assistant.timestamp - user.timestamp) <= MAX_TURN_JOIN_GAP_MS`. В `handleSend` user-сообщение и его assistant-placeholder'ы создаются в одном синхронном блоке, поэтому легитимная пара разнесена на считанные миллисекунды; разрыв в секунды и больше означает, что assistant принадлежал более позднему ходу, чей user уже удалён.
  - Сохранён и второй guard: user-turn не принимает assistant с чужим непустым `comparePairId`. Осиротевший turn (без user'а) может принять assistant только с **тем же** непустым `comparePairId`, что и последний assistant внутри него; любые два разных `comparePairId` дают два разных осиротевших turn'а.
  - Итог: как только элемент потерял пару, он считается осиротевшим **навсегда** — никакая последующая последовательность удалений не может склеить его с соседом или превратить в «целую» пару.
- **Backward compatibility**: `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare-режим, diff-режим, метрики, экспорт, selection mode и backend — без изменений. Новых npm-зависимостей и env-переменных нет. Фильтры не пишут в storage.

[v.0.12.5]:

- **Голосовой ввод (диктофон) в `ChatInput`**:
  - Новый хук `frontend/src/hooks/useSpeechRecognition.ts` — обёртка над браузерным Web Speech API. Локальные типы `SpeechRecognition` / `SpeechRecognitionEvent` объявлены в самом хуке (без зависимости от `@types/dom-speech-recognition`), по образцу `utils/fileExport.ts`. Инстанс создаётся лениво при первом `start()`, `continuous: true`, `interimResults: true`, `lang = navigator.language`. Abort при unmount. Ошибки маппятся в человекочитаемые сообщения (`not-allowed` → «Microphone access was denied.», `network` → «Speech recognition network error.»); `no-speech` и `aborted` глушатся.
  - `ChatInput.tsx` получил правый слот с тремя взаимоисключающими состояниями: **Stop dictation** (`StopCircleOutlined`, красная, пульсирующая) во время записи; **Mic** (`MicNoneOutlined`) при пустом поле и доступном API; **Send** (адаптивный `IconButton` на `xs` / `Button` на `sm+`) в остальных случаях. Приоритет: Stop → Mic → Send.
  - Interim-текст показывается в конце поля живым; при финальном чанке или завершении распознавания коммитится в `value`. При отправке активный диктант автоматически останавливается, а накопленный interim включается в исходящий текст.
  - Новый опциональный prop `onError?: (message: string) => void`; `ChatPage` пробрасывает в него `setErrorMessage` → существующий `ErrorSnackbar`.
  - Firefox не поддерживает Web Speech API — при `!isSupported` микрофон не рендерится, слот сразу показывает Send.
  - Backend не менялся; новых npm-зависимостей, env-переменных и storage-ключей нет. Аудио обрабатывается браузером (Chrome/Edge — Google, Safari — Apple), в бэкенд не уходит.
- **Импорт сохранённых сессий (JSON / Markdown)**:
  - Новый чистый non-React модуль `frontend/src/utils/importFormats.ts` — зеркало `exportFormats.ts` по слою. Экспортирует `MAX_IMPORT_BYTES = 5 МБ`, типы `ImportFidelity` / `ImportResult`, функции `parseSessionJson` и `parseSessionMarkdown`.
  - **JSON-импорт** (`parseSessionJson`) — lossless: `JSON.parse` → массив → фильтр по `isUIMessage` → предупреждение о числе пропущенных записей. Восстанавливает весь `UIMessage[]` включая `metrics`, `feedback`, `modelId`, `comparePairId`, `timestamp`.
  - **Markdown-импорт** (`parseSessionMarkdown`) — lossy: разбор по `## User` / `## Assistant`, срезание финальных `_Latency…_` / `_Feedback…_` строк (regex по last-paragraph italic), свежие timestamp'ы с шагом 1 мс (критично для `MAX_TURN_JOIN_GAP_MS = 1000` в `chatFilters`). Структура `ProjectPlan`, метрики, compare-пары и подписи моделей **не восстанавливаются** — восстановленный markdown остаётся валидным контекстом для последующих запросов. Возвращает warning про lossy-природу.
  - Новый `frontend/src/utils/fileImport.ts` — зеркало `fileExport.ts` по философии. Экспортирует `supportsFileSystemAccessOpen()`, `openTextFile(htmlAccept, pickerTypes)`, тип `PickedFile`. Сначала пробует `window.showOpenFilePicker` (Chrome/Edge), при отсутствии — fallback `<input type="file">` + событие `cancel`. Отмена пользователем (`AbortError` / `cancel`) → тихий `null`. Локальные типы File System Access API объявлены в файле (без `@types/wicg-file-system-access`).
  - Новый презентационный `frontend/src/components/chat/ImportMenu.tsx` — `IconButton` с иконкой `FileUploadOutlined` + `Menu` с двумя пунктами: `Import session (.json)` / `Import session (.md)`. Props: `{ disabled?, onImport, onImportError }`. Ошибки чтения и парсинга → `onImportError` → `ErrorSnackbar` (в отличие от экспорта, провал импорта **должен** быть виден пользователю).
  - В шапке `ChatPage.tsx` кнопка импорта стоит **отдельно**, сразу справа от существующей кнопки Export (`DownloadOutlined`).
  - `ChatPage.tsx` получил staging-стейт `pendingImport`, обработчики `applyImportedSession` / `handleImport` / `handleConfirmImport` / `handleCancelImport` и второй confirm-`Dialog` «Replace current session?». Импорт **всегда заменяет** текущую сессию: при пустой — применяется сразу, при непустой — сначала показывает диалог с числом импортируемых сообщений и предупреждением о lossy-природе Markdown.
  - `applyImportedSession` сбрасывает `expandedIds`, `searchQuery`, `diffModePairs`, `selectionMode`, `selectedMessageIds`, `filters` и закрывает `FilterSidebar`; синхронизирует `selectedModel` с первым найденным `modelId` среди assistant-сообщений.
  - Импортированный массив подхватывается существующим auto-save effect'ом и пишется в тот же ключ `ai-chat-history`. **Отдельного storage-ключа нет.**
  - В `sessionStorage.ts` type-guard `isUIMessage` теперь экспортируется (`export function isUIMessage`) — единый валидатор для sessionStorage и JSON-импорта. Тело функции не менялось.
- **Backend не менялся.** Новых npm-зависимостей нет (`FileUploadOutlined`, `DataObjectOutlined`, `DescriptionOutlined`, `MicNoneOutlined`, `StopCircleOutlined` уже идут с `@mui/icons-material`). Новых env-переменных нет. Новых storage-ключей нет. `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare-режим, diff-режим, метрики, фильтры, selection mode и промпт-система — без изменений. Старые записи sessionStorage загружаются корректно.

[v.0.12.6]:

- **Типизированные ошибки ИИ в `ErrorSnackbar`**:
  - Новый backend-модуль `backend/src/utils/aiError.ts`: `AIErrorCode` (`RATE_LIMITED` / `QUOTA_EXCEEDED` / `INVALID_API_KEY` / `MODEL_NOT_FOUND` / `UPSTREAM_UNAVAILABLE` / `INVALID_JSON` / `BAD_REQUEST` / `UNKNOWN`), класс `AIProviderError` и функция `classifyUpstreamError(err, providerName)`. `RATE_LIMITED` и `QUOTA_EXCEEDED` разделены по `Retry-After` (порог 60s).
  - `googleProvider.ts` и `openaiCompatibleProvider.ts` после исчерпания retry бросают `classifyUpstreamError(...)` вместо голого `Error`. Retry-политика, `hasYielded` guard, abort-aware `sleep`, JSON-режим — без изменений.
  - `config/aiProviders.ts`: `getProviderForModel()` бросает `AIProviderError('MODEL_NOT_FOUND', ...)` вместо голого `Error`.
  - `chatController.ts`: SSE-payload ошибки расширен аддитивно — `data: {"error":"...","code":"RATE_LIMITED","retryAfterSec":N}`. Проверка `abortController.signal.aborted` идёт **до** классификации — Stop не превращается в ошибку.
  - `middleware/errorHandler.ts`: вне-SSE JSON-ответ получает поле `code`; HTTP-статус берётся из `err.status ?? 500` (413 / 400 → `BAD_REQUEST`, 429 → `RATE_LIMITED`).
  - Новый frontend-модуль `frontend/src/utils/errorMessages.ts` — чистая функция `formatErrorMessage({ code, rawMessage, retryAfterSec })`.
  - `services/api.ts` прогоняет обе ветки (non-OK response и SSE `{error}`) через `formatErrorMessage`. Сигнатура `onError: (message: string) => void` не менялась; `ErrorSnackbar` и `ChatPage` не тронуты.
  - Backward compatible: старый backend → `code === 'UNKNOWN'` → fallback на `rawMessage`; старый клиент → игнорирует новые поля.
- **Снекбар успеха для экспорта и импорта**:
  - Новый презентационный `frontend/src/components/common/SuccessSnackbar.tsx` — зеркало `ErrorSnackbar` (`severity="success"`, top-center, `key={message}` для рестарта таймера автозакрытия).
  - `utils/fileExport.ts` — `saveTextFile()` возвращает `Promise<string | null>`: имя пользовательского выбора в File System Access API (`handle.name`), предложенное имя в Blob-fallback, `null` при отмене. Abort — по-прежнему тихий no-op.
  - `components/chat/ExportMenu.tsx` — новый опциональный prop `onExported?: (filename: string) => void`; вызывается только при успешном сохранении (`savedName !== null`). `onAfterExport` остаётся синхронным.
  - `pages/ChatPage.tsx` — новое состояние `successMessage`, хендлер `handleExported` (`Saved as "<filename>".`), `applyImportedSession` пишет `Imported N message(s).` (обе ветки импорта — пустая сессия и подтверждение). `<SuccessSnackbar>` рендерится рядом с `<ErrorSnackbar>`.
- **Backend**: изменения только в `utils/aiError.ts` (NEW), `services/providers/googleProvider.ts`, `services/providers/openaiCompatibleProvider.ts`, `config/aiProviders.ts`, `controllers/chatController.ts`, `middleware/errorHandler.ts`. Retry-политика, `hasYielded` guard, `StreamChunk` / usage extraction, `stripThinkBlocks` — без изменений.
- **Frontend**: изменения только в `utils/fileExport.ts`, `services/api.ts`, `pages/ChatPage.tsx`, `components/chat/ExportMenu.tsx`; добавлены `utils/errorMessages.ts` (NEW) и `components/common/SuccessSnackbar.tsx` (NEW). `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / preferences — без изменений.
- **Новых npm-зависимостей, env-переменных и storage-ключей нет.** Backend-контракт SSE расширен аддитивно; экспорт и импорт не пишут в storage.

[v.0.12.7]:

- **Навигационная шкала справа (DeepSeek-style)**:
  - Новый презентационный `components/chat/ChatNavRail.tsx` — fixed-rail у правого края вьюпорта (`right: 16`, `lg+`), один маркер на видимый conversation turn. Клик плавно скроллит ленту к сообщению; hover показывает tooltip с началом запроса (~60 символов) или «Orphaned answer #N» (особый маркер `WarningAmberOutlined`). Скрывается на `xs` и в selection mode.
  - Новый чистый модуль `utils/chatNavigation.ts` (`NavAnchor`, `NavAnchorKind`, `buildNavAnchors`, `anchorDomId`) — строится из `messages` + `messageToTurnMap` + `visibleTurnIds`, поэтому автоматически согласован с FilterSidebar.
  - Новый хук `hooks/useScrollSpy.ts` — переписан на `onScroll` + `requestAnimationFrame` + `getBoundingClientRect` (вместо `IntersectionObserver`, который «отставал на один» после `scrollIntoView`). Активен последний anchor с `top <= rootTop + 16`; поведение синхронно с кликом в обе стороны.
  - `MessageRows.tsx` — внешние `Box` строк получили `id={anchorDomId(message.id)}` и `scrollMarginTop: 8px`. Новых props нет.
- **Regenerate / Retry / Edit под ответами и запросами**:
  - **Regenerate** (`RefreshOutlined` в `MessageMetricsBar`) — очищает `content` ответа и перестримивает в тот же `id` с той же моделью. Disabled с tooltip «No matching request», если у ответа нет парного user'а.
  - **Retry** (`RefreshOutlined` в action-row user'а) — для одинокого запроса: создаёт новый assistant-плейсхолдер после user'а и стримит в него. User'у синхронно обновляется `timestamp = Date.now()`, placeholder — `+1ms`, чтобы `MAX_TURN_JOIN_GAP_MS = 1000` в `chatFilters` распознал пару как Complete, а не как два осиротевших turn'а.
  - **Edit** (`EditOutlined` рядом с Delete) — inline `TextField` в пузыре user'а: `Enter` — отправить, `Shift+Enter` — перенос, `Escape` — отмена, кнопки Cancel/Send внизу. При отправке: обновление `content` + `timestamp`, удаление парных assistant'ов, создание новых плейсхолдеров (1 или 2, в зависимости от исторического режима). Downstream сообщения **сохраняются** (scoped edit без truncate).
  - Все три действия **disabled во время стриминга** (`anyStreaming`); Delete остаётся доступным.
  - `ChatPage.tsx`: extract `runStreamToMessage` — единая точка вызова `streamChat()` для `handleSend` / `handleRegenerate` / `handleRetryOrphanedUser` / `handleEditMessage`; `turnInfoByMessage` (`Map<messageId, TurnInfo>`); `computeHasPair(msg)`; 3 новых хендлера.
  - `MessageRows.tsx` — 5 новых props (`hasPair`, `onRegenerate`, `onRetryOrphanedUser`, `onEditMessage`, `anyStreaming`); локальные `isEditing` / `editValue` (не персистятся); hover-revealed action-row (Retry + Edit + Delete).
  - `MessageMetricsBar.tsx` — 2 новых опциональных prop: `onRegenerate?`, `canRegenerate?`.
- **Исправлен runtime-crash `turn.assistantIds is not iterable`**:
  - `turnInfoByMessage` больше не читает `ConversationTurn.user` / `ConversationTurn.assistantIds` (их форма не гарантирована). Map строится из `messages` + `messageToTurnMap` (`mapMessagesToTurns`): сначала сообщения группируются по `turnId`, затем flatten в `messageId -> TurnInfo`.
  - `chatFilters.ts` не менялся — исправление локализовано в `ChatPage.tsx`.
- **Backward compatibility**: `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / export / preferences / metrics — без изменений. Backend не менялся. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.12.8]:

- **Кнопка плавного скролла в самый низ ленты**:
  - Новый презентационный `components/chat/ScrollToBottomButton.tsx` — `Fab` с `KeyboardDoubleArrowDown`, fixed в правом нижнем углу (`right: 24`, `bottom: 96`), видна только когда лента прокручена вверх.
  - Новый хук `hooks/useScrolledUp.ts` — пассивный `scroll`-listener на контейнере с порогом `BOTTOM_THRESHOLD_PX = 32`; возвращает `boolean`, самоостанавливается при unmount.
  - `ChatPage.tsx` подключил хук к `scrollContainerRef` и добавил `handleScrollToBottom` (`container.scrollTo({ top: scrollHeight, behavior: 'smooth' })`).
- **Кнопки копирования в буфер обмена**:
  - Новый чистый модуль `utils/clipboard.ts` — `copyToClipboard(text): Promise<boolean>` с async Clipboard API и fallback на `document.execCommand('copy')` через off-screen `<textarea>`; никогда не бросает.
  - `ChatPage.tsx` получил `handleCopyMessage(id)` — user-запросы копируются как plain text, завершённые assistant-ответы — как Markdown через `normalizeAssistantContentForHistory`; результат уходит в существующие `SuccessSnackbar` / `ErrorSnackbar` (`Copied to clipboard.` / `Failed to copy to clipboard.`).
  - `MessageRows.tsx`: у user-сообщений — иконка **Copy request** (`ContentCopyOutlined`) в hover-row; у завершённых assistant-ответов — **Copy as Markdown** в нижнем футере рядом с per-message Export. Новый prop `onCopy: (id: string) => void` проброшен через все три компонента (`MessageSideContent`, `SingleMessageRow`, `ComparePairRow`).
- **Mermaid-рендер архитектуры прямо в UI**:
  - Новая npm-зависимость `mermaid` — единственный новый пакет за всю линию v0.12.x; попадает в отдельный Vite-чанк благодаря динамическому `import()`.
  - Новый `components/chat/MermaidDiagram.tsx` — ленивый `await import('mermaid')` внутри `useEffect`, `mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'loose' })` (loose-режим безопасен: вход уже прошёл через `escapeMermaidLabel`), уникальный render-id строится из `Date.now()` + module-level счётчика, при ошибке показывается `Alert` + исходный Mermaid-код в `<pre>`-блоке.
  - Новый `components/chat/MermaidViewerDialog.tsx` — модалка (`maxWidth="lg"`, `fullWidth`) с `MermaidDiagram` внутри; при `code === null` рендерит плейсхолдер «No diagram available.»
  - `ChatPage.tsx`: новый `useMemo` `lastPlanMermaidCode` берёт **последний** распарсенный `plan` из `renderedMessages` (переиспользует parse-кэш, без повторного `parseProjectResponse`) и прогоняет через `planToMermaid` из `utils/exportFormats.ts`; кнопка **View diagram** (`AccountTreeOutlined`) в шапке между Stop и Export активна только при `lastPlanMermaidCode !== null` и вне стриминга; tooltip `View architecture diagram` / `No plan available to visualize`.
- **Исправлена ошибка сборки `tsc -b` (TS6133 + TS7006)**:
  - `ChatPage.tsx`: в `useMemo` для `renderedRows` массив зависимостей был записан как `[renderedRows => renderedMessages]` (стрелочная функция) вместо `[renderedMessages]`. Опечатка не проявлялась в dev-режиме (Vite использует esbuild без полного typecheck), но валила `npm run build` на Vercel. Исправлено на корректную ссылку.
- **Backward compatibility**: backend не менялся. `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / export / preferences / metrics — без изменений. Новых env-переменных и storage-ключей нет; новых полей в `UIMessage` нет. Единственная новая npm-зависимость — `mermaid` (frontend).

[v.0.12.9]:

- **Переработана политика авто-скролла ленты** (fixes + новый UX-контракт):
  - Лента больше не «прыгает в самый низ» на любое изменение `messages`. Принудительный скролл срабатывает ровно в трёх случаях: (1) на монтировании и сразу после импорта сессии — прыжок в самый низ; (2) во время активного стриминга — прицельно к user-запросу стримящегося turn'а по верхней границе; (3) при завершении стрима — плавный скролл к user-запросу того же turn'а по верхней границе.
  - Рейтинг, удаление, редактирование, toggle карточки, открытие диалогов, смена поиска и прочие несвязанные изменения больше не двигают скролл.
  - Скролл-эффект переведён на `useLayoutEffect` — прыжок в самый низ при монтировании и импорте происходит до paint, без мигания верхом ленты.
  - Новый `pendingScrollToBottomRef` в `ChatPage.tsx` — одноразовый сигнал «прыгнуть в низ»; устанавливается в `true` на старте и в `applyImportedSession`.
  - Целевой anchor резолвится через `turnInfoByMessage.get(id).userId` (единая точка правды — `chatFilters.ts`); для compare-пар используется anchor левой стороны.
- **Панель фильтров переведена из overlay-Drawer в inline flex-панель**:
  - `FilterSidebar.tsx` больше не использует MUI `Drawer`: панель рендерится как sibling ленты внутри общего горизонтального flex-контейнера в `ChatPage.tsx`.
  - Открытие панели сдвигает чат вправо на её ширину; чат остаётся полностью интерактивным (можно кликать, копировать, читать, экспортировать) без принудительного закрытия фильтров.
  - Анимация ширины через `theme.transitions.create('width', ...)`; `visibility` переключается синхронно с `open` (без transition) — при закрытой панели контент убирается из tab-order и `aria-hidden`.
  - Кнопка фильтров в шапке переведена в toggle-режим (`handleToggleFilters`): повторный клик закрывает открытую панель. Внутренний крестик панели всегда закрывает (`handleCloseFilters`). Добавлен `aria-expanded` на кнопку.
- **Новые фильтры в `FilterSidebar`**:
  - **Kind**: `any` / `plan` / `answer` — фильтр по типу распарсенного ответа. Источник правды — `parsedKinds`, собранный в `ChatPage` из существующего parse-кэша `renderedMessages` (нулевое количество дополнительных `parseProjectResponse`). В `ConversationTurn` добавлены `hasPlan` / `hasAnswer`.
  - **Latency (min/max)**: аналог token-фильтра, но по **максимальной** latency среди assistant-ответов turn'а (`maxLatencyMs`), а не по сумме — compare-пары стримятся параллельно, wall-clock ожидание = самый медленный ответ. Bounds + гистограмма строятся из `latencyValues`.
- **Ползунки с двумя подгоняемыми границами для числовых фильтров**:
  - Новый презентационный `components/chat/RangeFilterControl.tsx` — label + два числовых `TextField` (Min / Max) + гистограмма (20 бакетов) + MUI range `Slider` с двумя thumb'ами + `valueLabelDisplay="auto"`.
  - Применяется и для **Total tokens per turn**, и для **Max latency per turn (ms)**. Bounds вычисляются из данных с floor 1000, чтобы пустая сессия всё равно давала рабочий слайдер.
  - `null` на краю означает «нет фильтра на этом крае» (значение на границе диапазона); возврат thumb'а на границу снова эмитит `null`, чтобы бейдж активных фильтров не загорался на вырожденной выборке.
- **Исправлены баги в ползунках с двумя thumb'ами**:
  - **Live-drag**: `handleSliderChange` теперь обновляет не только локальный state (плавный drag), но и родителя на каждом тике. Поля `Min` / `Max`, бейдж фильтров и `visibleRows` пересчитываются live; Reset корректно синхронизирует локальный state обратно к `boundMin` / `boundMax`.
  - **Атомарный callback**: API `RangeFilterControl` изменён с двух независимых колбэков (`onMinChange` + `onMaxChange`) на единый `onRangeChange(min, max)`. Причина: при live-тике два `setState` через один и тот же stale `filters` closure в `FilterSidebar` перезаписывали друг друга (второй вызов откатывал первый), из-за чего минимум не применялся ни в UI, ни в реальной фильтрации. Теперь одно действие = один `onChange` → одна транзакция `setState`, оба края не могут «обогнать» друг друга.
  - `onChangeCommitted` сохранён как safety-net на release (некоторые input-device'ы не отдают финальный `onChange` для последнего шага drag).
- **Backward compatibility**: `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, backend, env-переменные — без изменений. Новых npm-зависимостей и storage-ключей нет. Persisted state (sessionStorage / localStorage) не менялся. `chatFilters.ts` расширен аддитивно (`KindFilter`, `minLatency`, `maxLatency`, `maxLatencyMs` / `hasPlan` / `hasAnswer` в `ConversationTurn`, опциональный `parsedKinds` в `computeConversationTurns`); `DEFAULT_FILTERS` и `isFiltersActive` / `countActiveFilters` учитывают новые поля, старые значения валидны.

[v.0.13.0]:

- **Per-model quota: двухслойная защита free-tier (per-IP + global per-model)**:
  - Новый backend-модуль `utils/quotaStore.ts` — in-memory fixed-window bucket store (`consume` / `getRemaining` / `getResetAt` / `clearAll`); счётчики сбрасываются при рестарте процесса, Cron-Job.org держит инстанс тёплым.
  - Расширен `config/rateLimits.ts`: добавлены `MODEL_LIMITS` и `DEFAULT_MODEL_LIMIT`. Для каждой Gemini-модели `perIpMax: 2`, `globalMax: 14`; для каждой Groq-модели `perIpMax: 15`, `globalMax: 600`; окно — 24 часа.
  - Новый `middleware/modelQuotaLimiter.ts` — двухфазный:
    - `modelQuotaPeek` — read-only, стоит **первым** в цепочке `/api/chat` (до `burstLimiter`). Отклоняет запрос к уже исчерпанной модели раньше, чем burst-лимитер сможет вернуть `RATE_LIMITED`, — это даёт model-quota сообщению приоритет над burst-лимитами.
    - `modelQuotaConsume` — мутирующий, стоит **последним**. Инкрементирует счётчики только после того, как все общие лимитеры пропустили запрос; запрос, отклонённый burst/sustained/daily/global, не сжигает model-quota.
  - `server.ts`: цепочка `/api/chat` теперь `modelQuotaPeek → burst → sustained → daily → global → modelQuotaConsume`. Оба model-quota middleware всегда активны (dev и prod) — это прямой аналог upstream-квоты.
  - Новый endpoint `GET /api/quota` — read-only снапшот per-IP остатков по всем моделям + правила `MODEL_LIMITS`. Размещён рядом с `/api/health`, вне rate-limit, вне `express.json`.
  - SSE-контракт расширен аддитивно: перед `[DONE]` бэкенд пишет `data: {"quota":{"model":"...","remaining":N,"resetAt":K}}`. Клиент, не знающий про поле, его игнорирует.
- **Отдельные коды ошибок для исчерпания model-quota**:
  - Per-IP истощение → HTTP 429 с `code: "MODEL_QUOTA_EXCEEDED"` и сообщением про дневной лимит конкретной модели.
  - Global истощение → HTTP 429 с `code: "QUOTA_EXCEEDED"` (уже был).
  - `RATE_LIMITED` остаётся только за burst/sustained.
  - `utils/errorMessages.ts`: новая ветка `MODEL_QUOTA_EXCEEDED` с понятным текстом вместо generic «You're sending requests too fast».
- **Визуальный индикатор квоты**:
  - Новый хук `hooks/useQuotaStatus.ts` — `GET /api/quota` на монтировании + `applyStreamQuota(payload)` для live-обновления из SSE.
  - Новый презентационный `components/chat/ModelQuotaBadge.tsx` — `Chip` со счётчиком `N / M`, цвет по остатку (success / warning / error), Popover со списком всех моделей; `model` используется в `aria-label` для доступности.
  - `services/api.ts`: новый `onQuota?: (quota: QuotaPayload) => void` в `StreamChatOptions` и `parseQuotaPayload`.
  - `ChatPage.tsx`: бейдж рядом с селектором модели (single-mode — один, compare-mode — для A и B); после каждого ответа остаток обновляется без round-trip.
  - При отсутствии `/api/quota` (старый backend) бейдж не рендерится, всё остальное работает как раньше.
- **Backward compatibility**: `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / export / preferences / metrics — без изменений. Новых npm-зависимостей и env-переменных нет. SSE-контракт расширен аддитивно.

[v.0.14.0]:

- **Ползунки фильтров различают активные и неактивные метки**:
  - `RangeFilterControl` принимает `RangeMark[]` (`{ value, active }`) вместо `number[]`; гистограмма рисует двухцветные stacked-бары (серый — неактивные, акцент — активные).
  - Активность метки вычисляет `ChatPage` по `visibleTurnIds` (учитываются все фильтры, включая текущий диапазон), поэтому при drag'е за пределы диапазона метки мгновенно сереют.
  - `FilterSidebar` props переименованы: `tokenValues` / `latencyValues` → `tokenMarks` / `latencyMarks`.
- **Кнопка вызова панели фильтров неактивна при пустой сессии**:
  - `IconButton` с `FilterListIcon` теперь `disabled={isStreaming || messages.length === 0}`.
  - Используется `messages.length`, а не `visibleRows.length`: при полностью отфильтрованной сессии пользователь должен иметь возможность открыть панель и сбросить фильтры.
- **Search Session переработан в недиструктивный навигатор по совпадениям (Ctrl+F-style)**:
  - Поиск больше не скрывает сообщения. `visibleRows` не фильтруется по `searchQuery`; плейсхолдер «No messages match your search» удалён.
  - Подсветка совпадений в двух ветках: Markdown — через новый rehype-плагин `rehypeSearchHighlight` (пропускает `<code>` / `<pre>`); структурированные поля плана и user-запросы — через новый `HighlightedText`.
  - Единственный источник истины — DOM: `<mark data-search-match="true" data-message-id="...">`, подсчитываемые `querySelectorAll` в `useLayoutEffect`.
  - В шапке — новый `SearchInput` со счётчиком `x / y`, кнопками Prev/Next (с wrap-around) и `onFocus → select()` (позволяет сразу перезаписать запрос).
  - Слева от `ChatNavRail` — новый `SearchMatchBar` в общем fixed-контейнере: один ряд на anchor, количество совпадений в соответствующем turn'е. Рендерится только при `navRailVisible` и наличии совпадений (наследует `lg+` breakpoint).
  - Навигация по совпадениям: `searchForceExpandedId` — независимый от `expandedIds` state, раскрывающий только текущую карточку. Предыдущая форсированно раскрытая карточка сворачивается автоматически; при очистке поиска пользовательский `expandedIds` не трогается.
  - У свёрнутой `IdeaCard` появляется чип `N matches`, если внутри есть скрытые совпадения; сама карточка от ввода query не раскрывается.
  - CSS-grid transition в `IdeaCard` отключён при активном поиске, чтобы `scrollIntoView` попадал в финальный layout, а не в промежуточный кадр анимации.
- **Исправлена ошибка `ReferenceError: Cannot access 'visibleRows' before initialization`**:
  - Три search-layout-эффекта (подсчёт матчей, навешивание `current-match`, отложенный scroll) ссылались на `visibleRows` в deps, но были объявлены выше `const visibleRows = useMemo(...)` — это TDZ.
  - Эффекты перенесены под `visibleRows` с сохранением порядка `2 → 3 → 4`. Effect 1 (сброс при смене query) остаётся рядом с search-состоянием, так как от `visibleRows` не зависит.
- **Новые файлы (frontend)**:
  - `utils/searchHighlight.ts` — `escapeRegExp`, `splitWithMatches`, `TextPart`.
  - `utils/rehypeSearchHighlight.ts` — rehype-плагин для Markdown-подсветки.
  - `components/chat/HighlightedText.tsx` — inline `<mark>`-обёртка для plain-string полей.
  - `components/chat/SearchInput.tsx` — поиск в шапке со счётчиком и Prev/Next.
  - `components/chat/SearchMatchBar.tsx` — визуальная шкала совпадений слева от `ChatNavRail`.
- **Изменённые файлы (frontend)**:
  - `RangeFilterControl.tsx` / `FilterSidebar.tsx` — контракт `RangeMark[]`, stacked-гистограмма.
  - `MarkdownContent.tsx` / `ChatMessage.tsx` — принимают `query` / `messageId`, условно включают rehype-плагин и `HighlightedText`.
  - `IdeaCard.tsx` — `query` / `messageId` / `forceExpanded` / `matchCount`, чип с числом совпадений, отключение transition при поиске.
  - `MessageRows.tsx` — новый prop `query`, per-side `forceExpanded` / `matchCount`, удалён `isSearching`.
  - `ChatNavRail.tsx` — `position: fixed` вынесен в родительский контейнер в `ChatPage`.
  - `ChatPage.tsx` — search-состояние (`totalMatches`, `matchCountByMessage`, `currentMatchIndex`, `searchForceExpandedId`, `pendingScrollToMatchRef`), навигация, `matchCountByAnchor`, общий fixed-контейнер, disabled фильтра при пустой сессии.
  - `App.tsx` — `GlobalStyles` дополнен стилями `mark[data-search-match]` и `mark.current-match`.
- **Backward compatibility**: `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `chatFilters.ts`, `sessionStorage` / `localStorage`, backend — без изменений. Единственная новая npm-зависимость — `unist-util-visit`. Новых env-переменных и storage-ключей нет.

[v.0.14.1]:

- **Исправлено ложное появление кнопки Scroll-to-bottom**:
  - `ChatPage.tsx` получил состояние `feedHasOverflow`, вычисляемое в `useLayoutEffect` по `messages` / `visibleRows` + `ResizeObserver` (закрывает удаление, фильтрацию и resize окна).
  - `ScrollToBottomButton` рендерится только при `isScrolledUp && feedHasOverflow && messages.length > 0`.
  - Хук `useScrolledUp` и его контракт не менялись — вся защита локализована в оркестраторе.
  - Кнопка больше не появляется на пустой сессии, при полностью отфильтрованной ленте и при контенте, не создающем скроллбар.
- **Diff-режим: интерактивные тултипы вместо статичной легенды**:
  - Убрана нижняя `Typography`-подпись «Orange = unique to this side…» в `DiffPlanCard.tsx`.
  - Добавлен helper `DiffTooltip`: `unique` → «Unique to this side», `different` → «Same key, different content», `shared` → child рендерится без обёртки.
  - Обёрнуты все leaf-элементы: summary-буллиты, stack-опции, list-элементы, risks и содержимое table-ячеек.
  - `itemStatusSx` / `cellStatusSx` получили `transition` + `&:hover` с усилением фона (`rgba(..., 0.3)`).
  - Введён отдельный `areaStatusSx` для Stack area (без hover) — при наведении на option подсвечивается только option, а не родительская area.
- **Удалён экспорт в `schema.sql` и `openapi.yaml`**:
  - Из `utils/exportFormats.ts` удалены `planToSql` / `planToOpenApi`, а также поддерживающие хелперы `DATA_SECTION_KEYWORDS`, `API_SECTION_KEYWORDS`, `titleMatches`, `looksLikeDataSection`, `looksLikeApiSection`, `toIdentifier` и импорты `ProjectSection` / `ProjectTableSection`.
  - Из `components/chat/ExportMenu.tsx` удалены пункты меню, обработчики `exportSql` / `exportOpenApi` и неиспользуемые иконки `StorageOutlinedIcon` / `ApiOutlinedIcon`.
  - Меню экспорта сокращено с шести до четырёх пунктов: `Session as Markdown`, `Session as JSON`, `Last plan as README.md`, `Last plan as Mermaid diagram`.
  - `utils/fileExport.ts`, `ChatPage.tsx`, `planToMarkdown` / `planToReadme` / `planToMermaid` / `sessionToMarkdown` / `sessionToJson` / `findLastPlan` и Mermaid-просмотрщик — без изменений.
- **Delete для ответов ИИ перенесён в футер рядом с Copy и Export**:
  - В `MessageRows.tsx` убран `showDeleteButton`; введены `showUserDeleteButton` (user-only, остаётся в hover-панели) и `showAssistantDeleteButton` (футер).
  - В `showAssistantFooter` добавлена третья иконка `DeleteOutlined` с tooltip «Delete message» — рядом с `ContentCopyOutlined` (Copy as Markdown) и `DownloadOutlined` (Export this message).
  - `showActionRow` теперь опирается на `showUserDeleteButton`: для assistant-сообщений hover-панель не рендерится вовсе (в ней не остаётся ни одной кнопки).
  - Поведение `onDelete`, selection mode и правила скрытия во время стриминга — без изменений.
- **Backward compatibility**: backend не менялся; новых npm-зависимостей, env-переменных и storage-ключей нет. `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / metrics / preferences — без изменений. `fileExport.ts` и `ChatPage.tsx` в части экспорта не тронуты. Persisted state не менялся.

[v.0.14.2]:

- **AI-generated plan title**:
  - `ProjectPlan` расширен обязательным полем `title: string` — короткий (2–6 слов) заголовок проекта на языке пользователя, сгенерированный моделью.
  - `IdeaCard.tsx`: шапка карточки рендерит `plan.title` вместо ранее захардкоженного `"Development Plan"`; заголовок проходит через `HighlightedText`, поэтому матчи поиска подсвечиваются прямо в шапке.
  - `DiffPlanCard.tsx`: шапка рендерит `plan.title` с суффиксом `" (diff view)"` вместо ранее захардкоженного `"Development Plan (diff view)"`.
  - `parseProjectPlan.ts`: новый `parseTitle()` с fallback на `'Development Plan'` для legacy-сессий и импортов, где поле отсутствовало — обратная совместимость сохранена.
  - `systemPrompt.ts`: `title` добавлен в JSON-контракт MODE 1 с явными правилами (2–6 слов, язык пользователя, запрет generic-фраз вроде "Development Plan" / "Project Plan"); поле упомянуто в language policy как user-facing контент.
  - `googleProvider.ts`: `title` добавлен в `RESPONSE_SCHEMA.properties` и в массив `required` — нативный сэмплер Gemini жёстко ограничен схемой, без поля модель физически не смогла бы его вернуть; в `description` указано возвращать пустую строку в режиме `answer`. Retry-политика, `hasYielded` guard и `StreamChunk` — без изменений.
  - `chatPageHelpers.normalizeAssistantContentForHistory`: Markdown-представление плана для API-истории использует `plan.title` как заголовок (`## <title>` вместо `## Development Plan`).
  - `exportFormats.ts`: `planToMarkdown` выводит `plan.title` как заголовок верхнего уровня и сдвигает секции на один уровень вниз (иерархия документа сохранена); `planToReadme` переиспользует `level=1` (без избыточного `"# Project Plan"`); `planToMermaid` использует `plan.title` как подпись корневого узла (`escapeMermaidLabel` применяется).
- **Sticky-шапка раскрытой карточки**:
  - В `IdeaCard.tsx` и `DiffPlanCard.tsx` шапка обёрнута в `Box` с `position: 'sticky'; top: 0; zIndex: 1; bgcolor: 'background.paper'` при `expanded === true`; при `expanded === false` — `position: 'static'`.
  - Шапка «прилипает» к верхнему краю scroll-контейнера ленты (`Paper` в `ChatPage`) и остаётся видимой, пока содержимое карточки в поле зрения. Sticky-контракт ограничен самой карточкой (`Card` = containing block), поэтому шапка никогда не выходит за нижнюю границу и уходит вверх вместе с карточкой.
  - `sx.overflow: 'clip'` на `Card` заменяет дефолтный MUI `overflow: hidden`: сохраняет визуальный клиппинг `borderRadius`, но не создаёт новый scroll-контейнер, из-за которого `position: sticky` перестал бы отслеживать скролл ленты.
- **Backward compatibility**: `UIMessage`, SSE-контракт, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / export / metrics / preferences / search / quota — без изменений. `ProjectPlan.title` расширяет тип аддитивно; парсер всегда заполняет поле (fallback `'Development Plan'`), поэтому старые persisted-сессии и Markdown-импорты валидны. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.14.3]:

- **Collapse-to-summary scroll — принудительный скролл к сворачиваемой карточке**:
  - При сворачивании карточки плана, если секция Summary в момент клика находится вне видимой области ленты, выполняется плавный `scrollIntoView` к строке карточки (по верхней границе вьюпорта).
  - Если Summary уже видна в момент клика — принудительный скролл не выполняется (видимость измеряется через `getBoundingClientRect` до перерисовки collapsed-состояния).
  - Исключение: карточка, являющаяся последней визуальной строкой ленты (single-card), — скролл пропускается, т.к. после сворачивания Summary и так становится видимой (ниже ничего нет, выталкивать нечего).
  - Compare-pair строки исключением не считаются: одна сторона при сворачивании не уменьшает высоту строки (другая держит её), поэтому Summary может остаться скрытой — скролл выполняется.
  - Force-expanded карточка (раскрытая поисковым навигатором через `searchForceExpandedId`) визуально не сворачивается при клике — принудительный скролл пропускается.
- **Fix: принудительный скролл при сворачивании правой карточки compare-пары**:
  - Ранее работал только для левой карточки пары, потому что `ComparePairRow` эмитит якорный DOM-id (`anchorDomId(...)`) только на левой стороне; сворачивание правой карточки приводило к no-op.
  - Добавлен хелпер `resolveRowAnchorId(messageId)` в `ChatPage.tsx`: для сообщения с непустым `comparePairId` возвращает id первого сообщения пары (совпадает с anchor `ComparePairRow`); для одиночного сообщения — сам `messageId`. Используется и в новом scroll-механизме, и в `handleToggleCard`.
- **Fix: скролл запускается только после завершения анимации сворачивания**:
  - Ранее принудительный скролл стартовал на следующем кадре одновременно с ~250 мс CSS-grid анимацией сжатия карточки, из-за чего лента заметно тряслась.
  - Введена константа `COLLAPSE_SCROLL_DELAY_MS = 1000` (полная секунда): скролл стартует через `setTimeout` только после того, как карточка полностью осела.
  - При активном поиске (query непустой) CSS-grid transition отключён в `IdeaCard`; в этом случае сохраняется мгновенный путь (`delayMs === 0`, `requestAnimationFrame`), т.к. анимации нет и ждать нечего.
- **Cancellation pending collapse-scroll**:
  - Новый `pendingCollapseScrollCancelRef` хранит замыкание-отмену (`cancelAnimationFrame` или `clearTimeout`).
  - Новый клик по карточке отменяет предыдущий запланированный скролл — выполняется только последнее действие.
  - Unmount-cleanup отменяет отложенный скролл, если компонент размонтирован до его срабатывания.
- **`IdeaCard.tsx`: атрибут `data-summary-id`**:
  - Обёртка секции Summary получила `data-summary-id={messageId}` — используется `ChatPage` для измерения видимости Summary при сворачивании.
  - `DiffPlanCard.tsx` этот атрибут намеренно не получает: в diff-режиме принудительный скролл не выполняется (querySelector возвращает `null`, обработчик выходит без побочных эффектов).
- **Backward compatibility**: backend не менялся; новых npm-зависимостей, env-переменных и storage-ключей нет. `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / export / metrics / preferences / search / quota — без изменений. Правки локализованы в `frontend/src/pages/ChatPage.tsx` и `frontend/src/components/chat/IdeaCard.tsx`.

[v.0.15.0]:

- **OpenRouter как третий провайдер (free-tier)**:
  - В `backend/src/config/aiProviders.ts` добавлена запись `openrouter` с `sdk: 'openai-compatible'`, `baseURL: 'https://openrouter.ai/api/v1'`, `apiKeyEnvVar: 'OPENROUTER_API_KEY'`, `models: []` (whitelist динамический).
  - `ProviderConfig` расширен опциональными полями `defaultHeaders?: Record<string, string>` (для `HTTP-Referer` / `X-Title` атрибуции OpenRouter) и `extraBodyParams?: Record<string, unknown>` (для `provider.require_parameters: true`, форсирующего роутинг только на JSON-совместимые эндпоинты).
  - `openaiCompatibleProvider.ts` пробрасывает `config.defaultHeaders` в `new OpenAI({...})` и `config.extraBodyParams` в `extra_body` тела запроса. Для Groq оба поля `undefined` — поведение не меняется.
  - `getProviderForModel()` теперь помимо явного поиска по `providers.*.models` возвращает `providers.openrouter` для любой модели с суффиксом `:free` — эвристика для динамических free-моделей, не требующая знания whitelist.
- **Динамический whitelist для OpenRouter free-моделей**:
  - Новый backend-модуль `services/openrouterModels.ts` — in-memory кэш (TTL 6 часов) списка моделей из `GET https://openrouter.ai/api/v1/models` с фильтром по `id.endsWith(':free')` + наличию `structured_outputs` / `response_format` в `supported_parameters`. Обрезается до `MAX_FREE_MODELS = 3`, недостающие слоты заполняются из `FALLBACK_MODELS` (3 хардкод-модели, известные как JSON-совместимые). Экспортирует `getOpenRouterFreeModels()` (async, никогда не бросает) и `getCachedOpenRouterFreeModels()` (синхронный снимок для `/api/quota`). Конкурентные вызовы coalesced через `inflightRequest`.
  - Новый маршрут `routes/modelRoutes.ts` — `GET /api/models/openrouter-free` возвращает `{ success: true, data: OpenRouterFreeModel[] }` с ровно `MAX_FREE_MODELS` записями. Монтируется на `/api/models` в `server.ts` до `express.json` и всех лимитеров. При неожиданном исключении возвращает 200 с пустым массивом.
  - `server.ts`: добавлен warm-up fetch whitelist в `app.listen` callback (`void getOpenRouterFreeModels().catch(...)`) для прогрева кэша на холодном старте; `/api/quota` расширен итерацией `getCachedOpenRouterFreeModels()` — динамические модели попадают в `limits` и `remaining` без отдельного эндпоинта.
- **Per-IP лимит 2 запроса на OpenRouter-модель**:
  - В `config/rateLimits.ts` добавлена константа `OPENROUTER_FREE_LIMIT: ModelLimitRule = { perIpMax: 2, globalMax: 14, windowMs: DAY_MS }`.
  - Введена функция `getModelLimitRule(model)`: точный `MODEL_LIMITS[model]` → `model.endsWith(':free') → OPENROUTER_FREE_LIMIT` → `DEFAULT_MODEL_LIMIT`. Применяется к любой модели из динамического whitelist без необходимости обновлять `MODEL_LIMITS`.
  - `middleware/modelQuotaLimiter.ts` (`modelQuotaPeek` / `modelQuotaConsume`) резолвит правило через `getModelLimitRule` вместо прямого lookup — `MODEL_QUOTA_EXCEEDED` (per-IP) и `QUOTA_EXCEEDED` (global) коды сохранены.
- **Frontend: динамический список моделей через modelRegistry**:
  - `types/chat.ts`: добавлен `AvailableModel = { value: string; label: string }`. `AVAILABLE_MODELS` объявлен как `readonly AvailableModel[]` и содержит **только** 7 статических моделей (3 Groq + 4 Google). Три хардкод-OpenRouter-записи удалены. Инвариант «`AVAILABLE_MODELS[0].value` = backend `DEFAULT_MODEL` = `'openai/gpt-oss-120b'`» сохранён.
  - Новый `utils/modelRegistry.ts` — module-level registry (`Map<value, label>` + `dynamicModels: AvailableModel[]` + `snapshot`). Экспортирует `registerDynamicModels(models)` (идемпотентный), `getModelLabel(modelId)` (возвращает `''` для `undefined`, raw id для неизвестных), `getAllModels()` (кэшированный snapshot, пересобирается только при изменении registry), `subscribe(fn)` (для `useSyncExternalStore`). Статические модели регистрируются на module-load.
  - Новый `hooks/useOpenRouterModels.ts` — fetch `GET /api/models/openrouter-free` на mount. При успехе маппит и регистрирует в registry через `registerDynamicModels`; при ошибке логирует в `console.error`, UI остаётся работоспособным со статическим списком. `BASE_URL` резолвится по той же схеме, что в `services/api.ts` / `useBackendHealth.ts`.
  - `pages/chatPageHelpers.ts`: `getModelLabel(modelId?)` делегирует в `modelRegistry.getModelLabel`; обёртка сохраняет старое поведение `'Assistant'` для `undefined`. `AVAILABLE_MODELS` остаётся импортированным для `DEFAULT_COMPARE_MODEL_A` / `DEFAULT_COMPARE_MODEL_B`.
  - `pages/ChatPage.tsx`: вызывает `useOpenRouterModels()` на верхнем уровне; три места с `AVAILABLE_MODELS.map(...)` (Single, Compare A, Compare B) заменены на `getAllModels().map(...)`. `AVAILABLE_MODELS` остаётся импортированным для `selectedModel` initial value. Вся остальная логика без изменений.
  - `ModelQuotaBadge` автоматически покрывает OpenRouter-модели — `/api/quota` уже возвращает их в `limits` и `remaining`, отдельного UI-элемента для OpenRouter не требуется.
- **Переменные окружения и деплой**:
  - `backend/.env.example`: добавлен `OPENROUTER_API_KEY` (обязателен для работы OpenRouter-моделей, минимум один из трёх ключей для старта сервера).
  - Render: в Environment Variables нужно добавить `OPENROUTER_API_KEY` (перед деплоем v0.15.0).
  - Vercel: изменений нет — фронтенд пересобирается автоматически.
- **Backward compatibility**: `UIMessage`, `StreamChunk`, `TokenUsage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / export / metrics / preferences / search — без изменений. SSE-контракт расширен только за счёт ранее добавленных `usage` / `quota` payload'ов. Старые сессии с `modelId` неизвестной модели валидны — `getModelLabel` вернёт raw id. Новых npm-зависимостей нет (`fetch` — built-in, OpenAI SDK уже установлен). Новых storage-ключей нет. Единственная новая env-переменная — `OPENROUTER_API_KEY` (опциональна, но без неё OpenRouter-модели не работают).

[v.0.15.1]:

- **Модель `gemini-flash-latest` полностью удалена из проекта**:
  - Удалена из `backend/src/config/aiProviders.ts` (`providers.google.models[]`) и из `backend/src/config/rateLimits.ts` (`MODEL_LIMITS`); `providers.google.defaultModel` переведён на `gemini-3.8-flash`.
  - Удалена из `frontend/src/types/chat.ts` (`AVAILABLE_MODELS`); список сократился с 7 до 6 записей (3 Groq + 3 Google).
  - Причина — модель дублировала `gemini-3.8-flash` (алиас резолвился в тот же upstream), занимая отдельный bucket в `MODEL_LIMITS` без функциональной ценности.
  - `DEFAULT_COMPARE_MODEL_B` (`chatPageHelpers.ts`) автоматически сместился на `gemini-3.8-flash` (первый `gemini-*` в обновлённом списке); `DEFAULT_COMPARE_MODEL_A` = `openai/gpt-oss-120b` — без изменений. Инвариант «`AVAILABLE_MODELS[0].value` = backend `DEFAULT_MODEL` = `openai/gpt-oss-120b`» сохранён.
  - Legacy-сессии с `modelId: 'gemini-flash-latest'` загружаются корректно: `getModelLabel` возвращает raw id (чип показывает `gemini-flash-latest`); Regenerate / Retry / Edit возвращают типизированный `MODEL_NOT_FOUND` через существующий `classifyUpstreamError`, `ErrorSnackbar` показывает понятное сообщение.
  - Новых npm-зависимостей, env-переменных, storage-ключей и эндпоинтов нет; SSE-контракт, `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse` — без изменений.
- **Плавная подсветка неактивных делений навигационной шкалы `ChatNavRail`**:
  - В `ChatNavRail.tsx` pill-маркеры получили `className="nav-rail-mark"`; на 22×12 hit-box добавлен `&:hover .nav-rail-mark { bgcolor: 'text.secondary' }` (rgba(255,255,255,0.7) в тёмной теме вместо `divider` ≈ 0.12).
  - Плавность обеспечивает уже существующий `transition: 'all 120ms ease'` — дополнительный CSS не нужен.
  - Иерархия яркости сохранена: `divider` (idle) → `text.secondary` (hover) → `primary.main` (active); активный маркер визуально доминирует за счёт цвета. Orphan-иконка ⚠ hover-эффектом не затронута (не `nav-rail-mark`).
  - Компонент остаётся презентационным (`memo`, без состояния); props, tooltip, click/keyboard-навигация — без изменений.
- **Backward compatibility**: `UIMessage`, `StreamChunk`, `TokenUsage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / export / metrics / preferences / search / quota, backend SSE-контракт — без изменений. Persisted state не менялся. Правки локализованы в `backend/src/config/aiProviders.ts`, `backend/src/config/rateLimits.ts`, `frontend/src/types/chat.ts`, `frontend/src/components/chat/ChatNavRail.tsx`.

[v.0.16.0]:

- **Fix: per-client-IP quota enforcement (quota leak across browser tabs)**:
  - Жалоба: открытие приложения во второй вкладке выдавало свежую per-IP квоту — бейдж Gemini оставался на `1` даже после двух запросов. Render-логи: `pid: 85` (один процесс), но `req.ip` циклился между Render-internal адресами (`10.199.247.25` / `10.196.239.65` / `10.194.102.1`) на каждом запросе, тогда как реальный клиент в `x-forwarded-for[0]` (`128.124.208.152`) был стабилен.
  - Причина: `req.ip` резолвился в socket-адрес Render edge, не стабильный per-client. Каждый запрос попадал в новый per-IP bucket — per-IP квота не срабатывала для всех per-IP-слоёв (model quota, burst, sustained, daily, global).
  - Новый backend-модуль `utils/clientIp.ts`: `getClientIp(req)` строит стабильный client IP из `X-Forwarded-For`, отсчитывая `TRUSTED_PROXY_HOPS` (default `2` = Cloudflare + Render edge) записей **справа** (спуф-устойчиво); fallback на `req.ip` при коротком XFF. `isPrivateAddress(addr)` — read-only hint только для диагностического лога.
  - `middleware/modelQuotaLimiter.ts`: `modelQuotaPeek` и `modelQuotaConsume` строят per-IP ключи через `getClientIp(req)`, не `req.ip`. Global-ключи `global:${model}`, коды `MODEL_QUOTA_EXCEEDED` / `QUOTA_EXCEEDED`, `res.locals.quota` — без изменений.
  - `server.ts`: `app.set('trust proxy', 2)` (было `1`); `/api/quota` тоже использует `getClientIp(req)`, чтобы бейдж совпадал с middleware. Без обеих правок general-лимитеры (burst/sustained/daily/global) обходились тем же способом.
  - `DEBUG_QUOTA` (опционально) — структурные `[quota]`-логи на каждой фазе (`pid`, `rawIp`, `clientIp`, `clientIpLooksPrivate`, `xff`, `model`, `ipKey`, `globalKey`, `remaining`, `note`). Off по умолчанию, no-op при выключенном флаге.
  - Новые опциональные env: `DEBUG_QUOTA`, `TRUSTED_PROXY_HOPS` (default `2`). Обе на бэкенде; в prod можно не задавать.
- **Fix: production-only React error #321 (Invalid hook call) on ChatPage load through VPN proxy**:
  - Симптом: в production через VPN-прокси — `Minified React error #321` на первом `useState` внутри `ChatPage`. В стеке — `ChatPage-<hash>.js` резолвится к другому экземпляру React, чем `index-<hash>.js`. Локальный dev не воспроизводил (один бандл, без прокси). `npm ls react react-dom` показал одну `react@19.3.0` / `react-dom@19.3.0`, так что причина — chunk-graph resolution, а не дубликаты пакетов.
  - Шаг 1 (`vite.config.ts`): `resolve.alias` для `react`, `react/jsx-runtime`, `react/jsx-dev-runtime`, `react-dom`, `react-dom/client`, `react-dom/server` — anchored regex (`/^react$/` и т.д.) на абсолютные `node_modules`-пути; `resolve.dedupe` сохранён вторым слоем; `optimizeDeps.include` содержит те же entry-точки. `__dirname` через `fileURLToPath(import.meta.url)` (ESM-safe). Локальный dev и prod используют один и тот же граф.
  - Шаг 2 (`App.tsx`, окончательный фикс): `ChatPage` импортируется **статически** вместо `React.lazy`. Lazy-чанк — единственное, что VPN-прокси мог рассинхронизировать; статический импорт убирает границу. `LoadingSpinner`, `lazy`, `Suspense` удалены из `App.tsx`. Health gate (`useBackendHealth`), `ErrorBoundary`, `GlobalNavBar`, `globalStyles`, dark theme — без изменений.
  - Осознанное отступление от правила v0.12.0 («ChatPage только через `React.lazy`»): до появления гарантии atomic-инвалидации кэша ассетов на уровне прокси/деплоя — static import. Возврат — по инструкции в разделе 7.
- **Fix: browser-translator / extension `removeChild` crash**:
  - Симптом: `Failed to execute 'removeChild' on 'Node'` при заходе через VPN. Причина — мутация DOM браузерным переводчиком или расширением (VPN ни при чём, только совпал по времени).
  - `index.html`: `<meta name="google" content="notranslate" />` — opts the page out of Google / Microsoft Translator (первичная защита).
  - `main.tsx`: идемпотентный patch `Node.prototype.removeChild` — при `child.parentNode !== this` возвращает `child` вместо `throw` (защита от остальных DOM-мутирующих расширений). Guard `__removeChildPatchedByApp__` на прототипе — не даёт дважды обернуть при HMR.
  - React unmount с целым DOM-деревом не затронут: патч срабатывает только на «уже отсоединённых» узлах.
- **Backward compatibility**: `UIMessage`, `StreamChunk`, `TokenUsage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / export / metrics / preferences / search, SSE-контракт — без изменений. Новых npm-зависимостей нет. Новые опциональные env: `DEBUG_QUOTA`, `TRUSTED_PROXY_HOPS`. Первый деплой: `TRUSTED_PROXY_HOPS` можно не задавать (default `2` уже правильный для текущей цепочки); `DEBUG_QUOTA` включать только при диагностике. `ChatPage.tsx` в чанк `ChatPage-<hash>.js` **больше не выносится** — это ожидаемое поведение v0.16.0, а не регрессия.

[v.0.16.1]:

- **Fix: бейдж квоты остаётся актуальным при аборте запроса до начала стриминга**:
  - `backend/src/controllers/chatController.ts` теперь эмитит per-IP снапшот квоты (`data: {"quota": ...}`) **первым** SSE-событием сразу после установки SSE-заголовков — вместо прежнего эмита только перед терминальным маркером `[DONE]`. `res.locals.quota` (уже заполненный `modelQuotaConsume`) несёт точное пост-списательное состояние, поэтому клиент узнаёт об уменьшении счётчика сразу после того, как запрос принят.
  - Удалён эмит квоты перед `[DONE]`, чтобы `onQuota` вызывался ровно один раз на запрос; `applyStreamQuota` не вызывается дважды для одного стрима.
  - `frontend/src/pages/ChatPage.tsx` (`runStreamToMessage`): добавлен per-request флаг `quotaReceived`, выставляемый в `true` внутри `onQuota`. В `finally`-блоке, если ни один quota-payload так и не пришёл (ранний abort до первого SSE-чанка, сетевая ошибка, JSON-ответ с ошибкой до старта SSE), вызывается `refreshQuota()` из `useQuotaStatus` — выполняется существующий `GET /api/quota`, и бейдж синхронизируется с авторитетным серверным счётчиком. Успешные стримы, получившие квоту первым событием, fallback не триггерят (лишнего round-trip нет). В compare-режиме каждая половина пары ведёт свой `quotaReceived` независимо.
  - `frontend/src/hooks/useQuotaStatus.ts` — **без изменений**. Хук уже экспортирует `refresh()`, который переиспользуется fallback'ом; `applyStreamQuota` и effect на `GET /api/quota` при монтировании не тронуты.
  - SSE-контракт остаётся обратно совместимым: `data: {"quota": ...}` — по-прежнему опциональный payload. Клиенты, которые его игнорируют, не замечают разницы; клиенты, которые его знают, получают его раньше. Старый бэкенд + новый клиент: квота приходит на `[DONE]`, `quotaReceived` становится `true`, лишнего refresh нет. Новый бэкенд + старый клиент: квота приходит первой, обрабатывается ровно как раньше.
  - Почему не клиентский пессимистичный декремент: `modelQuotaPeek` / burst / sustained / daily / global лимитеры могут отклонить запрос **до** того, как отработает `modelQuotaConsume` — списания не было, а локальный декремент показал бы меньшее значение. `GET /api/quota` авторитетен и не дрейфует.
  - Backward compatibility: **новых npm-зависимостей нет**, **новых env-переменных нет**, **новых storage-ключей нет**. `UIMessage`, `StreamChunk`, `TokenUsage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, compare / diff / selection / filters / import / export / metrics / preferences / search, форма ответа `GET /api/quota` — без изменений. Правки локализованы в `backend/src/controllers/chatController.ts` и `frontend/src/pages/ChatPage.tsx`.

[v.0.16.4]:

- **Централизация интерфейса чата и вынос скроллбара за его пределы**:
  - Ширина области чата (шапка, лента сообщений и инпут) ограничена `maxWidth: 900` и отцентрирована по горизонтали.
  - Вертикальный скроллбар полностью вынесен на правый край экрана (как скроллбар страницы). Лента сообщений находится внутри центрированного контейнера, а прокрутка осуществляется внешним `Box` с `overflowY: 'auto'` и шириной `100%`.
- **Глобальный рефакторинг состояния и композиции Shell (v0.16.2)**:
  - Состояние `messages`, `isStreaming` и `promptSettings` поднято в `AppShell` (`App.tsx`) для обеспечения единого источника правды и передачи через props.
  - Компонент `SessionDashboard` перенесен из `ChatPage` в центр `GlobalNavBar` (в шапку страницы).
  - Логика автосохранения истории в `sessionStorage` перенесена из `ChatPage` в `App.tsx`.
  - Удален дублирующий крупный заголовок «AI Project Architect» из `ChatPage` (бренд остался только в `GlobalNavBar`).
  - Информационный блок «Your data is stored only in this browser tab» перенесен под поле ввода `ChatInput`, отцентрирован, лишен рамки и оформлен уменьшенным шрифтом (`variant="standard"`).
- **Исправления верстки MUI v9 (v0.16.3)**:
  - Системные layout-пропсы (`alignItems`, `justifyContent`), напрямую переданные в `Stack`/`Box`, перенесены внутрь `sx` в компоненте `GlobalNavBar` — устранены предупреждения React DOM в консоли браузера.

[v.0.16.8]:

- **Редизайн панели метрик и действий под ответами ИИ**:
  - Метрики (latency, tokens) выровнены ровно по центру.
  - Слева сгруппированы кнопки лайк/дизлайк с отступом от края.
  - Справа сгруппированы кнопки копирования, регенерации, экспорта и удаления (все имеют одинаковый размер и стиль, как у регенерации).
  - Старый нижний футер действий в `MessageRows.tsx` удален.
- **Глобальная реструктуризация макета страницы чата (Left Sidebar)**:
  - Добавлена левая боковая панель шириной 320px.
  - Поиск, Clear history и Expand/Collapse all перенесены в верхнюю левую часть.
  - Переключатель Compare (заменен на иконку `CallSplit`), бейджи квот и селекторы моделей перенесены в нижнюю левую часть (на один уровень с инпутом).
  - Селекторы моделей ограничены шириной 290px с обрезкой длинных названий (ellipsis) и появлением тултипа при наведении.
- **Центрирование интерфейса и выравнивание элементов**:
  - Для идеального центрирования чата справа добавлен симметричный пустой блок-распорка шириной 320px.
  - Верхняя панель инструментов, лента сообщений и поле ввода выровнены по единому центру (maxWidth: 900px) с помощью flex-спейсеров.
  - Чат-инпут и предупреждение о приватности вынесены за пределы скролл-контейнера и жестко зафиксированы внизу.
- **Исправление работы скроллбаров**:
  - Вертикальный скроллбар вынесен к самому правому краю экрана (как скроллбар страницы) благодаря flex-структуре внешнего контейнера.
  - Добавлены `overflowX: 'hidden'` и `scrollbarGutter: 'stable'` для полного предотвращения горизонтальной прокрутки и визуальных артефактов на пересечении осей.

[v.0.17.2]:

- **Глобальная реструктуризация макета и перенос панели инструментов**:
  - Панель инструментов (фильтры, диаграмма, экспорт, импорт, настройки промпта, кнопка Stop) полностью перенесена из `ChatPage` в `GlobalNavBar`.
  - Кнопки сгруппированы в три кластера с одинаковыми отступами: (1) Настройки, Фильтры, Диаграмма; (2) Импорт, Экспорт; (3) Stop (при стриминге) и GitHub.
  - Глобальное состояние UI (фильтры, выбранные модели, открытие диалогов, режим выделения) поднято в `AppShell` (`App.tsx`) для проброса в навбар.
- **Идеальное центрирование блока чата и симметрия боковых панелей**:
  - Центральный блок (лента и инпут) обернут в `flex: 1` контейнер с `justifyContent: 'center'`.
  - Убран `flexShrink: 0` с центрального блока, чтобы на узких экранах он не выталкивал 320px правый спейсер за пределы экрана.
  - Убран `px: 2` с внешнего контейнера левой панели и перенесен на дочерние элементы — это гарантирует абсолютную ширину в 320px, симметричную правой пустой зоне.
  - Для ленты сообщений добавлен `scrollbarGutter: 'stable both-edges'` для предотвращения смещения контента скроллбаром.
- **Обновление навигационной шкалы (`ChatNavRail`)**:
  - Расстояние между метками (маркерами ходов) увеличено в 2 раза (`gap: '8px'`).
  - Цвет неактивных меток изменен на `#4C4C4C`.
- **Перемещение кнопки скролла вниз**:
  - Кнопка `ScrollToBottomButton` перенесена над полем ввода (`position: 'absolute'`, `bottom: '100%'`).
  - Теперь кнопка динамически подстраивается под изменение высоты `ChatInput`, не перекрывая его.
- **Редизайн панели действий под ответами ИИ (`MessageMetricsBar`)**:
  - Цвет иконок действий (копирование, регенерация, экспорт, удаление) изменен на `inherit`, чтобы соответствовать неактивным кнопкам лайк/дизлайк.
  - Расстояние между кнопками действий уменьшено в 1.5 раза (`gap: 0.33`).

[v.0.17.5]:

- **Тонкая подстройка раскладки чата**:
  - `ScrollToBottomButton` сдвинута влево (`right: 24 → 64`) и вниз ближе к инпуту (`mb: 2 → 0.5`).
  - Левая панель и оба симметричных правых спейсера расширены с 320 до 360 px — больше места поисковику и селекторам моделей.
  - `maxWidth` трёх `FormControl` выбора модели поднят с 290 до 320 px.
  - Вертикальные отступы вокруг предупреждения о приватности поджаты (финальные значения после ручной доводки: `Alert mt: 0.75`, `input area pb: 0`, `left sidebar pb: 3.5`) — селектор модели остаётся выровнен с `ChatInput`.
- **Уменьшенная и отцентрированная иконка предупреждения о приватности**:
  - `LockOutlinedIcon` уменьшена до `sx={{ fontSize: '0.8rem' }}` (≈ 12.8 px) вместо `fontSize="small"` (20 px).
  - На корневом `Alert` добавлен `alignItems: 'center'` — иконка выровнена по центру строки текста.
- **Диагональное позиционирование всех выпадающих списков** (кроме отдельного `ImportMenu`):
  - Все три `Select` выбора модели (Single / Model A / Model B) открываются вниз-вправо (`MenuProps.anchorOrigin = bottom-right`, `transformOrigin = top-left`) через общий `modelSelectMenuProps`.
  - `ExportMenu` (`Menu`) получил то же `anchorOrigin` / `transformOrigin` — меню не перекрывает свой триггер.
  - `ModelQuotaBadge` (`Popover`) получил `anchorOrigin = bottom-right` — поповер не перекрывает родительский `Chip`.
  - Пункты «Import session (...)» внутри `ExportMenu` наследуют позиционирование родительского меню; отдельный компонент `ImportMenu` намеренно не менялся.
- **Единая иконочная кнопка Send вместо адаптивной пары**:
  - В `ChatInput` удалён дуальный контрол отправки (`IconButton` на `xs` + `Button` с подписью «Send» на `sm+`). Остался один `IconButton` с `SendIcon`; размер и отступы идентичны кнопке микрофона.
  - Импорт `Button` из `ChatInput` удалён.
- **Стриминговый Stop перенесён из `GlobalNavBar` в `ChatInput`**:
  - `ChatInput` получил props `onStop: () => void` и `isStreaming: boolean`; слот действия переключается по приоритету **Stop dictation → Streaming Stop → Mic → Send**.
  - Streaming Stop — `IconButton` с `StopCircleOutlinedIcon` (`color="error"`), того же размера, что Mic / Send.
  - В `ChatPage` добавлен `handleStopStreaming` (`abortControllerRef.current?.abort()`), прокинутый как `onStop` в `ChatInput`.
  - Из `GlobalNavBar` удалены prop `onStop`, JSX-блок Stop-кнопки и импорты `Button` / `StopCircleOutlinedIcon`; `isStreaming` сохранён — по-прежнему управляет disabled-состоянием Tune / Filter / Mermaid / Import / Export.
  - В `App.tsx` убран `onStop` из `<GlobalNavBar>`; `abortControllerRef` по-прежнему передаётся в `ChatPage`.

[v.0.17.6]:

- **Исправлен баг: нижняя метка `ChatNavRail` не становилась активной**:
  - Причина: `useScrollSpy` выбирал последнюю метку с `top <= rootTop + 16`. На максимальном скролле `top` последнего turn'а физически не доезжает до band-top, если последний turn короче вьюпорта (типичный случай — короткий `answer` или свёрнутая `IdeaCard`). После v0.16.4–v0.16.8 (скролл на внешний `Box`, инпут вне скролл-контейнера) «хвост» контента ниже последнего turn'а исчез — баг стал детерминированным.
  - Решение: в `useScrollSpy.compute()` добавлен bottom-of-scroll special case. Новая константа `BOTTOM_THRESHOLD_PX = 24`; при `scrollTop >= maxScrollTop - BOTTOM_THRESHOLD_PX` и `maxScrollTop > BOTTOM_THRESHOLD_PX` активной считается последняя метка (стандартный паттерн DeepSeek / GitHub / Notion). Работает и для клика по нижней метке (`scrollIntoView` упирается в `maxScrollTop`), и для ручного скролла в самый низ.
  - Верхние / средние метки, клик по любой метке, скролл в самый верх, не-скроллящийся фид (`maxScrollTop <= 24`) — поведение идентично v0.17.5.
- **Оконный режим шкалы `ChatNavRail` при большом количестве меток**:
  - Если общее количество меток > 9, шкала показывает окно из 9 меток, отцентрированное на активной (`RAIL_ACTIVE_RADIUS = 4`); при дефиците с одной стороны разница добавляется к противоположной (clamp сам обрабатывает `activeIdx - 4` и `maxStart`).
  - Сверху и снизу окна появляются компактные стрелки `IconButton` (▲ / ▼) с `disabled`-состоянием, когда скрытых меток с этой стороны нет. Клик прокручивает окно на ≤ 5 меток (`RAIL_SCROLL_STEP = 5`).
  - Окно автоцентрируется только когда active выходит за его пределы (скролл ленты, клик по метке). Ручное перелистывание стрелками окно не сбрасывает — можно просматривать скрытые метки.
  - Высота стрелок (`ARROW_BOX_SIZE = 22`) и их позиция в `ChatNavRail` и `SearchMatchBar` совпадают — обе панели остаются row-aligned в общем fixed-контейнере. В `SearchMatchBar` `gap` исправлен с `'4px'` на `'8px'` (комментарий «same row gap as ChatNavRail» наконец соответствует коду).
- **Суммарные бейджи совпадений на стрелках `SearchMatchBar` в режиме поиска**:
  - На строке ▲ / ▼ в `SearchMatchBar` выводится сумма совпадений по скрытым меткам с этой стороны (тот же стиль, что и per-marker бейджи: число + оранжевая точка). Бейджи реактивны к изменению query, слайсу окна и текущим фильтрам.
  - В `ChatNavRail` стрелки кликабельные (`IconButton`), в `SearchMatchBar` — чисто визуальная строка без click (контракт «purely visual» сохранён).
- **Изменённые файлы**:
  - `frontend/src/hooks/useScrollSpy.ts` — bottom-of-scroll fix + константа `BOTTOM_THRESHOLD_PX`.
  - `frontend/src/components/chat/ChatNavRail.tsx` — новые props `showArrows`, `hasHiddenAbove`, `hasHiddenBelow`, `onScrollUp`, `onScrollDown`; рендер стрелок; константа `ARROW_BOX_SIZE`.
  - `frontend/src/components/chat/SearchMatchBar.tsx` — новые props `showArrows`, `hasHiddenAbove`, `hasHiddenBelow`, `hiddenAboveMatchCount`, `hiddenBelowMatchCount`; рендер бейджей на строках стрелок; `gap` исправлен на `'8px'`.
  - `frontend/src/pages/ChatPage.tsx` — константы `RAIL_WINDOW_SIZE` / `RAIL_ACTIVE_RADIUS` / `RAIL_SCROLL_STEP`; `railWindowStart` state; `useLayoutEffect` автоцентрирования; `visibleAnchors`, `hasHiddenAbove/Below`, `hiddenAbove/BelowMatchCount`; обработчики `handleRailScrollUp/Down`; расширенные props у двух презентационных компонентов.
- **Backward compatibility**: вся существующая логика (`handleSend`, `runStreamToMessage`, `handleRegenerate`, `handleRetryOrphanedUser`, `handleEditMessage`, scroll policy, search, filters, compare, selection, export, import, dialogs, streaming, metrics) сохранена байт-в-байт. При ≤ 9 метках `visibleAnchors === navAnchors` (тот же reference), стрелки не рендерятся, поведение идентично v0.17.5. `UIMessage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, SSE-контракт, backend — без изменений. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.17.8]:

- **Визуальные ограничения карточек планов**:
  - Карточки ограничены max-width 430 px и центрированы в ленте.
  - Всё содержимое ниже sticky-заголовка (названия разделов + тела) центрировано.
  - Пункты Summary имеют общую вертикальную линию маркеров ровно в 20 px левее самой широкой строки (`width: fit-content` + `paddingLeft: 20px` + `mx: auto`).
  - Risks отображаются только как обычный центрированный текст (без иконок, без маркеров списка, без суффикса severity вида «[high]»).
  - Панель метрик / действий под планом автоматически наследует ту же ширину 430 px.
- **Markdown-ответы**:
  - Тело сохраняет полную доступную ширину (размер не тронут).
  - Тело центрировано в области чата, а текстовое содержимое внутри выровнено по правому краю (`textAlign: 'right'`).
- **Политика языка и содержания system-промпта**:
  - Каждая человекочитаемая строка, которая появляется в карточке плана (title, summary, области stack, названия/заметки опций, заголовки секций, заголовки колонок, содержимое ячеек/списков, заголовки и описания рисков), теперь должна быть на языке последнего сообщения пользователя. Предыдущее исключение «только английский для UI-меток» снято.
  - Заголовки рисков не должны содержать маркеры severity; severity остаётся только в опциональном поле `severity`.
  - Секции ограничены поверхностым архитектурным уровнем. Запрещены схемы сущностей уровня реализации, списки конкретных полей, типизированные колонки и детальные блоки «Database Entities» / «API Endpoints».
- **UI-полировка**:
  - Декоративная иконка, которая раньше стояла перед заголовком плана в sticky-шапке IdeaCard, удалена (иконки разделов сохранены).

[v.0.17.9]:

- **Локализованные заголовки основных секций в карточках планов**:
  - Системный промпт, парсер и тип `ProjectPlan` теперь требуют объект `labels` (`summary` / `stack` / `risks`), написанный на языке пользователя.
  - `IdeaCard` отображает эти заголовки вместо захардкоженных английских строк; для старых (legacy) ответов используются классические английские fallback-значения.
  - Подсветка поиска продолжает работать на локализованных заголовках.
- **Кнопки действий пользовательских сообщений перенесены под тело сообщения**:
  - Кнопки Copy / Retry / Edit / Delete больше не позиционируются абсолютно поверх пузыря; они отображаются в обычном потоке документа под содержимым сообщения и по-прежнему появляются при наведении.
- **Уточнено выравнивание Markdown-ответов**:
  - Тело ответа (`Paper`) центрируется по ширине области чата.
  - Текст внутри Markdown-ответов выравнивается по левому краю.
- **Исправления сборки (TS6133)**:
  - Удалена неиспользуемая функция `severityColor` и её импорт из `IdeaCard`.
  - В `ChatPage` неиспользуемый проп `setPendingImport` переименован через алиас, удалён мёртвый колбэк `handleCompareModeChange` (и ставший ненужным импорт `ChangeEvent`).

[v.0.17.12]:

- **Улучшено выравнивание элементов ответов и Compare-режима**:
  - Бейдж названия модели над телом Markdown-ответа выровнен по центру.
  - В Compare-режиме карточки выравниваются к внутренним краям своих колонок: расстояние между ними определяется межколоночным промежутком, а не свободной шириной ленты.
- **Переработана панель фильтров (`FilterSidebar`)**:
  - Ширина панели уменьшена с 300 до **255 px** (дополнительное сокращение на 15%); на узких экранах ширина адаптивно ограничивается доступным пространством.
  - Длинные названия пунктов и моделей переносятся на следующие строки без горизонтальной прокрутки.
  - Подписи Integrity сокращены до `Complete` и `Orphaned`; пояснения вынесены в подсказки, открывающиеся при наведении на информационные значки.
  - Скроллбар панели использует общий `globalScrollbarStyles`; горизонтальная прокрутка отключена.
  - Названия пунктов фильтров выровнены по левому краю, заголовки разделов (Feedback, Kind, Mode, Integrity, Models, Total tokens per turn, Max latency per turn) — по центру.
  - Сохранены существующая логика фильтрации, обработчики, атомарное обновление диапазонов Min/Max и адаптивное поведение панели.
- **Backward compatibility**: изменения ограничены презентационным слоем frontend (`MessageRows.tsx`, `FilterSidebar.tsx`). Контракты API/SSE, backend, `UIMessage`, структура хранения `sessionStorage` / `localStorage`, алгоритмы фильтрации и состояние диалога не изменялись. Новых зависимостей, env-переменных и storage-ключей нет.

[v.0.17.15]:

- **Добавлен горизонтальный режим отображения карточек планов**:
  - В карточке появилась отдельная кнопка с горизонтальной стрелкой для переключения между вертикальным и горизонтальным режимами.
  - В горизонтальном режиме карточка расширяется до 1000 px, а дополнительные секции отображаются в двух колонках; последняя нечётная секция занимает всю ширину и центрируется.
  - Вертикальная и горизонтальная кнопки управляют независимыми режимами раскрытия: переключение между режимами не приводит к сворачиванию карточки, повторное нажатие активной кнопки сворачивает её.
  - Состояние режимов учитывается при поиске, командах «Развернуть всё» / «Свернуть всё», удалении сообщений, импорте и очистке истории.
  - В Compare-режиме сохранено адаптивное выравнивание карточек; для Diff-режима отдельная горизонтальная раскладка не добавлялась.
- **Улучшены анимации горизонтального режима**:
  - Поворот горизонтальной стрелки замедлен с 200 до 400 мс.
  - Анимации расширения карточки и родительского контейнера, перемещения заголовка и раскрытия секций выполняются за 500 мс.
  - Плавное появление и исчезновение содержимого занимает 360 мс.
  - Добавлено временное состояние перехода, сохраняющее нужную длительность анимации при закрытии карточки.
  - Вертикальные анимации сохранены без изменений: 200 мс для стрелки, 250 мс для раскрытия и 180 мс для появления содержимого.
- **Исправлен цвет разделителей горизонтальной раскладки**:
  - Разделители между секциями теперь используют точное значение `theme.palette.divider`, совпадающее с цветом обводки карточки.
  - Цвет границ колонок и строк задаётся явным значением `1px solid`, исключая появление белых разделителей из-за стандартных значений MUI.
- **Backward compatibility**: изменения ограничены frontend-компонентами `ChatPage.tsx`, `MessageRows.tsx` и `IdeaCard.tsx`. Логика генерации ответов, парсинг планов, API/SSE-контракты, backend, структура сообщений и механизмы хранения истории не изменялись. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.18.0]:

- **Переработано окно System Prompt**:
  - Информационное сообщение перенесено во всплывающую подсказку, открывающуюся при наведении на иконку рядом с заголовком.
  - Список шаблонов и описание выбранного шаблона размещены на одной горизонтальной линии; описание выровнено по левому краю и вертикальному центру списка.
  - Высота окна уменьшена на 200 px (максимальная высота — 640 px) с адаптацией под доступную высоту экрана.
  - Внешняя прокрутка окна отключена; прокрутка содержимого промпта сохранена внутри текстового поля.
- **Исправлены ошибки и проблемы компоновки System Prompt**:
  - Устранена причина React warning о некорректной передаче `alignItems` в DOM: параметры выравнивания задаются через `sx` в соответствии с MUI v9.
  - Исправлено переполнение текстового поля и его скроллбара за границы компонента; добавлены ограничения размеров и корректное распределение пространства во flex-контейнере.
  - Исправлено вертикальное выравнивание описания шаблона.
- **Backward compatibility**: изменения ограничены frontend-компонентом `SystemPromptViewer.tsx`. Существующая логика выбора шаблонов, редактирования, сброса, применения и закрытия окна сохранена. Backend, API/SSE-контракты, системные промпты, структура сообщений, механизмы хранения и глобальные стили скроллбаров не изменялись. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.18.4]:

- **Унифицировано оформление стеклянного интерфейса (Glassmorphism)**:
  - Добавлен общий модуль `frontend/src/styles/glass.ts` с переиспользуемыми параметрами стеклянных поверхностей: `GLASS_SURFACE_OPACITY = 0.56` и `glassBackdropSx` (`blur(18px) saturate(145%)`).
  - Все компоненты со стеклянным оформлением приведены к единому стилю окна **Architecture diagram**: согласованы размытие заднего плана, прозрачность и визуальное оформление поверхностей.
  - Полупрозрачная навигационная панель наслаивается на фон страницы; остальные компоненты с фоновыми поверхностями используют единое стеклянное оформление с обводками.
  - Исходная цветовая палитра и RGB-составляющие цветов сохранены; изменяется только прозрачность поверхностей. Фон страницы (`PAGE_GRADIENT`), размеры и расположение компонентов не изменялись.
- **Устранены лишние фоновые слои в области чата**:
  - У основного контейнера ленты сообщений отключены фоновая заливка, граница, тень и размытие. Сообщения больше не отделяются от фона дополнительной прямоугольной подложкой.
  - У предупреждения под `ChatInput` удалены фон, граница, тень и размытие. Текст уведомления, иконка и функциональность сохранены.
- **Backward compatibility**: изменения ограничены frontend-слоем и визуальным оформлением компонентов. Логика генерации, стриминг, API/SSE-контракты, backend, структура сообщений, режимы Compare/Diff, механизмы хранения истории и настройки промпта не изменялись. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.18.8]:

- **Добавлен анимированный фон с объёмными объектами (AnimatedBackground)**:
  - Реализованы металлические сферы, хромированное кольцо, стеклянные формы и размытые световые акценты с многослойной композицией и плавной CSS-анимацией появления, перемещения и растворения.
  - Объекты размещаются преимущественно за центральным блоком интерфейса, создавая дополнительную глубину и визуальное размытие через стеклянные поверхности.
  - Добавлены холодные цветовые акценты (голубой, циановый, фиолетовый) и усиленные световые блики с отдельной настройкой пиковой яркости.
  - Реакция объектов на движение курсора полностью удалена; анимация работает независимо от положения указателя.
- **Добавлено управление анимацией фона**:
  - В левую панель под `Expand All` добавлена кнопка включения/отключения анимации.
  - Состояние сохраняется в `localStorage` (`ai-background-animation-enabled`); по умолчанию анимация включена.
  - Отключение анимации не затрагивает остальные элементы интерфейса.
- **Исправлена внешняя прокрутка страницы**:
  - Устранены лишние горизонтальный и вертикальный скроллбары окна браузера и белый квадрат на их пересечении.
  - Внутренняя прокрутка областей приложения сохранена.
- **Backward compatibility**: изменения ограничены frontend-слоем (`AnimatedBackground.tsx`, `AnimatedBackground.css`, `backgroundAnimation.ts`, `App.tsx`, `ChatPage.tsx`, `index.css`). Логика генерации, стриминг, API/SSE-контракты, backend, структура сообщений, Compare/Diff, история чата и настройки промпта не изменялись. Новых npm-зависимостей и env-переменных нет. Добавлен один независимый ключ `localStorage` для настройки анимации.

[v.0.18.10]:

- **Расширена область прокрутки чата**:
  - Верхняя граница ленты сообщений теперь проходит под глобальной навигационной панелью, а нижняя — под `ChatInput`, не выходя за его нижнюю границу.
  - Для реализации используется CSS Grid: лента охватывает строки сообщений и поля ввода, при этом `ChatInput` остаётся в обычном потоке, а уведомление о конфиденциальности — за пределами прокрутки.
  - Боковые панели и вспомогательные блоки сохраняют прежнее вертикальное расположение.
- **Скорректировано поведение закреплённых заголовков карточек**:
  - Заголовки раскрытых `IdeaCard` и `DiffPlanCard` закрепляются непосредственно под навигационной панелью при прокрутке.
  - Для обеих карточек используется общая CSS-переменная `--global-nav-bar-height`.
- **Адаптирована логика прокрутки и навигации по сообщениям**:
  - `scroll-padding-top` учитывает область навигационной панели.
  - Обновлены проверки видимости элементов и определение активного сообщения в `useScrollSpy`, чтобы сохранить корректную работу прокрутки и навигационных маркеров.
- **Backward compatibility**: изменения ограничены шестью frontend-файлами (`App.tsx`, `GlobalNavBar.tsx`, `ChatPage.tsx`, `IdeaCard.tsx`, `DiffPlanCard.tsx`, `useScrollSpy.ts`). Исходная логика сообщений, генерации, стриминга, API/SSE, backend, Compare/Diff и хранения истории сохранена. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.18.11]:

- **Исправлена прокрутка ленты чата**:
  - Лента корректно проходит под глобальной навигационной панелью и областью `ChatInput`, сохраняя доступ к сообщениям в верхней и нижней частях.
  - Добавлен динамический нижний отступ через `ResizeObserver`, учитывающий фактическую высоту области ввода.
  - Последнее сообщение вместе с кнопками отделено от `ChatInput` расстоянием **24 px**.
  - Скорректированы высота содержимого и расчёт переполнения, чтобы короткие чаты не получали искусственную область прокрутки.
- **Улучшен нативный скроллбар**:
  - Настроены ширина интерактивной области (12 px), оформление ползунка и состояния hover/active.
  - Исправлены границы прокрутки относительно навигационной панели.

[v.0.18.12]:

- **Исправлена коллизия скроллбара с областью ChatInput**:
  - Устранён перехват событий мыши полноширинными контейнерами нижней панели, включая нижнюю часть ползунка.
  - Обработка pointer events ограничена реальными интерактивными элементами ввода и кнопками.
- **Восстановлено исходное стеклянное оформление ChatInput**:
  - Убран `clipPath`, ограничивавший область отрисовки и нарушавший визуальное отображение фона с градиентом и `backdrop-filter`.
  - Сохранена доступность элементов управления без перекрытия области взаимодействия со скроллбаром.
- **Backward compatibility**: изменения локализованы в `frontend/src/pages/ChatPage.tsx`. Сохранены исходная логика сообщений, генерации, стриминга, навигации, Compare/Diff и хранения истории. Backend, API/SSE-контракты и структура данных не изменялись. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.18.14]:

- **Улучшено оформление пользовательских сообщений и кнопки прокрутки**:
  - Цвет текста сообщений пользователя изменён на белый.
  - `ScrollToBottomButton` получила стандартное стеклянное оформление и белую иконку.
- **Исправлено горизонтальное выравнивание SessionDashboard**:
  - Dashboard центрирован относительно горизонтальной оси области чата за счёт симметричного распределения пространства между левой и правой областями `GlobalNavBar`.
  - Вертикальное положение, расположение и функциональность Dashboard сохранены.
- **Добавлено динамическое отображение кнопок действий под ответами ИИ**:
  - Кнопки Like / Dislike, Copy, Regenerate, Export и Delete появляются при наведении на область ответа и дополнительную зону вокруг неё (6 px).
  - Отображение также поддерживается при клавиатурном фокусе; на устройствах без hover кнопки остаются доступными.
  - Метрики latency и tokens остаются постоянно видимыми.
- **Backward compatibility**: изменения ограничены frontend-компонентами (`MessageRows.tsx`, `MessageMetricsBar.tsx`, `ScrollToBottomButton.tsx`, `GlobalNavBar.tsx`, `IdeaCard.tsx`, `DiffPlanCard.tsx`, `glass.ts`). Backend, API/SSE-контракты, логика генерации и стриминга, структура сообщений, Compare/Diff и механизмы хранения истории не изменялись. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.18.16]:

- **Добавлена расширенная панель управления фоновой анимацией**:
  - Основной переключатель открывает отдельную панель с кнопками включения/отключения анимации, паузы/возобновления, ползунком прозрачности (0–100%) и сбросом настроек.
  - По умолчанию анимация включена, не приостановлена и использует исходную прозрачность.
  - Все пользовательские настройки сохраняются в `localStorage` и восстанавливаются после перезагрузки страницы. Существующий ключ `ai-background-animation-enabled` сохранён для обратной совместимости.
- **Улучшено отображение переключателя анимации**:
  - В свёрнутом состоянии отображается только иконка (ширина 36 px); при наведении или клавиатурном фокусе кнопка плавно расширяется до 204 px.
  - При открытой панели настроек кнопка остаётся развёрнутой. Текст полностью помещается в пределах кнопки.
  - Удалена всплывающая подсказка при наведении.
- **Исправлена совместимость иконок с MUI v9**:
  - Устаревшие импорты `PauseCircleOutline` и `PlayCircleOutline` заменены на `PauseCircleOutlineOutlined` и `PlayCircleOutlineOutlined`.
- **Backward compatibility**: изменения ограничены frontend-компонентами (`App.tsx`, `ChatPage.tsx`, `AnimatedBackground.tsx`, `AnimatedBackground.css`, `utils/backgroundAnimation.ts`). Backend, API/SSE-контракты, логика генерации и стриминга, структура сообщений, Compare/Diff, история чата и настройки промпта не изменялись. Новых npm-зависимостей и env-переменных нет.

[v.0.18.20]:

- **Уменьшены кнопки действий и добавлена возможность открывать диаграмму конкретного плана (v0.18.17)**:
  - Размер кнопок действий под сообщениями уменьшен примерно до 20×20 px (`padding: 3px`, иконки `14px`), расстояние между действиями ответов ИИ сокращено (`gap: 0.33` → `0.16`).
  - Добавлена кнопка Architecture diagram между Copy и Regenerate, доступная только под ответами типа `plan`. Диаграмма открывается для конкретного сообщения, включая каждую сторону Compare.
- **Добавлены экспорт диаграмм в PNG и иконки AI-провайдеров (v0.18.18)**:
  - В Architecture diagram добавлена кнопка Save PNG с выбором расположения файла через File System Access API и fallback на стандартное скачивание. Используется Canvas с масштабом 2x.
  - Удалены текстовые обозначения `(Groq)`, `(Google)`, `(OpenRouter)` из названий моделей; вместо них добавлены соответствующие иконки провайдеров.
  - Динамические модели OpenRouter отделены от статических моделей разделителем `Dynamic models`. Изменения применены ко всем селекторам Single / Compare A / Compare B.
- **Исправлен PNG-экспорт и переработан переключатель Diff mode (v0.18.19)**:
  - Устранена ошибка `Tainted canvases may not be exported`: для экспорта используется отдельный Mermaid-рендер с `htmlLabels: false`, а SVG очищается от внешних ресурсов, импортируемых таблиц стилей и внешних CSS-ссылок. Исходное отображение диаграммы не изменяется.
  - Переключатель Diff mode заменён одной кнопкой-иконкой `DifferenceOutlined`. Состояние отображается цветом (`primary` / `default`), название вынесено в tooltip. Исходная логика переключения сохранена.
- **Добавлены уведомления о сохранении и квадратное отображение Architecture diagram (v0.18.20)**:
  - После успешной записи PNG через File System Access API появляется `SuccessSnackbar`. При стандартном скачивании отображается уведомление о начале загрузки.
  - Окно Architecture diagram стало квадратным, с максимальной стороной 640 px (соответствует высоте System Prompt) и автоматической адаптацией к размерам экрана.
  - Область отображения диаграммы также стала квадратной. SVG центрируется и масштабируется с сохранением пропорций.
  - PNG формируется на квадратном холсте с центрированием диаграммы без растягивания.
  - Генерация Mermaid-диаграмм переведена на направление сверху вниз (`flowchart TB`).
- **Backward compatibility**: изменения ограничены frontend-компонентами и утилитами. Backend, API/SSE-контракты, логика генерации и стриминга, структура сообщений, механизмы хранения истории и настройки промптов не изменялись. Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.19.4]:

- **Переработана компоновка Architecture diagram**:
  - Используется ELK-layout с направлением сверху вниз (`flowchart TB`).
  - Реальные категории технологического стека и секции плана соединяются непосредственно с корневым узлом проекта; опции остаются дочерними узлами своих категорий.
  - Удалены искусственные промежуточные узлы группировки (`Stack group 1/2/3`, `Sections`), благодаря чему структура диаграммы стала компактнее и логически связнее.
- **Добавлено интерактивное управление Architecture diagram**:
  - Реализованы кнопки Zoom in, Zoom out и Reset view. Диапазон масштаба — от 50% до 400% с шагом 25%.
  - Добавлено перемещение диаграммы зажатием ЛКМ и перетаскиванием, а также перемещение одним пальцем и масштабирование двумя пальцами на сенсорных устройствах.
  - Полупрозрачные кнопки управления расположены в правом верхнем углу и отображаются при наведении на область диаграммы или получении ею клавиатурного фокуса.
- **Улучшено отображение уведомлений и информации под ChatInput**:
  - `SuccessSnackbar` выводится через MUI `Portal` с повышенным `z-index`, поэтому успешные уведомления отображаются поверх модальных окон, включая Architecture diagram.
  - Иконка замка рядом с сообщением о хранении данных заменена на `InfoOutlined`. При наведении появляется tooltip с уточнением: внешний AI-провайдер может использовать пользовательские запросы для улучшения или обучения моделей в соответствии со своими политиками и настройками, при этом сам сервис не хранит данные чата на своих серверах.
  - Справа от сообщения о хранении данных добавлено предупреждение: `AI-generated responses may contain errors. Verify important information.`
  - Между информационными сообщениями используется точечный разделитель `·`, соответствующий разделителю в `MessageMetricsBar`.
- **Backward compatibility**:
  - Изменения локализованы во Frontend (`MermaidDiagram.tsx`, `exportFormats.ts`, `ChatPage.tsx`, `SuccessSnackbar.tsx`).
  - Backend, API/SSE-контракты, структура `ProjectPlan`, логика генерации и стриминга, хранение истории чата и настройки промптов не изменялись.
  - Новых npm-зависимостей, env-переменных и storage-ключей нет.

[v.0.19.5]:

- **Индикатор прогресса генерации ответа**:
  - Вместо пустой мигающей строки до получения первого токена отображаются `Generating response…` и горизонтальная анимированная шкала `LinearProgress`.
  - После получения первого токена индикатор заменяется обычным отображением ответа с мигающим курсором.
  - После завершения генерации индикатор и курсор скрываются.
  - Процентный прогресс не используется, поскольку итоговая длина ответа заранее неизвестна.
  - Изменён только `components/chat/ChatMessage.tsx`. SSE, API и backend не затрагивались.

[v.0.19.6]:

- **Добавлена локализация EN/RU**:
  - Созданы `translations/en.json` и `translations/ru.json`, содержащие одинаковую структуру из 244 ключей.
  - Добавлены `LanguageContext.tsx`, `translations/index.ts` и `LanguageSwitcher.tsx`.
  - Реализован `useLanguage()` с функцией `t(key, params)` для получения переводов и подстановки динамических параметров.
  - Добавлен переключатель EN/RU в правой части интерфейса, расположенный на уровне поисковика.
  - Выбранный язык сохраняется в `localStorage` под ключом `ai-project-architect-language`. По умолчанию используется EN.
  - Локализованы основные элементы интерфейса, уведомления, ошибки, настройки, фильтры, экспорт/импорт, карточки планов и вспомогательные компоненты.
  - Английский JSON является источником типизации переводов; отсутствующие ключи разрешаются через fallback на EN.
  - Системные промпты, API-контракты, идентификаторы моделей и протокольные значения не переводятся.

[v.0.19.7]:

- **Динамическая ширина кнопок верхней левой панели**:
  - Добавлен переиспользуемый хук `hooks/useExpandedLabelWidth.ts`, измеряющий фактическую ширину локализованной подписи относительно английского эталона.
  - Реализовано автоматическое расширение кнопок Search Session, Clear history, Expand/Collapse all и управления фоновой анимацией.
  - Исходная ширина сохраняется, если перевод не превышает английский эталон.
  - Для Search Session ширина рассчитывается исключительно по placeholder `Search session`, независимо от введённого пользователем текста.
  - При переключении языка и изменении состояния кнопок ширина пересчитывается.
  - В `ChatInput.tsx` добавлен отдельный ключ `chat.inputPlaceholder` со значением `Describe your project idea...` вместо повторного использования полного описания `chat.describeIdea`.
  - Добавленный ключ синхронизирован в EN/RU.

[v.0.19.8]:

- **Исправлен React Maximum update depth exceeded при работе поиска**:
  - Устранены повторные обновления состояния, возникавшие при синхронизации результатов поиска в `ChatPage.tsx`.
  - Добавлена проверка фактического изменения результатов перед записью нового состояния.
  - Предотвращены лишние обновления при неизменившихся результатах поиска.
  - В `SearchInput.tsx` добавлена защита от повторной передачи идентичного значения.
  - Сохранены подсветка совпадений, счётчик, навигация Prev/Next, локализация и динамическая ширина поисковика.
  - Исправление не изменяет API, SSE, структуру сообщений и механизм хранения истории.

[v.0.19.9]:

- **Добавлены испанская и французская локализации (ES/FR)**:
  - Созданы `translations/es.json` и `translations/fr.json` на основе английского каталога.
  - Локали зарегистрированы в `translations/index.ts` и добавлены в `LanguageSwitcher.tsx`.
  - Во все языковые каталоги добавлены названия новых языков.
  - Структура каталогов синхронизирована: 246 ключей, все параметры подстановки сохранены.

[v.0.19.10]:

- **Добавлены немецкая и китайская (упрощённая) локализации (DE/ZH-CN)**:
  - Созданы `translations/de.json` и `translations/zh-CN.json`.
  - Новые локали зарегистрированы в `translations/index.ts` и добавлены в `LanguageSwitcher.tsx`.
  - Названия новых языков добавлены во все существующие каталоги.
  - Все шесть локализаций (EN/RU/ES/FR/DE/ZH-CN) синхронизированы: по 248 ключей, включая параметры подстановки.
  - Сохранены существующие `LanguageContext`, `useLanguage()`, fallback на EN и сохранение выбранного языка в `localStorage` (`ai-project-architect-language`).
  - Backend, API/SSE-контракты, бизнес-логика и зависимости не изменялись.
  - **i18n полностью реализован**: прежние указания об отложенной локализации больше не актуальны.

[v.0.19.12]:

- **Добавлено управление отображением Session Dashboard**:
  - Дашборд теперь можно сворачивать и раскрывать: по умолчанию он скрыт, а на экранах `md+` (от 900 px) отображается полупрозрачная стрелка, выступающая из верхнего края экрана.
  - При раскрытии дашборд плавно появляется сверху; стрелка перемещается под него, меняет направление и становится видимой при наведении или клавиатурном фокусе.
  - Кнопка переключения отображает только стрелку — без фона, рамки и тени.
  - На экранах меньше `md` дашборд и переключатель не отображаются. Сам дашборд по-прежнему появляется только при наличии метрик сессии.
  - Состояние сохраняется в `localStorage` (`ai-session-dashboard-expanded`); по умолчанию — скрыт.
- **Добавлено закрытие предупреждений под Chat Input**:
  - Справа от двух предупреждений добавлена кнопка закрытия, скрывающая оба предупреждения одновременно.
  - Состояние закрытия хранится только в React и не сохраняется в браузерном хранилище: после перезагрузки страницы предупреждения возвращаются.
  - После закрытия содержимого сохраняется минимальная высота строки `24px`, поэтому Chat Input и соседние компоненты не смещаются.
  - Подсказка и доступное имя кнопки локализованы.
- **Добавлено сворачивание левой панели инструментов**:
  - По умолчанию отображаются поисковик, удаление истории, управление раскрытием карточек и настройками анимации.
  - Под кнопкой управления анимацией добавлена прозрачная стрелка влево. Нажатие плавно перемещает всю группу за левый край экрана.
  - После полного скрытия группы на месте поисковика появляется стрелка вправо, возвращающая панель.
  - Стрелки не имеют фона и обводки. Переход учитывает `prefers-reduced-motion`.
  - Панель и переключатели доступны только при ширине экрана от `1300px`.
  - Состояние сохраняется в `localStorage` (`ai-left-toolbar-expanded`); по умолчанию — панель открыта.
- **Локализация и backward compatibility**:
  - Все новые подсказки и подписи добавлены во все шесть локализаций: EN/RU/ES/FR/DE/ZH-CN.
  - Добавлены отдельные ключи `localStorage` для состояния Session Dashboard и левой панели инструментов. Существующий `ai-prompt-settings` не изменён.
  - Закрытие предупреждений не создаёт дополнительных ключей хранения.
  - Изменения ограничены frontend: `GlobalNavBar.tsx`, `ChatPage.tsx`, `utils/sessionDashboardStorage.ts`, `utils/leftToolbarStorage.ts` и `translations/*.json`.
  - Backend, API/SSE-контракты, генерация ответов, история чата, настройки промпта и зависимости не изменялись.

[v.0.19.14]:

- **Добавлено мобильное меню управления интерфейсом**:
  - Переключатель языка на мобильных экранах заменён кнопкой с тремя точками.
  - Меню управляет тремя независимыми панелями: **Model Selection** (выбор моделей и связанные элементы), **Chat Operations** (поиск, очистка истории, раскрытие карточек и управление анимацией), **Language Selection** (переключатель языка).
  - Каждый пункт позволяет отдельно показывать и скрывать соответствующую панель. Добавлена команда скрытия всех панелей, недоступная, если все они уже скрыты.
  - Состояние панелей хранится только в React и не сохраняется: после перезагрузки все панели скрыты.
  - Новые подписи и подсказки локализованы во всех шести языках: EN/RU/ES/FR/DE/ZH-CN.
- **Скорректировано расположение мобильных панелей**:
  - Панель Chat Operations выровнена по вертикали с кнопкой мобильного меню; отступ слева установлен на `20px`, внутренний горизонтальный отступ убран.
  - Обе стрелки сворачивания левой панели инструментов скрыты на экранах шириной менее `1300px`.
  - Панель Model Selection поднята на `50px`; её общие фон, рамка, скругление, размытие и внутренние отступы удалены без изменения оформления отдельных элементов.
  - Для Chat Input повышен `z-index`, чтобы раскрытая область ввода оставалась выше панели выбора моделей.
- **Область изменений и совместимость**:
  - Изменения реализованы во frontend, основная логика мобильного меню и позиционирования находится в `ChatPage.tsx`; локализация добавлена в `translations/*.json`.
  - Backend, API/SSE-контракты, генерация ответов, хранение истории и существующие настройки языка не изменялись.
  - Новые зависимости, переменные окружения и ключи браузерного хранилища не добавлялись.
  - Изменения мобильного расположения ограничены шириной экрана менее `1300px`; десктопное расположение сохранено.

[v.0.19.16]:

- **Добавлено компактное меню действий для ответов ИИ на малых экранах**:
  - Отдельные кнопки Copy, Architecture Diagram, Regenerate, Export и Delete заменены кнопкой с тремя точками.
  - При нажатии открывается меню с названиями действий; все пункты сохраняют исходные обработчики и условия доступности.
  - Architecture Diagram отображается только для ответов типа `plan`; ограничения Regenerate сохранены.
  - Новые подписи локализованы во всех шести языках: EN/RU/ES/FR/DE/ZH-CN.
- **Исправлено выравнивание метрик ответов**:
  - Нижняя строка метрик переведена на трёхколоночную Grid-компоновку: оценки слева, время и токены строго по центру, дополнительные элементы справа.
  - Центрирование больше не зависит от ширины соседних элементов.
- **Изменено адаптивное отображение панели фильтров**:
  - На экранах шириной менее `1300px` панель открывается поверх интерфейса с затемнением фона, не сдвигая содержимое чата.
  - Добавлено закрытие по backdrop и клавише `Escape`.
  - На экранах от `1300px` восстановлено прежнее поведение: панель находится внутри flex-разметки и сдвигает содержимое.
  - Исправлена структура responsive-правил MUI `sx`, устранена причина предупреждения о `kebab-case` в CSS properties.
  - На малых экранах верхняя граница панели привязана к нижнему краю навигации; высота рассчитана с учётом навигационной панели, затемнение не перекрывает навигацию.
- **Изменено положение индикатора активных фильтров**:
  - Бейдж с количеством включённых фильтров на кнопке панели перемещён из верхнего правого в нижний левый угол иконки.
- **Совместимость и область изменений**:
  - Сохранены существующая логика фильтрации, обработчики действий сообщений, метрики и десктопная компоновка.
  - Новые ключи локализации синхронизированы во всех шести языках.
  - Backend, API/SSE-контракты, генерация ответов и механизмы хранения данных не изменялись.
  - Новые зависимости, переменные окружения и ключи браузерного хранилища не добавлялись.

---

## 4. Глобальные правила разработки

### 4.1. Стиль кода

- **Backend** (TypeScript, CommonJS):
  - Модули — CommonJS (import/export в TS-синтаксисе, транспилируется в require/module.exports). В package.json нет "type": "module".
  - Все переменные окружения получать через process.env (с помощью dotenv). **Точка входа (`server.ts`) обязана импортировать `'dotenv/config'` первой строкой.**
  - Обработка ошибок: использовать asyncHandler для обёртки асинхронных контроллеров и передавать ошибки в next(err).
  - Все ответы API должны соответствовать формату ApiResponse (см. раздел 5.2).
  - Именование файлов: camelCase для модулей (chatController.ts, aiService.ts, googleProvider.ts, openaiCompatibleProvider.ts), PascalCase не используется.
  - Строгая типизация: strict: true, никаких any без необходимости.
  - **Универсальный провайдер (v0.8.5):** все OpenAI SDK-совместимые провайдеры обслуживаются **одним** файлом `openaiCompatibleProvider.ts`. **Не создавай отдельный файл на каждый новый OpenAI-совместимый upstream** — просто добавь запись в `providers` в `aiProviders.ts` с `sdk: 'openai-compatible'`. Клиент OpenAI SDK создаётся лениво и кэшируется по имени провайдера.
  - **Retry-логика:** применяется в **обоих** провайдерах. **Google (`googleProvider.ts`, нативный SDK):** ровно **1 контролируемый retry** при `429 / 500 / 502 / 503 / 504`, задержка **10 секунд**. Не-retryable (`400 / 401 / 403 / 404`) — fail fast. **OpenAI-совместимые (`openaiCompatibleProvider.ts`, OpenAI SDK — сейчас Groq):** `MAX_RETRIES = 2`, задержка **2 секунды**. `isRetryableError` покрывает `json_validate_failed` (top-level и внутри `error`), `status_code === 400` внутри `error`, `429/500/502/503/504`, fallback по строке `"Failed to generate JSON"`. **`maxRetries: 0` у OpenAI SDK**. Функция `sleep` обязана быть abort-aware. **Не увеличивай число попыток и не уменьшай задержки без явного запроса.**
  - **Отмена запроса (v0.6.6):** любой код, работающий со стримингом, обязан принимать и пробрасывать `AbortSignal`. `chatController.ts` создаёт `AbortController`, подписывается на `res.on('close')` и вызывает `abortController.abort()` при дисконнекте клиента. Abort не должен логироваться как `[Chat Error]`.
  - **Typed streaming (v0.9.0):** все async-генераторы в цепочке стриминга (`googleProvider.streamChatCompletion`, `openaiCompatibleProvider.streamChatCompletion`, `stripThinkBlocks`, `aiService.streamChatCompletion`) обязаны работать с `AsyncGenerator<StreamChunk>`, а не с `AsyncGenerator<string>`. `StreamChunk` — discriminated union: `{ type: 'content'; text }` | `{ type: 'usage'; usage: TokenUsage }`. `usage`-чанк yield-ится максимум один раз, строго после последнего content-чанка и только если стрим не был прерван abort-ом. **Не возвращай `AsyncGenerator<string>` обратно** — это сломает доставку usage на фронтенд.
  - **`hasYielded` guard (обязателен в обоих провайдерах):** retry запрещён, если хотя бы один content-чанк уже был yield-нут клиенту. Односторонний поток нельзя откатить — повторная попытка продублирует префикс. В `googleProvider.ts` этот guard появился в v0.9.0; в `openaiCompatibleProvider.ts` он был с v0.6.7. **Не удаляй его ни в одном провайдере.**

- **Frontend** (React + TypeScript):
	- Использовать функциональные компоненты с хуками.
	- Стилизовать через Material-UI и sx-пропсы (не makeStyles).
	- Строгая типизация пропсов, состояния, ответов API.
	- Именование: компоненты — PascalCase, файлы компонентов — PascalCase.tsx, утилиты и хелперы — camelCase.ts.
	- При использовании verbatimModuleSyntax все импорты типов должны быть с `import type`.
	- Для `SelectChangeEvent` — `import type { SelectChangeEvent } from '@mui/material'`.
	- **MUI v9: системные layout-пропсы** (`alignItems`, `justifyContent`, `display`, `gap`, `flexWrap`) — **только через `sx`**. Собственные пропсы (`direction`, `spacing`, `divider`, `useFlexGap` у `Stack`) — напрямую. Нарушение ломает `tsc -b` на Vercel (TS2769).
	- **MUI v9: `TextField`** — только `slotProps.htmlInput` / `slotProps.input`, никаких `inputProps` / `InputProps`.
	- **MUI v9: `Switch` `onChange`** типизирован как `(event: ChangeEvent<HTMLInputElement>, checked: boolean) => void`. НЕ используй `ReactMouseEvent<HTMLElement>` — TS2322. Импорт: `import type { ChangeEvent } from 'react'`.
	- **MUI Icons:** правильные имена outlined-вариантов (суффикс `Outlined`). `DeleteOutlined`, а не `DeleteOutline`.
	- Для оптимизации: `React.memo`, `useMemo`, `useCallback` в тяжёлых компонентах.
	- Для ленивой загрузки: `React.lazy` + `Suspense`.
	- Для глобального перехвата ошибок: `ErrorBoundary`.
	- Все страницы — `export default` (для `React.lazy`).
	- **Обработка AbortError (v0.6.6):** `AbortError` не должен попадать в `ErrorSnackbar` и не должен вызывать `onError`.
	- **Единый скроллбар ленты (v0.7.0):** каждое сообщение в ленте обёрнуто в `Box` с `flexShrink: 0` — **внутри `SingleMessageRow` / `ComparePairRow`** из `MessageRows.tsx`, не в JSX-цикле `ChatPage`. Внутренние вертикальные скроллы в сообщениях не создавать.
	- **Разделение слоёв (v0.8.0):** чистые (не-React) хелперы — в `pages/chatPageHelpers.ts`; презентационные компоненты строк — в `components/chat/MessageRows.tsx`; `ChatPage.tsx` — оркестратор.
	- **Метрики и рейтинг (v0.9.0):** `metrics` и `feedback` живут **внутри `UIMessage`** и персистятся автоматически через `sessionStorage.ts`. Не создавай отдельный storage-ключ для метрик, не переноси их в `localStorage` и не пытайся их очистить отдельно от сообщения — `Clear history` очищает их естественным путём. Latency замеряется клиентским `performance.now()` вокруг вызова `streamChat()`; usage приходит с бэкенда через `onUsage`. **Не вызывай `performance.now()` в нескольких местах подряд без нужды** — замер должен охватывать полный цикл запроса, включая чтение тела ответа.
	- **`formatLatency`** — единственная точка форматирования latency. Не дублируй логику `"Nms"` / `"N.NNs"` в компонентах.
	- **Экспорт (v0.10.0):**
		- Чистые форматтеры — в `utils/exportFormats.ts` (без DOM, без React, без сайд-эффектов). Не смешивай форматирование с сохранением файла.
		- Сохранение файла — только через `utils/fileExport.ts`. Не используй `showSaveFilePicker` или `document.createElement('a')` напрямую в компонентах.
		- `ExportMenu` — презентационный компонент: получает `messages` и `disabled`, не владеет стейтом экспорта.
		- Ошибки сохранения логируются в `console.error`, **никогда** не пробрасываются в `ErrorSnackbar` (провал экспорта не является ошибкой чата).
		- Отмена пользователем нативного save-диалога (`AbortError`) — тихий no-op, fallback не вызывается.
		- Эвристики SQL/OpenAPI — только в `exportFormats.ts`, на основе ключевых слов в заголовках `sections[]`. **Не воскрешай** удалённые legacy-поля `entities[]` / `endpoints[]` и **не меняй** `ARCHITECT_SYSTEM_PROMPT` / `RESPONSE_SCHEMA` / `parseProjectResponse` ради экспорта.
		- Экспорт **не пишет** в `sessionStorage` / `localStorage`.
	- **UX-инфраструктура (v0.11.0):**
		- `useBackendHealth` — единственная точка опроса `/api/health`. Не дублируй логику пинга в других местах. `BASE_URL` резолвится по той же схеме, что и в `services/api.ts`.
		- `App.tsx` — единственное место, где строится shell приложения (`ErrorBoundary` → `BrowserRouter` → `AppShell` → `GlobalNavBar` + `main`-frame + `<Routes>` / `WakeUpScreen`). Не переноси `useBackendHealth()` в `ChatPage` — health gate должен стоять **над** роутером, иначе пользователь увидит пустой `ChatPage` во время холодного старта.
		- `ChatPage` использует `height: '100%'` (не `100vh`), потому что живёт внутри `main`-фрейма `AppShell`. Возврат к `100vh` сломает раскладку под `GlobalNavBar`.
		- `GlobalNavBar` — презентационный компонент. Переключатель языка — **не добавлять здесь до появления `LanguageContext` и `translations/`** (i18n сознательно отложен на финальный этап).
		- `ErrorBoundary` — классовый (React не даёт функционального эквивалента). Fallback не использует router-контекст, поэтому boundary размещён **над** `BrowserRouter`.
		- `LoadingSpinner` — переиспользуемый атом. Для `React.lazy` использовать его `fullScreen`-режим, а не дублировать `CircularProgress` в каждом fallback.
		- `styles/scrollbar.ts` — единственное место глобальных scrollbar-стилей. Не дублируй `::-webkit-scrollbar` в отдельных компонентах и не добавляй Firefox-override (`scrollbar-width`) без явного запроса.
	- **Final polish and adaptivity (v0.12.0):**
		- Презентационные компоненты ленты (`MessageSideContent`, `SingleMessageRow`, `ComparePairRow` в `MessageRows.tsx`) и layout-компонент `SplitView.tsx` обёрнуты в `React.memo` через `memo(function ComponentName(...))` **с сохранением имени компонента** (иначе React DevTools и трассировка стека теряют имя). **Не удаляй `memo`** — без него ре-рендеры `ChatPage` будут проходить весь презентационный слой при каждом изменении несвязанного состояния (search query, toggle другой карточки, snackbar).
		- `pages/ChatPage.tsx` подгружается через **статический** импорт в `App.tsx` (v0.15.4, отступление от правила v0.12.0). **Не возвращай `React.lazy`** без предварительного устранения рассинхронизации чанков на уровне прокси/деплоя: именно lazy-чанк триггерил production-only React #321 через VPN-прокси. Резервный путь возврата — восстановить `React.lazy` + `<Suspense fallback={<LoadingSpinner fullScreen label="Loading chat..." />}>` в `AppShell` и убедиться, что прокси отдаёт HTML и хэшированные ассеты атомарно (без stale-кэша).
		- `vite.config.ts` (v0.15.4) — обязательный `resolve.alias` для `react` / `react-dom` / `react/jsx-runtime` / `react/jsx-dev-runtime` / `react-dom/client` / `react-dom/server` и `optimizeDeps.include` для тех же entry-точек. **Не удаляй alias-правила** — без них Vite/Rollup снова может развести React internals по разным чанкам. `resolve.dedupe` оставлен как второй слой.
		- `main.tsx` (v0.15.4) — defensive-patch `Node.prototype.removeChild` обязателен, если в UI могут попасть узлы, мутируемые сторонними расширениями. Guard `__removeChildPatchedByApp__` не даёт дважды обернуть прототип при HMR. Первичная защита — `<meta name="google" content="notranslate" />` в `index.html`; **не удаляй** мету — это основной фикс `removeChild`-ошибок.
		- `<Routes>` в `AppShell` обёрнут в `<Suspense fallback={<LoadingSpinner fullScreen label="Loading chat..." />}>`. Fallback — **только** `LoadingSpinner` (не дублируй `CircularProgress`).
		- Health gate (`useBackendHealth`) стоит **над** `Suspense`: сначала `WakeUpScreen`, потом `Suspense` + `Routes`. Не переноси `Suspense` выше health gate — иначе пользователь увидит `LoadingSpinner` вместо `WakeUpScreen` во время холодного старта.
		- `ChatInput.tsx` использует **два** контрола отправки: `IconButton` (иконка, виден на `xs`) и `Button` (с подписью, виден на `sm+`). Они оба вызывают один и тот же `handleSend` и используют один и тот же `canSend`. **Не объединяй их в один контрол через `useMediaQuery`** — CSS-only переключение через `sx={{ display: { xs, sm } }}` быстрее и не вызывает re-render на resize.
		- **Тёмная тема** — уже настроена в `App.tsx` через `createTheme({ palette: { mode: 'dark' } })`. Не переопределяй локально.

- **Общее**:
	- Весь код и комментарии — только на английском. Кириллица в коде запрещена (включая комментарии, сообщения об ошибках, console.log).

### 4.2. Организация API

- Базовый URL для API:
	- Dev: пустой baseURL, запросы идут через прокси Vite (`/api` → `http://localhost:3000`).
	- Prod: полный URL из `VITE_API_URL`.
- Все эндпоинты имеют префикс `/api`.
- Формат ответа JSON-эндпоинтов:
  ```typescript
  interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
}```
- Исключение: `POST /api/chat` возвращает SSE-поток (`text/event-stream`). Каждый чанк — строка `data: {...}\n\n`. **v0.9.0:** помимо `{"content": "..."}` и `{"error": "..."}` появился третий необязательный тип `{"usage": {...}}` — приходит один раз, строго перед `[DONE]`, только если стрим завершился успешно и провайдер отдал usage. Завершение — `data: [DONE]\n\n`.
- Коды HTTP для JSON-эндпоинтов: 200, 400, 404, 429, 500.
- **v0.6.6:** dev-прокси Vite обязан иметь `timeout` и `proxyTimeout` не менее 120 000 мс.
- **v0.8.0:** compare-режим не вводит новых эндпоинтов. Два параллельных запроса к `POST /api/chat`, каждый со своим `AbortSignal` и своим SSE-потоком.
- **v0.9.0:** SSE-контракт расширен, но обратно совместим. Клиент, не знающий про `usage`, не сломается. Клиент, знающий про `usage`, но получивший abort — не получит usage-чанк, и это ожидаемое поведение (метрики не будут заполнены, плашка не отрендерится).
- **v0.10.0:** новых эндпоинтов нет. Экспорт полностью клиентский — backend не задействован.
- **v0.11.0:** новых эндпоинтов нет. `useBackendHealth` использует уже существующий `GET /api/health`.
- **v0.12.0:** новых эндпоинтов нет. Изменения касаются только фронтенд-композиции (lazy loading страницы, `React.memo` презентационных компонентов, адаптивная кнопка отправки).

### 4.3. Работа с ИИ (Google Gemini + Groq)

- Ключи `GOOGLE_API_KEY` и `GROQ_API_KEY` хранятся только на бэкенде.
- **SDK:**
  - **Google Gemini** — нативный SDK `@google/genai`. OpenAI-совместимый эндпоинт не используется.
  - **Groq** — OpenAI SDK через **универсальный адаптер `openaiCompatibleProvider.ts`** (`sdk: 'openai-compatible'`). `@groq/groq-sdk` не устанавливать.
- **`maxRetries: 0`** внутри `openaiCompatibleProvider.ts`.
- **Google: нативный SDK не имеет собственной retry-логики.** Наш retry-цикл поверх `ai.models.generateContentStream`: ровно 1 контролируемый retry при `429 / 500 / 502 / 503 / 504`, задержка 10 секунд.
- Выбор провайдера по модели через `getProviderForModel()`. Диспетчеризация по `provider.sdk`.
- **Модель по умолчанию: `openai/gpt-oss-120b`.**
- Допустимые модели:
  - Google: `gemini-flash-latest`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash`.
  - Groq: `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`.
- **Удалённые модели (не возвращать):** `gemini-2.5-flash`, `gemini-3.7-flash`, `qwen/qwen3.6-27b`.
- Стриминг обязателен.
- **Лимит вывода:** Google `maxOutputTokens: 8192`; Groq `max_tokens: 8192`.
- **JSON-режим (обязателен для обоих):**
  - Google: `responseMimeType: 'application/json'` + `responseSchema: RESPONSE_SCHEMA`. Все top-level поля `required`. **Не удаляй `responseSchema`, `required` и инструкции из `description`.**
  - OpenAI-совместимые: `response_format: { type: 'json_object' }`. **Не удаляй этот параметр.**
- **Usage extraction (v0.9.0, обязательно):**
  - Google: usage берётся из `chunk.usageMetadata` (`promptTokenCount` / `candidatesTokenCount` / `totalTokenCount`); последняя ненулевая snapshot yield-ится как `{ type: 'usage'; usage }` после последнего content-чанка и только если `!signal?.aborted`.
  - OpenAI-совместимые: `stream_options: { include_usage: true }` включает usage в терминальный SSE-чанк. Извлекаются `chunk.usage.prompt_tokens` / `completion_tokens` / `total_tokens`. **Не удаляй `stream_options: { include_usage: true }`** — без него usage не придёт и метрики останутся пустыми.
  - **Не yield-и usage после abort-а:** клиент уже отключился, счётчики бессмысленны.
- Reasoning-блоки `<think>...</think>` (Qwen) удаляются через `stripThinkBlocks`. **v0.9.0:** фильтр работает с `StreamChunk`; content фильтруется, usage пробрасывается как есть.
- **Retry-политика для Google:** ровно 1 retry, 10 секунд, abort-aware `sleep`. Не увеличивай количество и не уменьшай задержку.
- **Retry-политика для OpenAI-совместимых:** до 2 retry, 2 секунды. `isRetryableError` покрывает `json_validate_failed`, вложенный `status_code 400`, `429/500/502/503/504`, fallback по строке. **Не убирай `json_validate_failed` из `isRetryableError`.** **Не убирай `hasYielded` guard** — иначе retry продублирует префикс.
- **`hasYielded` guard — обязателен в обоих провайдерах (v0.9.0):** после первого yield-нутого content-чанка retry запрещён. В `googleProvider.ts` добавлен в v0.9.0.
- **Отмена запроса:** `chatController.ts` создаёт `AbortController`, связывает с `res.on('close')`, пробрасывает сигнал. Не удаляй.
- Лимиты free tier:
  - Google Gemini (flash): ~15 RPM, ~1500 RPD.
  - Groq: ~30 RPM, ~1000 RPD.
- **Правило бесплатной разработки:** только AI-провайдеры с бесплатным тарифом. Не добавляй платные без явного запроса.
- Промпты детерминированы и структурированы. JSON-формат обязателен через `ARCHITECT_SYSTEM_PROMPT` и SDK-уровень.
- **Нормализация истории:** assistant-сообщения **никогда** не отправляются в API в виде сырого контента. `buildConversation` пропускает их через `normalizeAssistantContentForHistory`. Не откатывай.
- **Compare mode:** каждый из двух параллельных запросов идёт со своей conversation, собранной через `buildConversation(messages, systemPrompt, text, modelId)`. Не откатывай.
- **Metrics (v0.9.0):** usage и latency — часть контракта провайдеров и API. Не откатывай `StreamChunk` и `stream_options: { include_usage: true }`.
- **Export (v0.10.0):** экспорт работает **только** поверх текущей схемы `ProjectPlan`. **Не меняй** `ARCHITECT_SYSTEM_PROMPT` / `RESPONSE_SCHEMA` / `parseProjectResponse` ради экспорта. **Не воскрешай** legacy-поля `entities[]` / `endpoints[]`.
- **UX-инфраструктура (v0.11.0):** health gate не влияет на AI-контракты. `useBackendHealth` не пробрасывает заголовки авторизации и не использует ключи провайдеров.
- **Final polish and adaptivity (v0.12.0):** оптимизации фронтенда (memo, lazy) и адаптивная кнопка отправки **не влияют** на AI-контракты. Стриминг, JSON-режим, retry-политика, abort-логика и нормализация истории — без изменений.

### 4.4. Переменные окружения

- **Backend** (`backend/.env`):
  - `PORT` — порт (по умолчанию 3000).
  - `GOOGLE_API_KEY` — API-ключ Google AI Studio.
  - `GROQ_API_KEY` — API-ключ Groq.
  - `OPENROUTER_API_KEY` — API-ключ OpenRouter (v0.15.0).
  - `FRONTEND_URL` — URL фронтенда (для CORS). В dev — `http://localhost:5173`.
  - `NODE_ENV` — `development | production`.
  - **v0.15.2 / v0.15.3 (опциональные):**
    - `DEBUG_QUOTA` — `'true'` включает структурные `[quota]`-логи в `middleware/modelQuotaLimiter.ts`. Off по умолчанию; в prod включать только при диагностике.
    - `TRUSTED_PROXY_HOPS` — целое число, default `2` (Render edge + Cloudflare edge). Должно совпадать с `app.set('trust proxy', …)` в `server.ts`. Значение `0` отключает XFF-резолвинг в `utils/clientIp.ts` (используется `req.ip` напрямую).
  - Минимум один из AI-ключей (`GOOGLE_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY`) обязателен.
- **Frontend** (`frontend/.env`):
  - `VITE_API_URL` — полный URL бэкенда. В dev — пусто.
  - **v0.15.4:** новых переменных нет.

### 4.5. Отсутствие базы данных

- Серверное хранилище отсутствует по дизайну.
- История чата хранится в sessionStorage браузера. Ключ — `ai-chat-history`. **v0.9.0:** метрики (`metrics`) и рейтинг (`feedback`) хранятся **внутри того же массива `UIMessage`** — отдельного storage-ключа нет.
- Настройки system-промпта (Этап 7) хранятся в localStorage браузера. Ключ — `ai-prompt-settings`.
- **Compare-настройки** (`compareMode`, `compareModelA`, `compareModelB`) — только в памяти вкладки.
- **Экспорт (v0.10.0)** — не пишет в storage; файлы сохраняются пользователем на диск через браузерные API.
- **UX-инфраструктура (v0.11.0)** — не пишет в storage. `useBackendHealth` держит только in-memory состояние (`isBackendReady`, `elapsedSeconds`). Никаких новых ключей не вводится.
- **Final polish and adaptivity (v0.12.0)** — не пишет в storage. `React.memo`, `React.lazy` / `Suspense` и адаптивная кнопка отправки не влияют на persisted state. Никаких новых ключей не вводится.
- Не добавлять Mongoose, Prisma, MongoDB, Redis и т.п. без явного запроса.

## 5. Критические интерфейсы (контракты данных)

### 5.1. Сообщение чата (ChatMessage)

```typescript
// backend/src/types/chat.ts
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';

export type ChatMessage = ChatCompletionMessageParam;

export interface ChatRequest {
  messages: ChatMessage[];
  model?: string;
}
```
🔹 `ChatMessage` — тип из OpenAI SDK. Роли: 'system', 'user', 'assistant'.
🔹 `model` необязателен. Если не передан — бэкенд использует `openai/gpt-oss-120b` через `getDefaultModel()`.

### 5.1.1. StreamChunk и TokenUsage (v0.9.0)

```typescript
// backend/src/types/chat.ts

// Token usage reported by an upstream provider for a single completion.
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

// A single item yielded by the streaming pipeline.
export type StreamChunk =
  | { type: 'content'; text: string }
  | { type: 'usage'; usage: TokenUsage };
```
🔹 `content`-чанк yield-ится 0+ раз; `usage`-чанк — максимум 1 раз, строго после последнего content-чанка.
🔹 `usage` не yield-ится, если стрим был прерван abort-ом.
🔹 Все async-генераторы цепочки стриминга используют `AsyncGenerator<StreamChunk>`.

### 5.2. Ответ API (обёртка для JSON-эндпоинтов)

```typescript
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
}
```

Пример ошибки:

```json
{ "success": false, "message": "AI service error" }
```

### 5.3. Формат SSE-чанка (export interface TokenUsage {
POST /api/chat)

Каждый чанк — отдельная строка:

```text
data: {"content":"Привет"}\n\n
data: {"content":", мир"}\n\n
data: {"content":"!"}\n\n
data: {"usage":{"promptTokens":123,"completionTokens":456,"totalTokens":579}}\n\n
data: [DONE]\n\n
```

Ошибка в потоке:

```text
data: {"error":"AI service error"}\n\n
```

🔹 **v0.9.0:** `usage`-чанк необязателен, приходит один раз, строго перед `[DONE]`, только если стрим завершился успешно и провайдер отдал usage. Старые клиенты игнорируют незнакомое поле — контракт обратно совместим.
🔹 **v0.8.0:** compare-режим открывает **два независимых SSE-потока** к этому же эндпоинту, каждый со своим содержимым и своим usage.

### 5.4. Структура сообщения в клиентском состоянии

```typescript
// frontend/src/types/chat.ts
export type ChatRole = 'user' | 'assistant';

// Token accounting for a single assistant response.
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

// End-to-end metrics for one assistant response.
export interface MessageMetrics extends TokenUsage {
  latencyMs: number;
}

// Per-response rating.
export type MessageFeedback = 'saved' | 'dismissed';

export interface UIMessage {
  id: string;
  role: ChatRole;
  content: string;
  keyIdeas?: string[];
  isStreaming?: boolean;
  timestamp: number;
  // v0.8.0: which model produced this assistant response.
  modelId?: string;
  // v0.8.0: groups two assistant responses that belong to the same user turn.
  comparePairId?: string;
  // v0.9.0: latency and token accounting. Populated once the response has
  // finished streaming (undefined when the stream ended with an error
  // before the final usage chunk arrived).
  metrics?: MessageMetrics;
  // v0.9.0: per-response rating. Undefined until the user clicks either
  // Save or Dismiss.
  feedback?: MessageFeedback;
}

export interface ChatApiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  messages: ChatApiMessage[];
  model?: string;
}
```
🔹 `content` в `UIMessage` хранит сырой текст, включая промежуточный JSON при стриминге.
🔹 После завершения стриминга `ChatPage` вызывает `parseProjectResponse(message.content)`.
🔹 **v0.7.0:** при отправке в API assistant-контент нормализуется через `normalizeAssistantContentForHistory`.
🔹 **v0.8.0:** `modelId` и `comparePairId` — опциональные, автоматически сериализуются в sessionStorage.
🔹 **v0.9.0:** `metrics` и `feedback` — опциональные, автоматически сериализуются в sessionStorage. Старые записи (без них) валидны. `metrics.latencyMs` — клиентский замер (`performance.now()`), `promptTokens` / `completionTokens` / `totalTokens` — с бэкенда. `feedback` — `'saved' | 'dismissed' | undefined`.
🔹 **v0.10.0:** формат `UIMessage` не менялся. Экспорт читает `UIMessage[]` как есть, дополнительные поля для экспорта не добавляются.
🔹 **v0.11.0:** формат `UIMessage` не менялся. UX-инфраструктура не добавляет полей в сообщения и не влияет на persisted state.
🔹 **v0.12.0:** формат `UIMessage` не менялся. Final polish (memo / lazy / адаптивная кнопка) не влияет на persisted state.

### 5.5. Хранение в sessionStorage

```typescript
// frontend/src/utils/sessionStorage.ts
const STORAGE_KEY = 'ai-chat-history';

export function saveHistory(messages: UIMessage[]): void;
export function loadHistory(): UIMessage[];
export function clearHistory(): void;
```
🔹 Все три функции обёрнуты в try/catch.
🔹 `loadHistory` использует type-guard `isUIMessage`. **v0.9.0:** type-guard не требует `metrics` / `feedback`.
🔹 `saveHistory` не пишет плейсхолдер стриминга.
🔹 **v0.10.0, v0.11.0 и v0.12.0:** не менялся; экспорт, UX-инфраструктура и final polish в storage не пишут.

### 5.6. Список доступных моделей (frontend)

```typescript
// frontend/src/types/chat.ts
export const AVAILABLE_MODELS = [
  { value: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Groq)' },
  { value: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (Groq)' },
  { value: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B (Groq)' },
  { value: 'gemini-flash-latest', label: 'Gemini Flash Latest (Google)' },
  { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Google)' },
  { value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (Google)' },
  { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (Google)' },
] as const;
```
🔹 Синхронизирован с `backend/src/config/aiProviders.ts`.
🔹 Первый элемент = UI-дефолт = backend `DEFAULT_MODEL` = `openai/gpt-oss-120b`.
🔹 `DEFAULT_COMPARE_MODEL_A` = `AVAILABLE_MODELS[0].value`; `DEFAULT_COMPARE_MODEL_B` = первая google-модель в списке.
🔹 **v0.9.0, v0.10.0, v0.11.0 и v0.12.0:** список не менялся.

### 5.7. Структурированный ответ ИИ (ProjectResponse)

**Источник:** `frontend/src/types/chat.ts` и `frontend/src/constants/systemPrompt.ts`. Дискриминированный union по `kind` (`plan` | `answer`).

**MODE 1 — plan:**
```typescript
export interface ProjectStackOption { name: string; note: string; }
export interface ProjectStackArea { area: string; options: ProjectStackOption[]; }
export interface ProjectTableSection { title: string; type: 'table'; columns: string[]; rows: string[][]; }
export interface ProjectListItem { title: string; description?: string; }
export interface ProjectListSection { title: string; type: 'list'; items: ProjectListItem[]; }
export type ProjectSection = ProjectTableSection | ProjectListSection;
export type ProjectPlanRiskSeverity = 'low' | 'medium' | 'high';
export interface ProjectPlanRisk { title: string; description?: string; severity?: ProjectPlanRiskSeverity; }
export interface ProjectPlan {
  kind: 'plan';
  summary: string[];
  stack: ProjectStackArea[];
  sections: ProjectSection[];
  risks: ProjectPlanRisk[];
}
```

**MODE 2 — answer:**
```typescript
export interface ProjectAnswer { kind: 'answer'; text: string; }
export type ProjectResponse = ProjectPlan | ProjectAnswer;
```
🔹 Обязательные секции плана: Summary, Tech Stack, Risks.
🔹 `summary` — массив 3–6 коротких буллитов.
🔹 `sections` — 0–2 блока, максимум 4 строки/элемента, столбцов 2–3.
🔹 `stack[].options` — строго 2 альтернативы.
🔹 `risks` — 1–4 записи.
🔹 Языковая политика: JSON-ключи и UI-метки — английский, весь остальной контент — на языке пользователя.
🔹 `parseProjectResponse` устойчив к обёрткам `json`, прозе вокруг JSON, legacy-формам `stack`, `entities` / `endpoints`, строковому `summary`.
🔹 **v0.9.0:** формат `ProjectResponse` не менялся. Метрики находятся в `UIMessage.metrics`, не в структурированном ответе.
🔹 **v0.10.0:** формат `ProjectResponse` не менялся. Экспорт читает `ProjectPlan` через `parseProjectResponse` и адаптируется к нему эвристиками по заголовкам `sections[]`.
🔹 **v0.11.0:** формат `ProjectResponse` не менялся.
🔹 **v0.12.0:** формат `ProjectResponse` не менялся.

**v0.8.0 — diff-структура:**
```typescript
// frontend/src/utils/compareResponses.ts
export interface PlanDiff { summary: boolean; stack: boolean; sections: boolean; risks: boolean; }
export function computePlanDiff(a: ProjectPlan, b: ProjectPlan): PlanDiff;
```
🔹 `true` — блок различается. Exact-match.

### 5.8. Настройки system-промпта (Этап 7)

```typescript
// frontend/src/constants/promptTemplates.ts
export interface PromptTemplate { id: string; label: string; description: string; prompt: string; }
export const PROMPT_TEMPLATES: PromptTemplate[];
export const DEFAULT_TEMPLATE_ID: string; // 'universal'
export function getTemplateById(id: string): PromptTemplate;
```
```typescript
// frontend/src/utils/promptStorage.ts
export interface PromptSettings { templateId: string; prompt: string; }
export function getDefaultPromptSettings(): PromptSettings;
export function savePromptSettings(settings: PromptSettings): void;
export function loadPromptSettings(): PromptSettings;
export function clearPromptSettings(): void;
```
🔹 Ключ localStorage — `ai-prompt-settings`.
🔹 Все операции в try/catch; `loadPromptSettings` при повреждении возвращает дефолт.
🔹 `templateId` нормализуется через `getTemplateById`.
🔹 **v0.9.0, v0.10.0, v0.11.0 и v0.12.0:** без изменений.

### 5.9. Compare mode (v0.8.0) + Metrics (v0.9.0) + Adaptivity (v0.12.0)

```typescript
// frontend/src/pages/chatPageHelpers.ts
export interface RenderedMessage { message: UIMessage; parsed: ProjectResponse | null; }
export interface RenderRow { key: string; sides: RenderedMessage[]; }

export const DEFAULT_COMPARE_MODEL_A: string;
export const DEFAULT_COMPARE_MODEL_B: string;

export function generateId(): string;
export function getModelLabel(modelId?: string): string;
export function formatLatency(ms: number): string; // v0.9.0
export function normalizeAssistantContentForHistory(content: string): string;
export function buildConversation(
  messages: UIMessage[],
  systemPrompt: string,
  newUserText: string,
  modelFilter: string | null,
): ChatApiMessage[];
export function groupIntoRows(entries: RenderedMessage[]): RenderRow[];
export function computePairDiffLabel(left: RenderedMessage, right: RenderedMessage): string | null;
```
🔹 `RenderRow` — визуальная строка ленты.
🔹 `buildConversation` — контекстно-зависимая сборка истории.
🔹 `computePairDiffLabel` — метка расхождений для `Alert`.
🔹 **v0.9.0:** добавлен `formatLatency(ms)` — форматирование latency (`"Nms"` / `"N.NNs"`).
🔹 **v0.10.0, v0.11.0 и v0.12.0:** не менялся.

```typescript
// frontend/src/components/chat/SplitView.tsx
interface SplitViewProps { left: ReactNode; right: ReactNode; }
// v0.12.0: wrapped in React.memo (memo(function SplitView(...))).
// Adaptive behavior (gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' })
// is unchanged. memo skips re-renders when neither ReactNode prop has
// changed by reference.
```

```typescript
// frontend/src/components/chat/MessageRows.tsx
// v0.12.0: all three exported components are wrapped in React.memo
// (memo(function ComponentName(...))) with named exports preserved.

interface MessageSideContentProps {
  side: RenderedMessage;
  isSearching: boolean;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void; // v0.9.0
}

interface SingleMessageRowProps extends MessageSideContentProps {}

interface ComparePairRowProps {
  left: RenderedMessage;
  right: RenderedMessage;
  diffLabel: string | null;
  isSearching: boolean;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void; // v0.9.0
}
```
🔹 **v0.9.0:** добавлен prop `onFeedback`. `MessageSideContent` рендерит `MessageMetricsBar` под контентом, если `message.role === 'assistant' && !message.isStreaming && message.metrics !== undefined`.
🔹 **v0.12.0:** все три компонента обёрнуты в `React.memo`. Prop-контракт не менялся.

```typescript
// frontend/src/components/chat/ChatInput.tsx (v0.12.0: adaptive send control)
interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
}
// Two send controls share the same handleSend and canSend:
//   - xs:  <IconButton> with SendIcon + aria-label="Send message"
//   - sm+: <Button variant="contained"> with startIcon={<SendIcon />} + label "Send"
// Visibility is toggled via sx={{ display: { xs, sm } }} (CSS-only, no JS
// breakpoint listener). Enter-to-send / Shift+Enter-for-newline unchanged.
```

```typescript
// frontend/src/components/chat/MessageMetricsBar.tsx (NEW v0.9.0)
interface MessageMetricsBarProps {
  metrics: MessageMetrics;
  feedback?: MessageFeedback;
  onFeedback: (feedback: MessageFeedback | undefined) => void;
}
```
🔹 Плашка latency + tokens + Save/Dismiss под завершённым assistant-ответом. Контролируемый компонент — состояние рейтинга живёт в `UIMessage.feedback`. Повторный клик по активной кнопке снимает рейтинг.

```typescript
// frontend/src/components/chat/SessionDashboard.tsx (NEW v0.9.0)
export interface SessionStats {
  avgLatencyMs: number;
  totalTokens: number;
  savedCount: number;
  dismissedCount: number;
  ratedCount: number;
}
interface SessionDashboardProps { stats: SessionStats; }
```
🔹 Агрегатная полоса над лентой. Показывается только если `stats !== null`.

```typescript
// frontend/src/services/api.ts (v0.9.0)
export interface StreamChatOptions {
  messages: ChatApiMessage[];
  model?: string;
  onChunk: (content: string) => void;
  onUsage?: (usage: TokenUsage) => void; // v0.9.0
  onDone?: () => void;
  onError?: (message: string) => void;
  signal?: AbortSignal;
}
```
🔹 `onUsage` вызывается максимум один раз, когда приходит `{"usage":...}` payload. При abort или ошибке не вызывается.

### 5.11. Экспорт (v0.10.0)

```typescript
// frontend/src/utils/exportFormats.ts (NEW v0.10.0)
// Pure formatting helpers. No React, no DOM, no side effects.

export function planToMarkdown(plan: ProjectPlan, level?: number): string;
export function planToReadme(plan: ProjectPlan): string;
export function planToSql(plan: ProjectPlan): string;
export function planToOpenApi(plan: ProjectPlan): string;
export function planToMermaid(plan: ProjectPlan): string;

export function sessionToMarkdown(messages: UIMessage[]): string;
export function sessionToJson(messages: UIMessage[]): string;
export function findLastPlan(messages: UIMessage[]): ProjectPlan | null;
```
🔹 `planToMarkdown` — заголовок настраиваемого уровня; используется в `planToReadme` (level 2) и `sessionToMarkdown` (level 3).
🔹 `planToSql` — эвристика по заголовкам `sections[]` (`data/entit/schema/model/database/db/table`). Колонки — TEXT, первая id-подобная колонка — PRIMARY KEY. При отсутствии секций возвращает валидный комментарий-заглушку.
🔹 `planToOpenApi` — эвристика по заголовкам `sections[]` (`api/endpoint/route/interface/http/rest`). В table-секциях endpoints ищутся по ячейкам `/path` + HTTP-метод. В list-секциях каждый item → GET. При отсутствии совпадений возвращает валидный OpenAPI 3.0.3 с пустым `paths: {}`.
🔹 `planToMermaid` — `graph TD`, корневой узел → area-узлы → option-узлы; отдельный узел `Sections` → заголовки секций. Подписи экранируются (`escapeMermaidLabel`).
🔹 `sessionToMarkdown` — `# AI Project Architect - Session Export` + `## User` / `## Assistant`; план рендерится через `planToMarkdown(plan, 3)`; под ответом — italic-строки `_Latency…_` / `_Feedback…_`, если `metrics` / `feedback` есть.
🔹 `sessionToJson` — `JSON.stringify(messages, null, 2)` + `\n`. Round-trip через `sessionStorage.isUIMessage`.

```typescript
// frontend/src/utils/fileExport.ts (NEW v0.10.0)

export function supportsFileSystemAccess(): boolean;
export function saveTextFile(
  filename: string,
  content: string,
  mimeType: string,
): Promise<void>;
```
🔹 `saveTextFile` сначала пробует `window.showSaveFilePicker` (File System Access API), при ошибке — fallback на `Blob` + `<a download>`. Отмена пользователем (`AbortError`) — тихий no-op (fallback НЕ вызывается).
🔹 Локальные типы `FileSystemWritableFileStream` / `FileSystemFileHandle` / `SaveFilePickerOptions` / `WindowWithFileSystem` определены в этом файле — без зависимости от `@types/wicg-file-system-access`.

```typescript
// frontend/src/components/chat/ExportMenu.tsx (NEW v0.10.0)
interface ExportMenuProps {
  messages: UIMessage[];
  disabled?: boolean;
}
```
🔹 `IconButton` (`DownloadOutlined`) + `Menu` с шестью пунктами: `Session as Markdown` / `Session as JSON` / `Last plan as README.md` / `Last plan as schema.sql` / `Last plan as openapi.yaml` / `Last plan as Mermaid diagram`.
🔹 Пункты «Session as ...» активны при `messages.length > 0`. Пункты «Last plan as ...» дополнительно требуют `findLastPlan(messages) !== null`.
🔹 Имена файлов: `ai-project-architect-session-<timestamp>.md` / `.json`; фиксированные `README.md` / `schema.sql` / `openapi.yaml` / `architecture.mmd`.
🔹 Ошибки логируются в `console.error` и не пробрасываются в `ErrorSnackbar`. Компонент презентационный — состояние экспорта не хранит.

### 5.12. UX-инфраструктура (v0.11.0) + Final polish (v0.12.0)

```typescript
// frontend/src/hooks/useBackendHealth.ts (NEW v0.11.0)
export interface BackendHealthState {
  isBackendReady: boolean;
  elapsedSeconds: number;
}

export function useBackendHealth(): BackendHealthState;
```
🔹 Один `GET ${BASE_URL}/api/health` с `AbortController` и таймаутом 3 с. При неуспехе — retry каждые 2 с, пока компонент смонтирован. `elapsedSeconds` тикает каждые 250 мс. Хук самоостанавливается после `isBackendReady === true`. **v0.12.0 не менял этот файл.**

```typescript
// frontend/src/components/common/WakeUpScreen.tsx (NEW v0.11.0)
interface WakeUpScreenProps {
  elapsedSeconds: number;
}
```
🔹 Экран холодного старта: `LinearProgress variant="indeterminate"` + счётчик `Waiting: Ns`. Рендерится `AppShell`'ом вместо `<Routes>`, пока `!isBackendReady`. **v0.12.0 не менял этот файл.**

```typescript
// frontend/src/components/common/LoadingSpinner.tsx (NEW v0.11.0)
interface LoadingSpinnerProps {
  size?: number;       // default: 40
  fullScreen?: boolean; // default: false
  label?: string;
}
```
🔹 Переиспользуемый `CircularProgress`-атом. `fullScreen` центрирует во flex-контейнере. **v0.12.0:** подключён как `Suspense`-fallback в `App.tsx` — `<LoadingSpinner fullScreen label="Loading chat..." />`. Сам файл не менялся.

```typescript
// frontend/src/components/common/ErrorBoundary.tsx (NEW v0.11.0)
interface ErrorBoundaryProps {
  children: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}
```
🔹 Классовый error boundary. `componentDidCatch` логирует `error` и `info` в `console.error`. Fallback — `Paper` с кнопкой «Reload» (`window.location.reload()`). Оборачивает `<BrowserRouter>` в `App.tsx`. **v0.12.0 не менял этот файл.**

```typescript
// frontend/src/components/common/GlobalNavBar.tsx (NEW v0.11.0)
// No props.
```
🔹 Минимальная верхняя панель: `Box component="header"` с брендом «AI Project Architect» слева и `IconButton` на GitHub (`target="_blank"` + `rel="noopener noreferrer"`) справа. Переключатель языка намеренно отсутствует — появится вместе с i18n (отложен на финал). **v0.12.0 не менял этот файл.**

```typescript
// frontend/src/styles/scrollbar.ts (NEW v0.11.0)
export const globalScrollbarStyles: {
  '*::-webkit-scrollbar': { width: number; height: number };
  '*::-webkit-scrollbar-track': { background: string };
  '*::-webkit-scrollbar-thumb': { backgroundColor: string; borderRadius: number };
  '*::-webkit-scrollbar-thumb:hover': { backgroundColor: string };
};
```
🔹 Инжектится вторым элементом массива `GlobalStyles.styles` в `App.tsx`. Применяется глобально (`*::-webkit-scrollbar`). Firefox сохраняет нативный скроллбар (сознательный отказ от `scrollbar-width`). **v0.12.0 не менял этот файл.**

```typescript
// frontend/src/App.tsx (MODIFIED v0.16.0)
// ChatPage is imported statically. React.lazy / Suspense / LoadingSpinner
// were removed from the shell on purpose: the lazy chunk boundary was the
// trigger for the production-only React #321 crash through the VPN proxy.
import ChatPage from './pages/ChatPage';

// Inside AppShell:
//   - <WakeUpScreen elapsedSeconds={...} /> while !isBackendReady
//   - <Routes> ... </Routes> after the backend is ready (no Suspense wrapper)
//
// Health gate (useBackendHealth) stays above Routes. ErrorBoundary stays
// above BrowserRouter. GlobalNavBar and globalStyles (base + scrollbar)
// are unchanged.
```
🔹 **v0.12.0:** `ChatPage` загружается лениво; единственный Suspense-fallback — `LoadingSpinner` в режиме `fullScreen`. Health gate (`useBackendHealth`) остаётся **над** `Suspense`.

### 5.10. Провайдеры и SDK (v0.9.0)

```typescript
// backend/src/config/aiProviders.ts
export type ProviderSdk = 'google-native' | 'openai-compatible';

export interface ProviderConfig {
  name: string;
  sdk: ProviderSdk;
  baseURL: string;
  apiKeyEnvVar: string;
  defaultModel: string;
  models: string[];
}

export const DEFAULT_MODEL: string; // 'openai/gpt-oss-120b'
export const providers: Record<string, ProviderConfig>;

export function getProviderForModel(model: string): ProviderConfig;
export function getProviderByName(name: string): ProviderConfig;
export function getDefaultModel(): string;
```
🔹 `sdk` — источник правды для диспетчеризации в `aiService.ts`.
🔹 Все OpenAI-совместимые провайдеры идут через **один** файл `openaiCompatibleProvider.ts`.

```typescript
// backend/src/services/providers/openaiCompatibleProvider.ts
export async function* streamChatCompletion(
  messages: ChatMessage[],
  model: string,
  config: ProviderConfig,
  signal?: AbortSignal
): AsyncGenerator<StreamChunk>; // v0.9.0: StreamChunk, не string
```
🔹 Универсальный адаптер над OpenAI SDK. Принимает `config: ProviderConfig`.
🔹 Клиент OpenAI SDK создаётся лениво и кэшируется в `Map<string, OpenAI>`.
🔹 `maxRetries: 0`. `response_format: { type: 'json_object' }`. **v0.9.0:** `stream_options: { include_usage: true }`.
🔹 `MAX_RETRIES = 2`, задержка 2 секунды, abort-aware `sleep`, guard `hasYielded`.
🔹 Ошибки оборачиваются в `` `${config.name} AI service error: ...` ``.

```typescript
// backend/src/services/providers/googleProvider.ts
export async function* streamChatCompletion(
  messages: ChatMessage[],
  model?: string,
  signal?: AbortSignal
): AsyncGenerator<StreamChunk>; // v0.9.0: StreamChunk, не string
```
🔹 Нативный SDK `@google/genai`. `responseMimeType: 'application/json'`, `responseSchema: RESPONSE_SCHEMA`.
🔹 `MAX_RETRIES = 1`, задержка 10 секунд, abort-aware `sleep`. **v0.9.0:** добавлен `hasYielded` guard.
🔹 **v0.9.0:** извлекает `chunk.usageMetadata` и yield-ит `usage`-чанк после последнего content.

## 6. Актуальные эндпоинты

Метод	       URL	                                   Описание                                                             Формат ответа
GET	       /api/health	         Проверка доступности бэкенда (Cron-Job.org + v0.11.0 useBackendHealth)                     text/plain
GET	       /api/quota	         Read-only снапшот per-IP остатков квоты + правила `MODEL_LIMITS` + динамические OpenRouter-модели   application/json (ApiResponse)
GET	       /api/models/openrouter-free	 Динамический whitelist free-моделей OpenRouter (максимум 3, поддерживающих structured output)   application/json (ApiResponse)
POST	   /api/chat	         Отправка сообщений в Google Gemini / Groq / OpenRouter, стриминг ответа                       text/event-stream (SSE)

🔹 Публичной аутентификации в проекте нет (нет пользователей, нет JWT).
🔹 Эндпоинты защищены rate-limiter'ами и model-quota middleware. **v0.15.3:** per-IP идентификация клиента во всех лимитерах и в `/api/quota` строится на `getClientIp(req)` из `utils/clientIp.ts`, а не на `req.ip`; `server.ts` поднял `app.set('trust proxy', 2)`. Без этого `req.ip` резолвился в Render-internal `10.x.x.x` (менялся на каждом запросе) и per-IP квота обходилась открытием второй вкладки.
🔹 **v0.8.0:** compare-режим открывает два параллельных запроса к `/api/chat`. Rate-limiter считает их как два независимых запроса.
🔹 **v0.9.0:** SSE-формат расширен необязательным payload `{"usage":{...}}` перед `[DONE]`.
🔹 **v0.13.0:** SSE-формат расширен необязательным payload `{"quota":{...}}` перед `[DONE]`; добавлен `GET /api/quota`.
🔹 **v0.15.0:** добавлен `GET /api/models/openrouter-free`; `/api/quota` возвращает и динамические OpenRouter-модели.
🔹 **v0.15.3:** `/api/quota` использует `getClientIp(req)` — цифры в `ModelQuotaBadge` совпадают с фактическими счётчиками `modelQuotaPeek` / `modelQuotaConsume`. HTTP-статусы, тела ответов и SSE-контракт — без изменений.
🔹 **v0.16.0:** новых эндпоинтов нет. Изменения касаются только источника per-IP идентификатора (`getClientIp` вместо `req.ip`).

## 7. Инструкция для ИИ-ассистента

**При работе над проектом, пожалуйста, учитывай:**
- Стек зафиксирован: React 19 + TS + Vite + MUI + react-markdown на фронтенде; Node.js + Express + TypeScript (CommonJS) на бэкенде; Google Gemini через нативный SDK `@google/genai`; OpenAI-совместимые провайдеры (сейчас — Groq) через OpenAI SDK (`openai`) в универсальном адаптере. Не предлагай замены без явного запроса.
- База данных отсутствует по дизайну. История чата — в sessionStorage.
- Никакой серверной аутентификации.
- API-ключи `GOOGLE_API_KEY` и `GROQ_API_KEY` — только на бэкенде.
- Стриминг обязателен. Все новые эндпоинты, работающие с ИИ, должны возвращать SSE.
- **Правило бесплатной разработки:** только AI-провайдеры с бесплатным тарифом.
- Выбор провайдера — через `getProviderForModel()`. Диспетчеризация — по `provider.sdk`. Не добавляй silent fallback.
- **SDK:** Google — нативный `@google/genai`; все OpenAI-совместимые — **один универсальный файл `openaiCompatibleProvider.ts`**. **Не возвращай Google на OpenAI-совместимый эндпоинт.** **Не создавай отдельный файл на каждый OpenAI-совместимый upstream.** **Не переводи Groq на отдельный SDK.**
- **Универсальный провайдер:**
  - Единственная точка входа — `openaiCompatibleProvider.ts`. Логика retry, JSON-mode, abort, `maxRetries: 0` живёт в одном месте.
  - Клиент создаётся лениво и кэшируется по `config.name`. Не переноси инициализацию на верхний уровень файла.
  - Все специфичные данные — через `config: ProviderConfig`. Не хардкодь baseURL, env-переменную или имя провайдера в тексте ошибки.
- Обязательно применяй `stripThinkBlocks` в `aiService.ts`. **v0.9.0:** работает с `StreamChunk`; content фильтруется, usage pass-through.
- **Typed streaming (v0.9.0, обязательно):** все async-генераторы стриминга возвращают `AsyncGenerator<StreamChunk>`, а не `AsyncGenerator<string>`. `StreamChunk = { type: 'content'; text } | { type: 'usage'; usage: TokenUsage }`. **Не возвращай голые строки** — это сломает доставку usage. `usage` yield-ится максимум один раз, после последнего content, только если `!signal?.aborted`. **Не yield-и usage после abort.**
- **`hasYielded` guard (обязателен в обоих провайдерах):** retry запрещён после первого yield-а. В `googleProvider.ts` добавлен в v0.9.0.
- **JSON-режим обязателен:**
  - Google: `responseMimeType: 'application/json'` + `responseSchema: RESPONSE_SCHEMA`. **Не удаляй `responseSchema`, `required`, инструкции из `description`.**
  - OpenAI-совместимые: `response_format: { type: 'json_object' }`. **Не удаляй.**
- **Usage extraction (v0.9.0, обязательно):**
  - Google: из `chunk.usageMetadata` — `promptTokenCount` / `candidatesTokenCount` / `totalTokenCount`.
  - OpenAI-совместимые: `stream_options: { include_usage: true }` + `chunk.usage.prompt_tokens` / `completion_tokens` / `total_tokens`. **Не удаляй `stream_options`** — без него usage не придёт.
- **Retry-политика:**
  - Google: **ровно 1 retry** при `429 / 500 / 502 / 503 / 504`, задержка **10 секунд**.
  - OpenAI-совместимые: **до 2 retry** с задержкой **2 секунды** при `json_validate_failed` / вложенный `status_code 400` / `429/500/502/503/504` / fallback по строке `"Failed to generate JSON"`.
  - `sleep` в обоих провайдерах abort-aware.
- **Отмена запроса:** `chatController.ts` создаёт `AbortController` и связывает с `res.on('close')`. Abort не логируется как `[Chat Error]`.
- **Frontend AbortError:** `services/api.ts` тихо игнорирует `AbortError`.
- **Dev-прокси Vite:** `timeout` и `proxyTimeout` — не менее 120 000 мс.
- **Дефолтная модель: `openai/gpt-oss-120b`.** UI-дефолт (`AVAILABLE_MODELS[0]`) и backend-дефолт (`DEFAULT_MODEL`) обязаны совпадать.
- **Не возвращай удалённые модели** `gemini-2.5-flash`, `gemini-3.7-flash`, `qwen/qwen3.6-27b`.
- Структурированный вывод обязателен. Все изменения, влияющие на формат ответа ИИ, должны проходить через `ARCHITECT_SYSTEM_PROMPT`, `RESPONSE_SCHEMA` и `parseProjectResponse`.
- **Нормализация истории для API:** assistant-сообщения никогда не отправляются в API в виде сырого `content`. `buildConversation` пропускает их через `normalizeAssistantContentForHistory`.
- **Parse cache:** `parseProjectResponse` вызывается не более одного раза на пару (messageId, content).
- **Единый скроллбар:** каждое сообщение в ленте обёрнуто в `Box` с `flexShrink: 0` внутри `SingleMessageRow` / `ComparePairRow`. Внутренние вертикальные скроллы не создавать.
- **Compare-режим:**
  - Один ход = два параллельных `streamChat()` к тому же `POST /api/chat`. **Backend не менять.**
  - `UIMessage.modelId` и `comparePairId` — опциональны.
  - `buildConversation` — единственная точка сборки API-истории.
  - `computePlanDiff` — блочное сравнение. Не превращай в line-diff.
  - `SplitView` не устанавливает `maxHeight` / `overflow` на детей.
  - `compareMode` / `compareModelA` / `compareModelB` — **не персистить**.
- **Метрики и рейтинг (v0.9.0):**
  - `metrics` и `feedback` — часть `UIMessage`; хранятся в sessionStorage автоматически. **Не создавай отдельный storage-ключ.**
  - `metrics.latencyMs` замеряется клиентским `performance.now()` вокруг `streamChat()`.
  - `metrics.promptTokens` / `completionTokens` / `totalTokens` приходят с бэкенда через `onUsage`.
  - `feedback` — `'saved' | 'dismissed' | undefined`. `handleMessageFeedback` в `ChatPage` — единственная точка обновления.
  - `MessageMetricsBar` рендерится только при `message.role === 'assistant' && !message.isStreaming && message.metrics !== undefined`.
  - `SessionDashboard` рендерится только при непустом `sessionStats`.
  - `formatLatency` — единственная точка форматирования latency.
  - **Не переноси `metrics` / `feedback` в отдельные поля или ключи storage** — они должны быть частью `UIMessage`.
- **Экспорт (v0.10.0):**
  - Чистые форматтеры — только в `utils/exportFormats.ts`. Сохранение файла — только через `utils/fileExport.ts`. Компонент `ExportMenu` — презентационный (props `messages` + `disabled`).
  - **Не воскрешай** удалённые legacy-поля `entities[]` / `endpoints[]`; **не меняй** `ARCHITECT_SYSTEM_PROMPT` / `RESPONSE_SCHEMA` / `parseProjectResponse` ради экспорта. SQL/OpenAPI строятся эвристикой по заголовкам `sections[]`.
  - Ошибки сохранения — в `console.error`, **никогда** в `ErrorSnackbar`.
  - Отмена пользователем нативного save-диалога (`AbortError`) — тихий no-op, fallback не вызывается.
  - Экспорт **не пишет** в `sessionStorage` / `localStorage`.
- **UX-инфраструктура (v0.11.0):**
  - `useBackendHealth` — единственная точка опроса `/api/health`. Не дублируй пинг в компонентах. `BASE_URL` резолвится так же, как в `services/api.ts` (обрезка хвостовых слэшей у `VITE_API_URL`).
  - Health gate живёт **над роутером** (в `AppShell` внутри `App.tsx`). Не переноси `useBackendHealth()` в `ChatPage` — иначе пользователь увидит пустой чат во время холодного старта.
  - `ChatPage` использует `height: '100%'`, а не `'100vh'`. Возврат к `'100vh'` сломает раскладку под `GlobalNavBar` в `AppShell`.
  - `GlobalNavBar` — презентационный компонент: бренд + GitHub-ссылка. Переключатель языка **не добавляй** до появления `LanguageContext` и `translations/` (i18n сознательно отложен на финальный этап).
  - `ErrorBoundary` — классовый. Fallback не использует router-контекст, поэтому boundary размещён **над** `BrowserRouter`. Не переноси его внутрь роутера без необходимости.
  - `LoadingSpinner` — переиспользуемый атом. Для `React.lazy` используй `fullScreen`-режим, а не дублируй `CircularProgress` в каждом fallback.
  - `styles/scrollbar.ts` — единственное место глобальных scrollbar-стилей. Не дублируй `::-webkit-scrollbar` локально и не добавляй Firefox-override (`scrollbar-width`) без явного запроса.
  - UX-инфраструктура **не пишет** в `sessionStorage` / `localStorage` и не вводит новых env-переменных.
- **Final polish and adaptivity (v0.12.0, superseded in v0.16.0):**
  - `pages/ChatPage.tsx` подгружается через **статический** импорт в `App.tsx` (v0.16.0, отступление от правила v0.12.0). **Не возвращай `React.lazy`** без явного запроса и без предварительного устранения рассинхронизации чанков на уровне прокси/деплоя — именно lazy-чанк `ChatPage-<hash>.js` триггерил production-only React #321 в сценарии с VPN-прокси. Резервный путь возврата — восстановить `React.lazy` + `<Suspense fallback={<LoadingSpinner fullScreen label="Loading chat..." />}>` в `AppShell` и убедиться, что прокси отдаёт HTML и хэшированные ассеты атомарно (без stale-кэша).
  - `<Routes>` в `AppShell` больше **не обёрнут** в `<Suspense>`. `LoadingSpinner`, `lazy`, `Suspense` не импортируются в `App.tsx`. Если в будущем появятся новые lazy-loaded страницы — reintroduce `Suspense` только вокруг их `<Routes>`, но `ChatPage` держи статическим.
  - Health gate (`useBackendHealth`) по-прежнему стоит **над** `Routes`: `WakeUpScreen` показывается до готовности бэкенда, `ChatPage` — после. Порядок не менялся.
  - `MessageSideContent`, `SingleMessageRow`, `ComparePairRow` (в `MessageRows.tsx`) и `SplitView` обёрнуты в `React.memo` через `memo(function ComponentName(...))` **с сохранением имени компонента**. **Не удаляй `memo`** — без него ре-рендеры `ChatPage` будут проходить весь презентационный слой при каждом изменении несвязанного состояния (search query, toggle другой карточки, snackbar).
  - `ChatInput.tsx` использует **два** контрола отправки (`IconButton` на `xs`, `Button` c подписью «Send» на `sm+`), оба с общим `handleSend` и `canSend`. CSS-only переключение через `sx={{ display: { xs, sm } }}` — не через `useMediaQuery`.
  - Тёмная тема настроена в `App.tsx` через `createTheme({ palette: { mode: 'dark' } })`. Не переопределяй локально.
  - **Отложено на финальный релиз:** i18n (`LanguageContext`, `translations/en.json` + `ru.json`, кнопка EN/RU в `GlobalNavBar`, сохранение языка в localStorage, опционально `es/fr/de/zh`), публичный `README.md`, файлы сообщества (`LICENSE` MIT, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`), `.github/ISSUE_TEMPLATE/` (bug / feature / task / config). **Не реализовывай их без явного запроса.**
- **Bundle hardening, quota IP, DOM robustness (v0.15.3 / v0.16.0):**
  - **Client IP для квот и лимитеров — только через `getClientIp(req)`.** Все per-IP ключи (model-quota, burst/sustained/daily/global, `/api/quota`) строятся из `req.ip` **только после** `app.set('trust proxy', 2)`. Прямой `req.ip` без этой настройки резолвится в Render-internal `10.x.x.x` и обходит per-IP квоты (см. v0.15.3 в логе изменений). Не заменяй `getClientIp` обратно на `req.ip` ни в `middleware/modelQuotaLimiter.ts`, ни в `/api/quota`.
  - **`app.set('trust proxy', 2)`** в `server.ts` обязателен для цепочки `client → Cloudflare edge → Render edge → app`. Не понижай до `1` — это откроет старую проблему (per-IP ключи по внутренним адресам). Если цепочка прокси меняется (убираем Cloudflare / добавляем третий edge) — синхронно правь `trust proxy` и `TRUSTED_PROXY_HOPS`.
  - **`TRUSTED_PROXY_HOPS` (env, default `2`)** в `utils/clientIp.ts` должен совпадать с `app.set('trust proxy', …)`. Значение `0` полностью отключает XFF-резолвинг (используется `req.ip`); не устанавливай его в prod-деплое с Cloudflare+Render.
  - **`DEBUG_QUOTA` (env, default off).** Включать `DEBUG_QUOTA=true` только на время диагностики квот. Логи `[quota]` в `modelQuotaLimiter.ts` структурные (JSON: `pid`, `rawIp`, `clientIp`, `clientIpLooksPrivate`, `xff`, `model`, `ipKey`, `globalKey`, `ipRemaining`, `globalRemaining`, `note`). При выключенном флаге — полный no-op; удалять сам код диагностики не нужно.
  - **`vite.config.ts` (v0.16.0) — обязательный bundle hardening.** `resolve.alias` для `react` / `react/jsx-runtime` / `react/jsx-dev-runtime` / `react-dom` / `react-dom/client` / `react-dom/server` через **anchored regex** (`/^react$/`, `/^react-dom$/` и т.д.), а не строки (иначе `'react'` матчит `react-markdown`, `react-router-dom` и т.п.). Плюс `resolve.dedupe: ['react', 'react-dom']` как второй слой и `optimizeDeps.include` для тех же entry-точек. **Не удаляй alias-правила** — без них Vite/Rollup может развести `ReactSharedInternals` по разным чанкам и снова спровоцировать `#321`. `__dirname` резолвится через `fileURLToPath(import.meta.url)` (ESM-safe) — не заменяй на CJS `__dirname`.
  - **`main.tsx` (v0.16.0) — defensive-patch `Node.prototype.removeChild`.** Сохранять идемпотентность через `__removeChildPatchedByApp__` guard на прототипе. Патч срабатывает только при `child.parentNode !== this` (узел уже отсоединён сторонним кодом) и возвращает `child` вместо `throw`; во всех остальных случаях — вызов оригинала. Не расширяй патч на `appendChild` / `insertBefore` — это выходит за рамки задачи и легко ломает React reconciliation.
  - **`index.html` (v0.16.0) — `<meta name="google" content="notranslate" />`.** Первичная защита от Google / Microsoft Translator, которые мутируют DOM и ломают React unmount. Не удаляй мету при рефакторинге `<head>`; defensive-патч в `main.tsx` её не заменяет, они работают вместе.
  - **Возврат `React.lazy` для `ChatPage`** — только когда прокси/деплой гарантируют atomic-инвалидацию хэшированных ассетов (нет `?__cpo`-style переписывания URL, отдаётся либо весь новый бандл, либо весь старый). До этого — static import как постоянное решение.
  - **Правила затронутых файлов (не менять без явного запроса):** `backend/src/server.ts` (`trust proxy`, `/api/quota` через `getClientIp`), `backend/src/middleware/modelQuotaLimiter.ts` (`getClientIp` в обеих фазах), `backend/src/utils/clientIp.ts` (не «упрощать» до `req.ip`), `frontend/vite.config.ts` (alias + dedupe + optimizeDeps), `frontend/src/main.tsx` (removeChild patch), `frontend/index.html` (notranslate meta), `frontend/src/App.tsx` (static ChatPage).
  - **`UIMessage`, `StreamChunk`, `TokenUsage`, `RESPONSE_SCHEMA`, `ARCHITECT_SYSTEM_PROMPT`, `parseProjectResponse`, `sessionStorage` / `localStorage`, SSE-контракт, compare / diff / selection / filters / import / export / metrics / preferences / search** — без изменений относительно v0.15.1. Новых npm-зависимостей и storage-ключей нет. Новые env-переменные (`DEBUG_QUOTA`, `TRUSTED_PROXY_HOPS`) — опциональны, обе на бэкенде.
- **Разделение слоёв:**
  - Чистые хелперы → `pages/chatPageHelpers.ts` (UI-хелперы) и `utils/exportFormats.ts` (экспорт).
  - Презентационные компоненты строк → `components/chat/MessageRows.tsx`.
  - Общие UI-атомы и shell-компоненты → `components/common/`.
  - Хуки → `hooks/`.
  - Глобальные стили → `styles/`.
  - `App.tsx` — shell (провайдеры + health gate + layout frame + lazy-loaded страницы). `ChatPage.tsx` — оркестратор чата.
- **Этап 7:** специализированные шаблоны ДОЛЖНЫ сохранять базовый `ARCHITECT_SYSTEM_PROMPT` без изменений. Universal-шаблон обязан остаться байт-в-байт равен `ARCHITECT_SYSTEM_PROMPT`.
- **Обязательные секции плана — только Summary, Tech Stack, Risks.**
- **`plan.summary` — массив 3–6 буллитов (`string[]`), НЕ строка.**
- **Tech Stack:** массив `{area, options[]}`, строго 2 альтернативы на area.
- **sections:** 0–2 блока, максимум 4 строки/элемента, столбцов 2–3.
- **risks:** 1–4 записи.
- **Языковая политика:** UI-метки — английский; весь остальной контент — на языке пользователя.
- **MUI v9:**
  - layout-пропсы (`alignItems`, `justifyContent`, `display`, `gap`, `flexWrap`) — через `sx`.
  - `TextField` — только `slotProps.htmlInput` / `slotProps.input`.
  - `Switch.onChange` — `(event: ChangeEvent<HTMLInputElement>, checked: boolean) => void`.
  - Icons — правильные имена outlined-вариантов (`DeleteOutlined`, не `DeleteOutline`).
- **IdeaCard** — контролируемый сворачиваемый компонент (`{ plan, expanded, onToggle }`). Состояние раскрытия в `ChatPage`. Не переноси раскрытие внутрь `IdeaCard`.
- **Не возвращай MUI `<Collapse>` внутрь `IdeaCard`.** CSS-grid.
- **IdeaCard — без внутреннего скролла.** Никаких `maxHeight` / `overflowY: auto` на `CardContent`.
- **sessionStorage** — единственное хранилище истории чата. Все операции через `utils/sessionStorage.ts`. Не пиши в storage плейсхолдер со `isStreaming: true`. **v0.9.0:** не добавляй отдельный ключ для метрик. **v0.10.0:** экспорт в storage не пишет. **v0.11.0:** UX-инфраструктура в storage не пишет. **v0.12.0:** final polish в storage не пишет.
- **localStorage** — хранилище настроек промпта. Ключ `ai-prompt-settings`. `Clear history` не должен сбрасывать `promptSettings`.
- **SystemPromptViewer** — контролируемый компонент (`{ open, onClose, prompt, templateId, onApply }`).
- **PROMPT_TEMPLATES** — единый источник правды. Не хардкодь шаблоны в `SystemPromptViewer` или `ChatPage`.
- Единый стиль кода:
	- Frontend: функциональные компоненты, MUI `sx`, `import type`, `React.memo` / `useMemo` / `useCallback`, `React.lazy` + `Suspense`, `ErrorBoundary`, `export default` для страниц.
	- Backend: `asyncHandler`, `ApiResponse`-формат для JSON, комментарии на английском.
- Весь код и комментарии — только на английском. Кириллица запрещена.
- При добавлении новых страниц или компонентов обновляй роутинг (`App.tsx`), типы (`types/`) и, при необходимости, `translations/`.
- Прокси Vite (`/api` → `localhost:3000`) должен оставаться рабочим.
- `vercel.json` с rewrites обязателен.
- Cron-Job.org продолжает пинговать `/api/health` каждые 5 минут. **v0.11.0:** тот же эндпоинт используется `useBackendHealth` для пробуждения фронтенда — Cron-Job.org снижает вероятность увидеть `WakeUpScreen` при первом заходе.
- **WakeUpScreen + useBackendHealth реализованы (v0.11.0 — Этап 14, ROADMAP Этап 11).**
- **Final polish and adaptivity реализован (v0.12.0 — Этап 15, ROADMAP Этап 13).** Часть ROADMAP-этапа 13 (README, community files, issue templates) и ROADMAP-этап 12 (i18n) **сознательно отложены** на финальный релиз.
- Состояние чата не персистится на сервере. Экспорт — только через явный экспорт в файл. **(Реализовано в v0.10.0 — см. Этап 13.)**
- Лимиты Google Gemini и Groq (free tier) — реальное ограничение. **В compare-режиме квота расходуется вдвое быстрее.**
- Fallback обязателен. При невалидном JSON `parseProjectResponse` возвращает `null`, и рендерится обычный Markdown. Не выбрасывай исключения в UI.
- Не добавляй третий режим ответа (`kind`) без явного запроса.