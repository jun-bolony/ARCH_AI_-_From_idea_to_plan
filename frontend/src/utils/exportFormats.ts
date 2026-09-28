// Pure formatting helpers for exporting chat sessions and parsed plans
// to working artifacts (Markdown, JSON, README, schema.sql, openapi.yaml,
// Mermaid diagram).
//
// Stage 10 (export to working artifacts). Every function in this module
// is side-effect free and independent of the DOM, so the formatting
// logic can be reused and tested without a browser.
//
// The plan format has evolved since the original roadmap entry for this
// stage (which referenced legacy "entities[]" and "endpoints[]" fields).
// The current ProjectPlan type has generic "sections[]" (tables and
// lists) and a "stack[]" array. The exports below adapt to the current
// schema:
//   - schema.sql    : built from table sections whose title mentions
//                     data / entities / schema / model / database.
//   - openapi.yaml  : built from sections whose title mentions
//                     API / endpoint / route / interface / http.
//   - Mermaid graph : built from the stack areas and the section titles.

import type {
  ProjectPlan,
  ProjectSection,
  ProjectTableSection,
  UIMessage,
} from '../types/chat';
import { parseProjectResponse } from './parseProjectPlan';

// Keywords used to identify sections that describe a data model.
const DATA_SECTION_KEYWORDS = [
  'data',
  'entit',
  'schema',
  'model',
  'database',
  'db',
  'table',
];

// Keywords used to identify sections that describe an API surface.
const API_SECTION_KEYWORDS = [
  'api',
  'endpoint',
  'route',
  'interface',
  'http',
  'rest',
];

// Returns true when the given section title contains one of the keywords
// (case-insensitive substring match).
function titleMatches(title: string, keywords: string[]): boolean {
  const lowered = title.toLowerCase();
  return keywords.some((keyword) => lowered.includes(keyword));
}

// Heuristic: a table section whose title mentions data storage.
function looksLikeDataSection(section: ProjectSection): boolean {
  return (
    section.type === 'table' &&
    titleMatches(section.title, DATA_SECTION_KEYWORDS)
  );
}

// Heuristic: a section whose title mentions an API surface.
function looksLikeApiSection(section: ProjectSection): boolean {
  return titleMatches(section.title, API_SECTION_KEYWORDS);
}

// Converts an arbitrary string into a safe SQL / Mermaid identifier:
// lowercase, alphanumerics and underscores only, no leading/trailing
// underscores. Falls back to "unnamed" when nothing survives.
function toIdentifier(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.length > 0 ? cleaned : 'unnamed';
}

