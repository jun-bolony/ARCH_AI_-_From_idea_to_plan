// Robust parser/validator for the structured project response JSON.
//
// The model is instructed to return raw JSON, but in practice it may:
//   - wrap the JSON in a ```json ... ``` fence,
//   - prepend a short sentence before the JSON,
//   - omit the "kind" discriminator,
//   - return legacy shapes for "stack" (an object with frontend/backend/db,
//     or an array of { area, recommendation }) and legacy top-level
//     "entities"/"endpoints" arrays,
//   - return "summary" as a single paragraph string instead of an array
//     of bullets (legacy Stage 4 shape),
//   - omit the AI-generated "title" (legacy sessions produced before
//     the field was introduced),
//   - omit the localised "labels" object (legacy sessions produced before
//     the field was introduced).
//
// This module:
//   1. Extracts the first plausible JSON object from the raw text.
//   2. Detects the response kind ("plan" or "answer"); if "kind" is
//      missing, it is inferred from the shape of the object.
//   3. Normalizes stack shapes into ProjectStackArea[].
//   4. Normalizes dynamic sections; converts legacy entities/endpoints
//      into table sections when "sections" is absent.
//   5. Normalizes "summary" into a string[] (Stage 5 bullet list).
//   6. Normalizes "title" into a non-empty string, falling back to the
//      previous hard-coded header for legacy payloads.
//   7. Normalizes "labels" into a three-key object, falling back to the
//      classic English titles for legacy payloads.
//   8. Returns null when the content cannot be interpreted at all,
//      so the caller can fall back to plain Markdown rendering.

import type {
  ProjectAnswer,
  ProjectListSection,
  ProjectListItem,
  ProjectPlan,
  ProjectPlanRisk,
  ProjectPlanRiskSeverity,
  ProjectResponse,
  ProjectSection,
  ProjectStackArea,
  ProjectStackOption,
  ProjectTableSection,
} from '../types/chat';

const isString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const toStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter(isString) : [];

// Fallback title used for legacy plan payloads that predate the AI-
// generated title field. Matches the previous hard-coded card header
// byte-for-byte so old sessions keep rendering the same way.
const DEFAULT_PLAN_TITLE = 'Development Plan';

// Fallback labels used for legacy plan payloads that predate the
// localised labels field. Matches the previous hard-coded section
// headers so old sessions keep rendering the same way.
const DEFAULT_PLAN_LABELS = {
  summary: 'Summary',
  stack: 'Tech Stack',
  risks: 'Risks',
} as const;

// ---------------------------------------------------------------------------
// Title parsing (AI-generated plan header)
// ---------------------------------------------------------------------------

function parseTitle(value: unknown): string {
  if (isString(value)) {
    return value;
  }
  return DEFAULT_PLAN_TITLE;
}

// ---------------------------------------------------------------------------
// Labels parsing (localised fixed section headers)
// ---------------------------------------------------------------------------

function parseLabels(value: unknown): {
  summary: string;
  stack: string;
  risks: string;
} {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_PLAN_LABELS };
  }
  const candidate = value as Record<string, unknown>;
  return {
    summary: isString(candidate.summary)
      ? candidate.summary
      : DEFAULT_PLAN_LABELS.summary,
    stack: isString(candidate.stack)
      ? candidate.stack
      : DEFAULT_PLAN_LABELS.stack,
    risks: isString(candidate.risks)
      ? candidate.risks
      : DEFAULT_PLAN_LABELS.risks,
  };
}

// ---------------------------------------------------------------------------
// Summary parsing (Stage 5)
// ---------------------------------------------------------------------------

// Accepts:
//   1. New shape: array of bullet strings.
//   2. Legacy shape: a single paragraph string. Split by line breaks and
//      bullet prefixes so it still renders as a bullet list.
function parseSummary(value: unknown): string[] | null {
  if (Array.isArray(value)) {
    const bullets = value.filter(isString);
    return bullets.length > 0 ? bullets : null;
  }

  if (isString(value)) {
    const lines = value
      .split(/\r?\n+/)
      .map((line) => line.replace(/^[\s\-*•]+/, '').trim())
      .filter((line) => line.length > 0);
    return lines.length > 0 ? lines : [value];
  }

  return null;
}

// ---------------------------------------------------------------------------
// Stack parsing
// ---------------------------------------------------------------------------

