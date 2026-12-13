// frontend/src/utils/modelRegistry.ts
//
// v0.15.1: runtime registry for model labels.
//
// AVAILABLE_MODELS is static (Groq + Google, known at build time).
// OpenRouter models are fetched dynamically at runtime. Because
// getModelLabel() is called from MessageRows (a React.memo component),
// it cannot rely on React state - it must be a pure synchronous
// function that reads from a module-level registry.
//
// This module owns that registry. useOpenRouterModels calls
// registerDynamicModels() when the fetch succeeds, and getModelLabel()
// reads from the merged map. The static entries are registered at
// module load, so labels are always available for the Groq and Google
// models even before any network request.

import {
  AVAILABLE_MODELS,
  type AvailableModel,
  type ModelProvider,
} from '../types/chat';

// value -> label. Populated at module load with the static models.
const labels = new Map<string, string>();
const modelProviders = new Map<string, ModelProvider>();
for (const model of AVAILABLE_MODELS) {
  labels.set(model.value, model.label);
  if (model.provider) {
    modelProviders.set(model.value, model.provider);
  }
}

// Dynamic models (currently only OpenRouter), in the order provided by
// the latest successful fetch. Kept separate from `labels` so that
// getAllModels() can preserve the static-first ordering while
// getModelLabel() sees a single unified map.
let dynamicModels: AvailableModel[] = [];

// Cached snapshot returned by getAllModels(). Rebuilt lazily when the
// registry changes. useSyncExternalStore and similar consumers require
// a stable reference between renders when nothing has changed.
let snapshot: AvailableModel[] = [...AVAILABLE_MODELS];
let dirty = false;

const subscribers = new Set<() => void>();

function rebuildSnapshot(): void {
  if (!dirty) {
    return;
  }
  const staticValues = new Set(AVAILABLE_MODELS.map((m) => m.value));
  snapshot = [
    ...AVAILABLE_MODELS,
    ...dynamicModels.filter((m) => !staticValues.has(m.value)),
  ];
  dirty = false;
}

// Registers a new batch of dynamic models. Called by
// useOpenRouterModels on every successful fetch. Idempotent: calling it
// with the same models twice does not notify subscribers again.
export function registerDynamicModels(models: AvailableModel[]): void {
  let changed = false;

  for (const model of models) {
    if (labels.get(model.value) !== model.label) {
      labels.set(model.value, model.label);
      changed = true;
    }
    const provider = model.provider ?? 'openrouter';
    if (modelProviders.get(model.value) !== provider) {
      modelProviders.set(model.value, provider);
      changed = true;
    }
  }

  const newValues = new Set(models.map((m) => m.value));
  const currentValues = new Set(dynamicModels.map((m) => m.value));
  let listChanged = newValues.size !== currentValues.size;
  if (!listChanged) {
    for (const v of newValues) {
      if (!currentValues.has(v)) {
        listChanged = true;
        break;
      }
    }
  }

  if (changed || listChanged) {
    dynamicModels = models;
    dirty = true;
    for (const fn of subscribers) {
      fn();
    }
  }
}

// Returns the display label for a model id. Falls back to the raw id
// when the model is unknown (e.g. a legacy session referencing a model
// that has since been removed), so the UI never renders an empty string
// for a valid message.
export function getModelLabel(modelId: string | undefined): string {
  if (!modelId) {
    return '';
  }
  return labels.get(modelId) ?? modelId;
}

// Returns the provider used to render a compact brand mark beside a model.
// Unknown legacy ids fall back to their most likely provider without
// affecting the model id sent to the backend.
export function getModelProvider(modelId: string): ModelProvider {
  const registeredProvider = modelProviders.get(modelId);
  if (registeredProvider) {
    return registeredProvider;
  }
  if (modelId.startsWith('gemini-')) {
    return 'google';
  }
  if (modelId.endsWith(':free')) {
    return 'openrouter';
  }
  return 'groq';
}

// Returns the merged list of static + dynamic models, in the order they
// should appear in the selector (static first, then dynamic). Stable
// reference between calls while the registry is unchanged, so it can be
// used with useSyncExternalStore.
export function getAllModels(): AvailableModel[] {
  rebuildSnapshot();
  return snapshot;
}

// Subscription API for useSyncExternalStore. Notifies subscribers when
// dynamicModels changes. Static models never change, so they do not
// trigger notifications.
export function subscribe(fn: () => void): () => void {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}