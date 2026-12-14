// v0.18.23: connect semantic diagram nodes directly to the project root.
// Pure formatting helpers for exporting chat sessions and parsed plans
// to working artifacts (Markdown, JSON, README, Mermaid diagram).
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
//   - Mermaid graph : built from the stack areas and the section titles.
//
// AI-generated plan title (post-Stage 15): "plan.title" is now used as
// the top-level heading of every plan export. In planToMarkdown it
// becomes the H<level> heading, and every section (Summary, Tech Stack,
// dynamic sections, Risks) is shifted one level down (H<level+1>) so
// the document hierarchy stays correct. planToReadme reuses level 1 so
// the title is a proper H1 without an additional hard-coded "# Project
// Plan" header. planToMermaid uses the title as the root node label.
//
// The schema.sql and openapi.yaml exporters were removed: the heuristic
// mapping from generic "sections[]" to SQL tables / OpenAPI paths
// produced artifacts of insufficient quality to be useful, so those
// entries were dropped from the export menu.

import type { ProjectPlan, UIMessage } from '../types/chat';
import { parseProjectResponse } from './parseProjectPlan';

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
// the README export uses level 1 (the plan title becomes H1).
//
// Structure (with level=1):
//   # <plan.title>
//   ## Summary
//   ## Tech Stack
//   ### <area>
//   ## <section.title>
//   ## Risks
export function planToMarkdown(plan: ProjectPlan, level: number = 2): string {
  const h = '#'.repeat(Math.max(1, Math.min(6, level)));
  const sub = '#'.repeat(Math.max(1, Math.min(6, level + 1)));
  const subsub = '#'.repeat(Math.max(1, Math.min(6, level + 2)));
  const lines: string[] = [];

  // AI-generated plan title as the top-level heading of the exported
  // document. The parser guarantees a non-empty value, so no fallback
  // is needed here.
  lines.push(`${h} ${plan.title}`, '');

  if (plan.summary.length > 0) {
    lines.push(`${sub} Summary`, '');
    plan.summary.forEach((bullet) => lines.push(`- ${bullet}`));
    lines.push('');
  }

  if (plan.stack.length > 0) {
    lines.push(`${sub} Tech Stack`, '');
    plan.stack.forEach((area) => {
      lines.push(`${subsub} ${area.area}`, '');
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
    lines.push(`${sub} ${section.title}`, '');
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
    lines.push(`${sub} Risks`, '');
    plan.risks.forEach((risk) => {
      const severity = risk.severity ? ` [${risk.severity}]` : '';
      const description = risk.description ? ` - ${risk.description}` : '';
      lines.push(`- **${risk.title}**${severity}${description}`);
    });
    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
}

// Renders the plan as a README.md-style document. The AI-generated
// plan.title becomes the H1 heading; there is no additional hard-coded
// "# Project Plan" wrapper, so the file reads as a self-contained
// document named after the project.
export function planToReadme(plan: ProjectPlan): string {
  return planToMarkdown(plan, 1);
}

// Renders the plan as a top-to-bottom Mermaid architecture graph.
// Every real stack area and plan section connects directly to the project
// root. Stack options remain connected to their owning area, so the diagram
// has fewer artificial levels and keeps its semantic relationships clear.
export function planToMermaid(plan: ProjectPlan): string {
  const lines: string[] = [
    '---',
    'config:',
    '  layout: elk',
    '---',
    'flowchart TB',
    `  root["${escapeMermaidLabel(plan.title)}"]`,
  ];

  // Connect each semantic stack area directly to the project root.
  // Its options remain one level below the area, preserving the original
  // parent-child relationships without introducing artificial group nodes.
  plan.stack.forEach((area, areaIndex) => {
    const areaId = `area${areaIndex}`;
    lines.push(
      `  root --> ${areaId}["${escapeMermaidLabel(area.area)}"]`,
    );

    area.options.forEach((option, optionIndex) => {
      const optionId = `area${areaIndex}opt${optionIndex}`;
      lines.push(
        `  ${areaId} --> ${optionId}["${escapeMermaidLabel(option.name)}"]`,
      );
    });
  });

  // Sections are also connected directly to the root because they are
  // independent plan deliverables rather than children of a synthetic node.
  plan.sections.forEach((section, sectionIndex) => {
    const sectionId = `section${sectionIndex}`;
    lines.push(
      `  root --> ${sectionId}["${escapeMermaidLabel(section.title)}"]`,
    );
  });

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
