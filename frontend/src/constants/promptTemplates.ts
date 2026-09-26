// Prompt templates for the "System Prompt" customization feature (Stage 7).
//
// The universal template re-uses ARCHITECT_SYSTEM_PROMPT verbatim, so the
// default behaviour of the application is unchanged. Specialized templates
// append a short "ADDITIONAL CONTEXT FOR THIS SESSION" block that steers
// the model toward the concerns of a specific project type while keeping
// the JSON contract (plan / answer) intact.
//
// Adding a new template is a matter of appending one more entry to
// PROMPT_TEMPLATES. The UI (SystemPromptViewer) renders every entry that
// it finds here, so no other file needs to be touched.

import { ARCHITECT_SYSTEM_PROMPT } from './systemPrompt';

export interface PromptTemplate {
  id: string;
  label: string;
  description: string;
  prompt: string;
}

const WEB_ADDENDUM = `

ADDITIONAL CONTEXT FOR THIS SESSION:
The user is designing a web application (SaaS, dashboard, marketplace, or similar).
Prefer stack areas such as "Frontend", "Backend", "Database", "Hosting", "Auth", "Payments".
When suggesting sections, favor "Database Entities", "API Endpoints", "User Roles", "Deployment".
Call out concerns such as authentication, rate limiting, SEO, and data privacy when relevant.`;

const MOBILE_ADDENDUM = `

ADDITIONAL CONTEXT FOR THIS SESSION:
The user is designing a mobile application.
Prefer stack areas such as "Mobile Framework", "State Management", "Backend", "Push Notifications", "Analytics".
When suggesting sections, favor "Screens", "Navigation Flow", "Offline Strategy", "App Store Release".
Call out concerns such as platform parity (iOS/Android), battery usage, and store review guidelines.`;

const ML_ADDENDUM = `

ADDITIONAL CONTEXT FOR THIS SESSION:
The user is designing a machine learning project.
Prefer stack areas such as "ML Framework", "Data Pipeline", "Training Infra", "Serving", "Storage".
When suggesting sections, favor "Datasets", "Training Pipeline", "Evaluation Metrics", "Model Serving".
Call out concerns such as data quality, model drift, evaluation cost, and reproducibility.`;

const PET_ADDENDUM = `

ADDITIONAL CONTEXT FOR THIS SESSION:
The user is planning a small pet project or learning exercise.
Prefer a minimal, low-cost stack: a single framework, a managed database, and a simple deploy target.
Keep sections short (0-2). Focus on the smallest feature set that delivers the core idea.
Risks should emphasize scope creep and time management over infrastructure concerns.`;

export const PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'universal',
    label: 'Universal (default)',
    description: 'Balanced prompt suitable for any project type.',
    prompt: ARCHITECT_SYSTEM_PROMPT,
  },
  {
    id: 'web',
    label: 'Web application',
    description: 'Optimized for SaaS, dashboards, and web services.',
    prompt: `${ARCHITECT_SYSTEM_PROMPT}${WEB_ADDENDUM}`,
  },
  {
    id: 'mobile',
    label: 'Mobile app',
    description: 'Optimized for iOS / Android applications.',
    prompt: `${ARCHITECT_SYSTEM_PROMPT}${MOBILE_ADDENDUM}`,
  },
  {
    id: 'ml',
    label: 'Machine learning',
    description: 'Optimized for ML, data pipelines, and model serving.',
    prompt: `${ARCHITECT_SYSTEM_PROMPT}${ML_ADDENDUM}`,
  },
  {
    id: 'pet',
    label: 'Pet project',
    description: 'Minimal stack for a small learning project.',
    prompt: `${ARCHITECT_SYSTEM_PROMPT}${PET_ADDENDUM}`,
  },
];

export const DEFAULT_TEMPLATE_ID = 'universal';

// Returns the template with the given id, or the universal template when
// the id is unknown (e.g. persisted from an older version of the app).
export function getTemplateById(id: string): PromptTemplate {
  return (
    PROMPT_TEMPLATES.find((template) => template.id === id) ??
    PROMPT_TEMPLATES[0]
  );
}