function parseStackOptions(value: unknown): ProjectStackOption[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: ProjectStackOption[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    if (!isString(candidate.name)) {
      continue;
    }
    result.push({
      name: candidate.name,
      note: isString(candidate.note) ? candidate.note : '',
    });
  }
  return result;
}

// Accepts:
//   1. New shape: array of { area, options: [{ name, note }] }.
//   2. Intermediate shape: array of { area, recommendation }.
//   3. Legacy shape: object with frontend/backend/db string fields.
function parseStack(value: unknown): ProjectStackArea[] {
  if (Array.isArray(value)) {
    const result: ProjectStackArea[] = [];
    for (const item of value) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      const candidate = item as Record<string, unknown>;
      if (!isString(candidate.area)) {
        continue;
      }

      const options = parseStackOptions(candidate.options);
      if (options.length > 0) {
        result.push({ area: candidate.area, options });
        continue;
      }

      // Fallback: single "recommendation" string from an earlier schema.
      if (isString(candidate.recommendation)) {
        result.push({
          area: candidate.area,
          options: [{ name: candidate.recommendation, note: '' }],
        });
      }
    }
    return result;
  }

  if (value && typeof value === 'object') {
    const candidate = value as Record<string, unknown>;
    const legacyMap: Array<[string, string]> = [
      ['frontend', 'Frontend'],
      ['backend', 'Backend'],
      ['db', 'Database'],
    ];
    const result: ProjectStackArea[] = [];
    for (const [key, label] of legacyMap) {
      if (isString(candidate[key])) {
        result.push({
          area: label,
          options: [{ name: candidate[key], note: '' }],
        });
      }
    }
    return result;
  }

  return [];
}

// ---------------------------------------------------------------------------
// Dynamic section parsing
// ---------------------------------------------------------------------------

function parseTableSection(
  title: string,
  candidate: Record<string, unknown>,
): ProjectTableSection | null {
  const columns = toStringArray(candidate.columns);
  if (columns.length === 0) {
    return null;
  }

  const rawRows = Array.isArray(candidate.rows) ? candidate.rows : [];
  const rows: string[][] = [];
  for (const row of rawRows) {
    if (!Array.isArray(row)) {
      continue;
    }
    const cells = row.map((cell) =>
      typeof cell === 'string' ? cell : String(cell ?? ''),
    );
    // Normalize cell count so the rendered table always matches the header.
    while (cells.length < columns.length) {
      cells.push('');
    }
    rows.push(cells.slice(0, columns.length));
  }

  if (rows.length === 0) {
    return null;
  }

  return { title, type: 'table', columns, rows };
}

function parseListSectionItems(value: unknown): ProjectListItem[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: ProjectListItem[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    if (!isString(candidate.title)) {
      continue;
    }
    result.push({
      title: candidate.title,
      description: isString(candidate.description)
        ? candidate.description
        : undefined,
    });
  }
  return result;
}

function parseListSection(
  title: string,
  candidate: Record<string, unknown>,
): ProjectListSection | null {
  const items = parseListSectionItems(candidate.items);
  if (items.length === 0) {
    return null;
  }
  return { title, type: 'list', items };
}

function parseSections(value: unknown): ProjectSection[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: ProjectSection[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    if (!isString(candidate.title)) {
      continue;
    }

    const sectionType = candidate.type;

    // Explicit "table" or infer from presence of "columns".
    if (
      sectionType === 'table' ||
      (sectionType === undefined && Array.isArray(candidate.columns))
    ) {
      const table = parseTableSection(candidate.title, candidate);
      if (table) {
        result.push(table);
      }
      continue;
    }

    // Explicit "list" or infer from presence of "items".
    if (
      sectionType === 'list' ||
      (sectionType === undefined && Array.isArray(candidate.items))
    ) {
      const list = parseListSection(candidate.title, candidate);
      if (list) {
        result.push(list);
      }
    }
  }
  return result;
}