// Escapes a string for safe use inside a Mermaid node label. Mermaid
// labels are delimited by double quotes; internal double quotes are
// replaced with single quotes, and brackets/braces are stripped so they
// are not interpreted as node-shape markers.
function escapeMermaidLabel(text: string): string {
  const stripped = text.replace(/[[\]{}()]/g, '').replace(/"/g, "'");
  return stripped.trim().length > 0 ? stripped : 'Unnamed';
}

// ---------------------------------------------------------------------------
// Plan-level exports
// ---------------------------------------------------------------------------

// Renders a parsed plan as Markdown. The heading level is configurable:
// the session export uses level 3 (nested under the assistant heading),
// the README export uses level 2 (directly under "# Project Plan").
export function planToMarkdown(plan: ProjectPlan, level: number = 2): string {
  const h = '#'.repeat(Math.max(1, Math.min(6, level)));
  const sub = '#'.repeat(Math.max(1, Math.min(6, level + 1)));
  const lines: string[] = [];

  if (plan.summary.length > 0) {
    lines.push(`${h} Summary`, '');
    plan.summary.forEach((bullet) => lines.push(`- ${bullet}`));
    lines.push('');
  }

  if (plan.stack.length > 0) {
    lines.push(`${h} Tech Stack`, '');
    plan.stack.forEach((area) => {
      lines.push(`${sub} ${area.area}`, '');
      area.options.forEach((option) => {
        lines.push(
          option.note
            ? `- **${option.name}** - ${option.note}`
            : `- **${option.name}**`,
        );
      });
      lines.push('');
    });
  }

  plan.sections.forEach((section) => {
    lines.push(`${h} ${section.title}`, '');
    if (section.type === 'table') {
      lines.push(`| ${section.columns.join(' | ')} |`);
      lines.push(`| ${section.columns.map(() => '---').join(' | ')} |`);
      section.rows.forEach((row) => {
        lines.push(`| ${row.join(' | ')} |`);
      });
    } else {
      section.items.forEach((item) => {
        lines.push(
          item.description
            ? `- **${item.title}** - ${item.description}`
            : `- ${item.title}`,
        );
      });
    }
    lines.push('');
  });

  if (plan.risks.length > 0) {
    lines.push(`${h} Risks`, '');
    plan.risks.forEach((risk) => {
      const severity = risk.severity ? ` [${risk.severity}]` : '';
      const description = risk.description ? ` - ${risk.description}` : '';
      lines.push(`- **${risk.title}**${severity}${description}`);
    });
    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
}

// Renders the plan as a README.md-style document.
export function planToReadme(plan: ProjectPlan): string {
  return `# Project Plan\n\n${planToMarkdown(plan, 2)}`;
}

// Renders data-model table sections as a schema.sql script. Columns are
// emitted as TEXT by default; a column named exactly "id" (or ending in
// "_id") is emitted as the primary key when it is the first column.
export function planToSql(plan: ProjectPlan): string {
  const dataSections = plan.sections.filter(
    (section): section is ProjectTableSection => looksLikeDataSection(section),
  );

  const lines: string[] = [
    '-- Generated by AI Project Architect',
    `-- Exported: ${new Date().toISOString()}`,
    '',
  ];

  if (dataSections.length === 0) {
    lines.push(
      '-- No data-model sections were found in this plan.',
      `-- To generate SQL, include a table section whose title contains one of: ${DATA_SECTION_KEYWORDS.join(', ')}.`,
      '',
    );
    return lines.join('\n');
  }

  dataSections.forEach((section) => {
    const tableName = toIdentifier(section.title);
    lines.push(`CREATE TABLE ${tableName} (`);
    const columnDefs = section.columns.map((column, index) => {
      const columnName = toIdentifier(column);
      const isIdLike =
        /^id$/i.test(column.trim()) || /_id$/i.test(column.trim());
      if (index === 0 && isIdLike) {
        return `  ${columnName} INTEGER PRIMARY KEY`;
      }
      return `  ${columnName} TEXT`;
    });
    lines.push(columnDefs.join(',\n'));
    lines.push(');', '');
  });

  return lines.join('\n').trimEnd() + '\n';
}

// Renders API-surface sections as an OpenAPI 3.0.3 document. Endpoint
// extraction is heuristic:
//   - In a table section, rows are scanned for a cell that looks like a
//     path ("/...") and a cell that looks like an HTTP method.
//   - In a list section, each item becomes a GET endpoint under a path
//     derived from its title.
// When nothing matches, a valid skeleton with an empty paths object is
// produced.
export function planToOpenApi(plan: ProjectPlan): string {
  const apiSections = plan.sections.filter(looksLikeApiSection);
  const pathLines: string[] = [];

  apiSections.forEach((section) => {
    if (section.type === 'table') {
      section.rows.forEach((row) => {
        const pathCell = row.find((cell) => cell.trim().startsWith('/'));
        const methodCell = row.find((cell) =>
          /^(get|post|put|patch|delete)$/i.test(cell.trim()),
        );
        if (!pathCell || !methodCell) {
          return;
        }
        const pathValue = pathCell.trim();
        const method = methodCell.trim().toLowerCase();
        pathLines.push(
          `  ${pathValue}:`,
          `    ${method}:`,
          `      summary: ${section.title}`,
          `      responses:`,
          `        '200':`,
          `          description: OK`,
        );
      });
      return;
    }

    section.items.forEach((item) => {
      const pathValue = `/${toIdentifier(item.title)}`;
      pathLines.push(
        `  ${pathValue}:`,
        `    get:`,
        `      summary: ${item.title.replace(/"/g, "'")}`,
        `      responses:`,
        `        '200':`,
        `          description: OK`,
      );
    });
  });

  const lines: string[] = [
    'openapi: 3.0.3',
    'info:',
    '  title: Generated API',
    '  version: 1.0.0',
    '  description: Generated by AI Project Architect',
    'paths:',
  ];

  if (pathLines.length === 0) {
    lines.push('  {}');
  } else {
    lines.push(...pathLines);
  }

  return lines.join('\n') + '\n';
}

// Renders the plan as a Mermaid "graph TD" diagram. The root node links
// to every stack area; each area links to its options. Sections are
// linked from a shared "Sections" node.
export function planToMermaid(plan: ProjectPlan): string {
  const lines: string[] = [
    'graph TD',
    '  root["Project Architecture"]',
  ];

  plan.stack.forEach((area, areaIndex) => {
    const areaId = `area${areaIndex}`;
    lines.push(`  root --> ${areaId}["${escapeMermaidLabel(area.area)}"]`);
    area.options.forEach((option, optionIndex) => {
      const optionId = `area${areaIndex}opt${optionIndex}`;
      lines.push(
        `  ${areaId} --> ${optionId}["${escapeMermaidLabel(option.name)}"]`,
      );
    });
  });

  if (plan.sections.length > 0) {
    lines.push('  root --> sections["Sections"]');
    plan.sections.forEach((section, sectionIndex) => {
      const sectionId = `section${sectionIndex}`;
      lines.push(
        `  sections --> ${sectionId}["${escapeMermaidLabel(section.title)}"]`,
      );
    });
  }

  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------------------
// Session-level exports
// ---------------------------------------------------------------------------

// Renders a single assistant message to Markdown. Plans are converted to
// a structured document; answers are rendered as their parsed text; any
// unparsed content is included verbatim.
function assistantMessageToMarkdown(content: string, level: number): string {
  const parsed = parseProjectResponse(content);
  if (parsed?.kind === 'plan') {
    return planToMarkdown(parsed, level);
  }
  if (parsed?.kind === 'answer') {
    return parsed.text;
  }
  return content;
}

// Renders the entire chat history as a single Markdown document. Metrics
// and feedback (Stage 9) are appended as compact italic lines under the
// corresponding assistant response when present.
export function sessionToMarkdown(messages: UIMessage[]): string {
  const lines: string[] = [
    '# AI Project Architect - Session Export',
    '',
    `_Exported: ${new Date().toISOString()}_`,
    '',
  ];

  for (const message of messages) {
    lines.push('---', '');

    if (message.role === 'user') {
      lines.push('## User', '', message.content, '');
      continue;
    }

    lines.push('## Assistant', '');
    lines.push(assistantMessageToMarkdown(message.content, 3), '');

    if (message.metrics) {
      const m = message.metrics;
      lines.push(
        `_Latency: ${m.latencyMs} ms | Tokens: ${m.totalTokens} (prompt ${m.promptTokens}, completion ${m.completionTokens})_`,
        '',
      );
    }

    if (message.feedback) {
      lines.push(`_Feedback: ${message.feedback}_`, '');
    }
  }

  return lines.join('\n').trimEnd() + '\n';
}

// Serializes the full chat history to a JSON document. The output is a
// pretty-printed array of UIMessage objects; it round-trips through the
// same type-guard used by sessionStorage.
export function sessionToJson(messages: UIMessage[]): string {
  return `${JSON.stringify(messages, null, 2)}\n`;
}

// Finds the most recent assistant message that parsed as a plan.
// Returns null when no plan has been produced in the session yet.
export function findLastPlan(messages: UIMessage[]): ProjectPlan | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role !== 'assistant' || message.isStreaming) {
      continue;
    }
    const parsed = parseProjectResponse(message.content);
    if (parsed?.kind === 'plan') {
      return parsed;
    }
  }
  return null;
}