// frontend/src/utils/diffHighlights.ts
//
// Pure helpers for the per-pair diff mode. Computes, for one side of a
// compare pair, a highlighting map that marks each item (summary
// bullet, stack area, stack option, section, table cell, list item,
// risk) with one of three statuses:
//
//   - "shared"    : the exact same item exists on the other side
//   - "different" : an item with the same key (title / name) exists on
//                   the other side, but its content differs
//   - "unique"    : no item with the same key exists on the other side
//
// The module is non-React, deterministic and side-effect free (the same
// design principle as utils/compareResponses.ts). It is consumed by
// DiffPlanCard (inline highlighting) and PairDiffPanel (per-side
// statistics table).
//
// No backend or persisted-state changes are involved: highlighting is
// computed on the fly from the parsed plans that are already present in
// the client-side message list.

import type {
  ProjectListItem,
  ProjectPlan,
  ProjectPlanRisk,
  ProjectSection,
  ProjectStackArea,
  ProjectStackOption,
  ProjectTableSection,
  ProjectListSection,
  UIMessage,
} from '../types/chat';

export type DiffItemStatus = 'unique' | 'shared' | 'different';

export interface HighlightedText {
  text: string;
  status: DiffItemStatus;
}

export interface HighlightedStackOption {
  name: string;
  note: string;
  status: DiffItemStatus;
}

export interface HighlightedStackArea {
  area: string;
  status: DiffItemStatus;
  options: HighlightedStackOption[];
}

export interface HighlightedTableCell {
  text: string;
  status: DiffItemStatus;
}

export interface HighlightedTableSection {
  type: 'table';
  title: string;
  status: DiffItemStatus;
  columns: string[];
  rows: HighlightedTableCell[][];
}

export interface HighlightedListItem {
  title: string;
  description?: string;
  status: DiffItemStatus;
}

export interface HighlightedListSection {
  type: 'list';
  title: string;
  status: DiffItemStatus;
  items: HighlightedListItem[];
}

export type HighlightedSection =
  | HighlightedTableSection
  | HighlightedListSection;

export interface HighlightedRisk {
  title: string;
  description?: string;
  severity?: 'low' | 'medium' | 'high';
  status: DiffItemStatus;
}

export interface PlanHighlights {
  summary: HighlightedText[];
  stack: HighlightedStackArea[];
  sections: HighlightedSection[];
  risks: HighlightedRisk[];
}

// Per-side statistics used by PairDiffPanel. All fields except charCount
// are optional because metrics are only attached once a response has
// finished streaming.
export interface SideStats {
  charCount: number;
  outputTokens?: number;
  totalTokens?: number;
  latencyMs?: number;
  charsPerSecond?: number;
  tokensPerSecond?: number;
}

// --- internal helpers ------------------------------------------------------

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

// Bullets have no natural key, so they are matched by exact content. A
// normalized match ("Same text." vs "same text") is still reported as
// "different" so a pure casing / whitespace change is visible rather
// than silently treated as an exact duplicate.
function matchText(text: string, pool: string[]): DiffItemStatus {
  if (pool.some((candidate) => candidate === text)) {
    return 'shared';
  }
  if (pool.some((candidate) => normalize(candidate) === normalize(text))) {
    return 'different';
  }
  return 'unique';
}

function findStackArea(
  area: ProjectStackArea,
  pool: ProjectStackArea[],
): ProjectStackArea | undefined {
  return pool.find((candidate) => candidate.area === area.area);
}

function findStackOption(
  option: ProjectStackOption,
  pool: ProjectStackOption[],
): ProjectStackOption | undefined {
  return pool.find((candidate) => candidate.name === option.name);
}

function findSection(
  section: ProjectSection,
  pool: ProjectSection[],
): ProjectSection | undefined {
  return pool.find((candidate) => candidate.title === section.title);
}

function findRisk(
  risk: ProjectPlanRisk,
  pool: ProjectPlanRisk[],
): ProjectPlanRisk | undefined {
  return pool.find((candidate) => candidate.title === risk.title);
}

// --- summary ---------------------------------------------------------------

function computeSummaryHighlights(
  plan: ProjectPlan,
  other: ProjectPlan,
): HighlightedText[] {
  return plan.summary.map((bullet) => ({
    text: bullet,
    status: matchText(bullet, other.summary),
  }));
}

// --- stack -----------------------------------------------------------------

function computeStackHighlights(
  plan: ProjectPlan,
  other: ProjectPlan,
): HighlightedStackArea[] {
  return plan.stack.map((area) => {
    const otherArea = findStackArea(area, other.stack);

    const options: HighlightedStackOption[] = area.options.map((option) => {
      if (!otherArea) {
        return { name: option.name, note: option.note, status: 'unique' };
      }
      const otherOption = findStackOption(option, otherArea.options);
      if (!otherOption) {
        return { name: option.name, note: option.note, status: 'unique' };
      }
      return {
        name: option.name,
        note: option.note,
        status: otherOption.note === option.note ? 'shared' : 'different',
      };
    });

    let areaStatus: DiffItemStatus;
    if (!otherArea) {
      areaStatus = 'unique';
    } else if (options.every((option) => option.status === 'shared')) {
      areaStatus = 'shared';
    } else {
      areaStatus = 'different';
    }

    return { area: area.area, status: areaStatus, options };
  });
}

// --- sections --------------------------------------------------------------