// Legacy: convert top-level "entities" / "endpoints" arrays into sections.
// Only used when "sections" is missing from the payload.
function parseLegacySections(
  candidate: Record<string, unknown>,
): ProjectSection[] {
  const result: ProjectSection[] = [];

  if (Array.isArray(candidate.entities)) {
    const rows: string[][] = [];
    for (const entity of candidate.entities) {
      if (!entity || typeof entity !== 'object') {
        continue;
      }
      const e = entity as Record<string, unknown>;
      if (!isString(e.name)) {
        continue;
      }
      const fields = toStringArray(e.fields);
      if (fields.length === 0) {
        continue;
      }
      rows.push([e.name, fields.join(', ')]);
    }
    if (rows.length > 0) {
      result.push({
        title: 'Database Entities',
        type: 'table',
        columns: ['Entity', 'Fields'],
        rows,
      });
    }
  }

  if (Array.isArray(candidate.endpoints)) {
    const rows: string[][] = [];
    for (const endpoint of candidate.endpoints) {
      if (!endpoint || typeof endpoint !== 'object') {
        continue;
      }
      const e = endpoint as Record<string, unknown>;
      if (!isString(e.method) || !isString(e.path)) {
        continue;
      }
      rows.push([
        e.method.toUpperCase(),
        e.path,
        isString(e.description) ? e.description : '',
      ]);
    }
    if (rows.length > 0) {
      result.push({
        title: 'API Endpoints',
        type: 'table',
        columns: ['Method', 'Path', 'Description'],
        rows,
      });
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Risks parsing
// ---------------------------------------------------------------------------

function parseSeverity(value: unknown): ProjectPlanRiskSeverity | undefined {
  if (!isString(value)) {
    return undefined;
  }
  const normalized = value.toLowerCase();
  if (normalized === 'low' || normalized === 'medium' || normalized === 'high') {
    return normalized;
  }
  return undefined;
}

function parseRisks(value: unknown): ProjectPlanRisk[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: ProjectPlanRisk[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    if (!isString(candidate.title)) {
      continue;
    }
    result.push({
      title: candidate.title,
      description: isString(candidate.description)
        ? candidate.description
        : undefined,
      severity: parseSeverity(candidate.severity),
    });
  }
  return result;
}

// ---------------------------------------------------------------------------
// JSON extraction and top-level dispatch
// ---------------------------------------------------------------------------

// Extracts the first plausible JSON object from the raw text.
// Handles three cases:
//   1. The text is already pure JSON (starts with "{").
//   2. The text is wrapped in a ```json ... ``` fence.
//   3. The text contains a JSON object surrounded by prose.
function extractJsonObject(raw: string): string | null {
  const text = raw.trim();
  if (!text) {
    return null;
  }

  // Case 2: fenced code block.
  const fenceMatch = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }

  // Case 1: already JSON.
  if (text.startsWith('{')) {
    return text;
  }

  // Case 3: extract the outermost { ... } block.
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  return text.slice(firstBrace, lastBrace + 1);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  return value as Record<string, unknown>;
}

function parseAnswer(candidate: Record<string, unknown>): ProjectAnswer | null {
  if (!isString(candidate.text)) {
    return null;
  }
  return { kind: 'answer', text: candidate.text };
}

function parsePlan(candidate: Record<string, unknown>): ProjectPlan | null {
  const summary = parseSummary(candidate.summary);
  if (!summary) {
    return null;
  }

  const stack = parseStack(candidate.stack);
  if (stack.length === 0) {
    return null;
  }

  // Prefer the new "sections" array; fall back to legacy
  // top-level "entities" / "endpoints" when "sections" is absent.
  const sections =
    candidate.sections !== undefined
      ? parseSections(candidate.sections)
      : parseLegacySections(candidate);

  return {
    kind: 'plan',
    title: parseTitle(candidate.title),
    labels: parseLabels(candidate.labels),
    summary,
    stack,
    sections,
    risks: parseRisks(candidate.risks),
  };
}

// Public entry point: parses a raw assistant message into a
// ProjectResponse, or returns null when the content cannot be
// interpreted. Inference order:
//   1. Explicit "kind" field.
//   2. Fallback by shape: "summary" => plan, "text" => answer.
export function parseProjectResponse(raw: string): ProjectResponse | null {
  const json = extractJsonObject(raw);
  if (!json) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  const candidate = asRecord(parsed);
  if (!candidate) {
    return null;
  }

  if (candidate.kind === 'answer') {
    return parseAnswer(candidate);
  }

  if (candidate.kind === 'plan') {
    return parsePlan(candidate);
  }

  // Inference when "kind" is absent.
  const asPlan = parsePlan(candidate);
  if (asPlan) {
    return asPlan;
  }
  return parseAnswer(candidate);
}