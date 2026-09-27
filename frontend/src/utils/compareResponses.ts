// Block-level diff between two structured plan responses.
//
// The comparison is deliberately coarse (block-level, not element-level)
// because the goal of the compare mode is to point the user at *which
// top-level section* of the plan diverges between two models, not to
// produce a line-by-line diff. Every comparison is exact-match: two
// blocks are considered equal when they contain the same values in the
// same order. Order changes are therefore reported as differences,
// which is the desired behavior - order is meaningful in a structured
// plan (primary recommendation first).

import type {
  ProjectPlan,
  ProjectPlanRisk,
  ProjectSection,
  ProjectStackArea,
} from '../types/chat';

export interface PlanDiff {
  summary: boolean;
  stack: boolean;
  sections: boolean;
  risks: boolean;
}

function areStringArraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((value, index) => value === b[index]);
}

function areStackAreasEqual(
  a: ProjectStackArea[],
  b: ProjectStackArea[],
): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((areaA, index) => {
    const areaB = b[index];
    if (!areaB || areaA.area !== areaB.area) {
      return false;
    }
    if (areaA.options.length !== areaB.options.length) {
      return false;
    }
    return areaA.options.every((optionA, optionIndex) => {
      const optionB = areaB.options[optionIndex];
      return (
        !!optionB &&
        optionA.name === optionB.name &&
        optionA.note === optionB.note
      );
    });
  });
}

function areSectionsEqual(
  a: ProjectSection[],
  b: ProjectSection[],
): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((sectionA, index) => {
    const sectionB = b[index];
    if (
      !sectionB ||
      sectionA.title !== sectionB.title ||
      sectionA.type !== sectionB.type
    ) {
      return false;
    }
    if (sectionA.type === 'table' && sectionB.type === 'table') {
      if (!areStringArraysEqual(sectionA.columns, sectionB.columns)) {
        return false;
      }
      if (sectionA.rows.length !== sectionB.rows.length) {
        return false;
      }
      return sectionA.rows.every((rowA, rowIndex) =>
        areStringArraysEqual(rowA, sectionB.rows[rowIndex] ?? []),
      );
    }
    if (sectionA.type === 'list' && sectionB.type === 'list') {
      if (sectionA.items.length !== sectionB.items.length) {
        return false;
      }
      return sectionA.items.every((itemA, itemIndex) => {
        const itemB = sectionB.items[itemIndex];
        return (
          !!itemB &&
          itemA.title === itemB.title &&
          (itemA.description ?? '') === (itemB.description ?? '')
        );
      });
    }
    return false;
  });
}

function areRisksEqual(
  a: ProjectPlanRisk[],
  b: ProjectPlanRisk[],
): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((riskA, index) => {
    const riskB = b[index];
    return (
      !!riskB &&
      riskA.title === riskB.title &&
      (riskA.description ?? '') === (riskB.description ?? '') &&
      (riskA.severity ?? '') === (riskB.severity ?? '')
    );
  });
}

// Returns per-block flags indicating whether the two plans differ in
// that block. All comparisons are exact-match; any difference in length,
// content or order marks the block as "differs".
export function computePlanDiff(a: ProjectPlan, b: ProjectPlan): PlanDiff {
  return {
    summary: !areStringArraysEqual(a.summary, b.summary),
    stack: !areStackAreasEqual(a.stack, b.stack),
    sections: !areSectionsEqual(a.sections, b.sections),
    risks: !areRisksEqual(a.risks, b.risks),
  };
}