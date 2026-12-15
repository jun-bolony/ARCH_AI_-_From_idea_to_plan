# Contributing to AI Project Architect

Thank you for considering contributing to AI Project Architect (ARCH)!

We welcome bug reports, feature suggestions, documentation improvements, and code contributions. Please follow the guidance below to keep changes consistent and maintainable.

## Code of Conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you agree to uphold its standards.

## Before You Start

- Search existing Issues before creating a new one.
- Use the repository Issue Forms for bug reports, feature requests, and technical tasks.
- For substantial changes, open an Issue first to discuss the proposed approach.
- Do not include API keys, tokens, personal data, or other secrets in Issues or Pull Requests.

## Reporting Bugs

When reporting a bug, include:

- A concise description of the problem.
- Steps to reproduce it.
- Expected and actual behavior.
- Browser, operating system, and application version where relevant.
- Relevant browser console output or backend logs, with secrets removed.

## Suggesting Features

Feature requests should explain the problem being solved, the expected behavior, and any alternatives considered. Include relevant examples or screenshots when useful.

## Development Environment

### Prerequisites

- Node.js 18, 20, or 22 LTS.
- npm.
- API credentials for any AI provider used during testing.

### Backend

```bash
cd backend
npm install
cp .env.example .env
```

Configure the required values in `.env`, using `.env.example` as the source of truth.

Start the backend:

```bash
npm run dev
```

Build the backend:

```bash
npm run build
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
```

Leave `VITE_API_URL` empty for local development when using the Vite proxy.

Start the frontend:

```bash
npm run dev
```

Build the frontend:

```bash
npm run build
```

Run the build commands for both applications before submitting changes that affect them.

## Code Style Guidelines

### General

- Write all source code, strings, documentation, and comments in English.
- Use clear and descriptive names for variables, functions, types, and components.
- Keep changes focused and prefer additive modifications over broad rewrites.
- Preserve existing behavior unless the Issue explicitly requires a behavior change.
- Do not commit generated output, local environment files, credentials, or build artifacts.

### Frontend

- Use React functional components and hooks.
- Use TypeScript and preserve the project's strict compiler settings.
- Use `import type` for type-only imports where required by the existing TypeScript configuration.
- Use Material UI components and the established `sx` styling conventions.
- Keep presentation components, hooks, utilities, and page-level orchestration in their established project layers.
- Preserve the existing static import strategy in `App.tsx`. Do not reintroduce `React.lazy` or route-level `Suspense` without investigating the documented production stability constraints.
- Preserve React singleton and Vite resolution settings.
- Keep browser storage keys and serialized session formats backward compatible unless a migration is explicitly planned.

### Backend

- Use TypeScript.
- Preserve the existing Express middleware and routing structure.
- Route asynchronous request handlers through the project's established async error-handling pattern.
- Keep provider-specific API behavior inside the provider/service layer.
- Preserve cancellation behavior and propagate `AbortSignal` through streaming operations.
- Preserve the SSE event contract, including completion, error, cancellation, and optional usage data.
- Keep provider and model configuration centralized in the existing configuration layer.
- Never expose API keys or secrets in responses or logs.

### Architecture and Compatibility

The following areas are sensitive and must not be changed casually:

- `ARCHITECT_SYSTEM_PROMPT` and `RESPONSE_SCHEMA`.
- `parseProjectResponse` and the generated project response format.
- Frontend message and session types.
- `sessionStorage` and `localStorage` keys and data formats.
- SSE event names and payload structures.
- Provider selection, model registration, quota, and rate-limit behavior.
- React singleton and production build configuration.

Before modifying one of these areas, inspect its callers and dependent types. Prefer backward-compatible extensions and update all affected tests and documentation.

## Testing

Before opening a Pull Request:

1. Run `npm run build` in `backend`.
2. Run `npm run build` in `frontend`.
3. Test the affected user flows manually.
4. Verify the relevant provider integration when provider code changes.
5. Verify streaming completion, cancellation, and error handling when chat or SSE code changes.
6. Verify import/export and session restoration when storage or serialization code changes.
7. Review the final diff and ensure no secrets or non-English source text were introduced.

If a test command is unavailable in the relevant package, state that clearly in the Pull Request instead of claiming it passed.

## Pull Requests

1. Create a focused branch from the repository's default branch.
2. Use a descriptive branch name, such as `feature/model-filter` or `fix/sse-cancellation`.
3. Make small, reviewable commits.
4. Follow [Conventional Commits](https://www.conventionalcommits.org/) where practical, for example `feat: add model filtering` or `fix: handle stream cancellation`.
5. Link the related Issue.
6. Describe the implementation, compatibility considerations, and tests performed.
7. Include screenshots or recordings for visible UI changes when appropriate.

## Security

Never commit credentials or secrets. Report security vulnerabilities using the private process described in [SECURITY.md](SECURITY.md).

Thank you for helping improve AI Project Architect!