function computeTableRowHighlights(
  row: string[],
  otherRows: string[][],
  rowIndex: number,
): HighlightedTableCell[] {
  const otherRow = otherRows[rowIndex];
  return row.map((cell, cellIndex) => {
    if (!otherRow) {
      return { text: cell, status: 'unique' };
    }
    const otherCell = otherRow[cellIndex];
    if (otherCell === undefined) {
      return { text: cell, status: 'unique' };
    }
    return {
      text: cell,
      status: otherCell === cell ? 'shared' : 'different',
    };
  });
}

function computeTableSectionHighlights(
  section: ProjectTableSection,
  other: ProjectTableSection,
): HighlightedTableSection {
  const columnsMatch =
    section.columns.length === other.columns.length &&
    section.columns.every((column, index) => column === other.columns[index]);

  const rows: HighlightedTableCell[][] = section.rows.map((row, rowIndex) =>
    computeTableRowHighlights(row, other.rows, rowIndex),
  );

  const rowsMatch =
    section.rows.length === other.rows.length &&
    rows.every((row) => row.every((cell) => cell.status === 'shared'));

  return {
    type: 'table',
    title: section.title,
    status: columnsMatch && rowsMatch ? 'shared' : 'different',
    columns: section.columns,
    rows,
  };
}

function matchListItem(
  item: ProjectListItem,
  pool: ProjectListItem[],
): DiffItemStatus {
  const exact = pool.find(
    (candidate) =>
      candidate.title === item.title &&
      (candidate.description ?? '') === (item.description ?? ''),
  );
  if (exact) {
    return 'shared';
  }
  const sameTitle = pool.find((candidate) => candidate.title === item.title);
  return sameTitle ? 'different' : 'unique';
}

function computeListSectionHighlights(
  section: ProjectListSection,
  other: ProjectListSection,
): HighlightedListSection {
  const items: HighlightedListItem[] = section.items.map((item) => ({
    title: item.title,
    description: item.description,
    status: matchListItem(item, other.items),
  }));

  const allShared = items.every((item) => item.status === 'shared');

  return {
    type: 'list',
    title: section.title,
    status: allShared ? 'shared' : 'different',
    items,
  };
}

function computeSectionHighlights(
  plan: ProjectPlan,
  other: ProjectPlan,
): HighlightedSection[] {
  return plan.sections.map((section) => {
    const otherSection = findSection(section, other.sections);

    if (!otherSection || otherSection.type !== section.type) {
      if (section.type === 'table') {
        return {
          type: 'table',
          title: section.title,
          status: 'unique',
          columns: section.columns,
          rows: section.rows.map((row) =>
            row.map((cell) => ({ text: cell, status: 'unique' as const })),
          ),
        };
      }
      return {
        type: 'list',
        title: section.title,
        status: 'unique',
        items: section.items.map((item) => ({
          title: item.title,
          description: item.description,
          status: 'unique' as const,
        })),
      };
    }

    if (section.type === 'table' && otherSection.type === 'table') {
      return computeTableSectionHighlights(section, otherSection);
    }
    if (section.type === 'list' && otherSection.type === 'list') {
      return computeListSectionHighlights(section, otherSection);
    }

    // Unreachable: the type guard above guarantees matching variants.
    return {
      type: 'list',
      title: section.title,
      status: 'unique',
      items: [],
    };
  });
}

// --- risks -----------------------------------------------------------------

function computeRiskHighlights(
  plan: ProjectPlan,
  other: ProjectPlan,
): HighlightedRisk[] {
  return plan.risks.map((risk) => {
    const otherRisk = findRisk(risk, other.risks);
    if (!otherRisk) {
      return {
        title: risk.title,
        description: risk.description,
        severity: risk.severity,
        status: 'unique',
      };
    }
    const sameContent =
      (otherRisk.description ?? '') === (risk.description ?? '') &&
      (otherRisk.severity ?? '') === (risk.severity ?? '');
    return {
      title: risk.title,
      description: risk.description,
      severity: risk.severity,
      status: sameContent ? 'shared' : 'different',
    };
  });
}

// --- public API ------------------------------------------------------------

// Computes the per-item highlighting map for `plan` relative to `other`.
// Every item in `plan` receives a status that describes how it relates
// to the closest item on the other side.
export function computePlanHighlights(
  plan: ProjectPlan,
  other: ProjectPlan,
): PlanHighlights {
  return {
    summary: computeSummaryHighlights(plan, other),
    stack: computeStackHighlights(plan, other),
    sections: computeSectionHighlights(plan, other),
    risks: computeRiskHighlights(plan, other),
  };
}

// Derives the per-side statistics shown in PairDiffPanel. Char count is
// the length of the raw streamed content (which is exactly what the
// model produced). Throughput is derived from the completion tokens and
// the client-measured latency. All metric-dependent fields are undefined
// when the response has no attached metrics yet.
export function computeSideStats(message: UIMessage): SideStats {
  const charCount = message.content.length;
  const outputTokens = message.metrics?.completionTokens;
  const totalTokens = message.metrics?.totalTokens;
  const latencyMs = message.metrics?.latencyMs;

  let charsPerSecond: number | undefined;
  let tokensPerSecond: number | undefined;
  if (latencyMs !== undefined && latencyMs > 0) {
    charsPerSecond = Math.round((charCount / latencyMs) * 1000);
    if (outputTokens !== undefined) {
      tokensPerSecond = Math.round((outputTokens / latencyMs) * 1000);
    }
  }

  return {
    charCount,
    outputTokens,
    totalTokens,
    latencyMs,
    charsPerSecond,
    tokensPerSecond,
  };
}