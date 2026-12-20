import { useSyncExternalStore } from 'react';

import { DEFAULT_ROLLOVER_HOUR } from '@/lib/dates';
import { DEFAULT_FILENAME_TEMPLATE, filenameTemplateError } from '@/lib/export/markdown';
import type { TimeFormat } from '@/lib/time';

/**
 * Device settings, in localStorage so capture can stamp a snippet's day without awaiting. Also
 * holds the composer's unsent text: phones close background apps without warning.
 */
export type Settings = {
  rolloverHour: number;
  timeFormat: TimeFormat;
  filenameTemplate: string;
  includeSnippets: boolean;
  composerDraft: string;
};

const KEY = 'journalai:settings';

const DEFAULTS: Settings = {
  rolloverHour: DEFAULT_ROLLOVER_HOUR,
  timeFormat: '12h',
  filenameTemplate: DEFAULT_FILENAME_TEMPLATE,
  includeSnippets: false,
  composerDraft: '',
};

function parse(json: string | null): Settings {
  let raw: Partial<Record<keyof Settings, unknown>> = {};
  try {
    raw = (JSON.parse(json ?? '{}') as typeof raw | null) ?? {};
  } catch {
    // Unreadable settings fall back to the defaults.
  }
  const { rolloverHour: hour, filenameTemplate: template } = raw;
  return {
    rolloverHour:
      typeof hour === 'number' && Number.isInteger(hour) && hour >= 0 && hour <= 23
        ? hour
        : DEFAULTS.rolloverHour,
    timeFormat: raw.timeFormat === '24h' ? '24h' : '12h',
    filenameTemplate:
      typeof template === 'string' && !filenameTemplateError(template)
        ? template
        : DEFAULTS.filenameTemplate,
    includeSnippets: raw.includeSnippets === true,
    composerDraft: typeof raw.composerDraft === 'string' ? raw.composerDraft : '',
  };
}

let current = parse(localStorage.getItem(KEY));
const listeners = new Set<() => void>();

function replace(next: Settings) {
  current = next;
  listeners.forEach((listener) => listener());
}

// Another tab changed a setting.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === KEY) replace(parse(event.newValue));
  });
}

export const getSettings = () => current;

export function updateSettings(patch: Partial<Settings>) {
  replace({ ...current, ...patch });
  localStorage.setItem(KEY, JSON.stringify(current));
}

export function clearSettings() {
  localStorage.removeItem(KEY);
  replace(DEFAULTS);
}

export function useSettings(): Settings {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, getSettings);
}
