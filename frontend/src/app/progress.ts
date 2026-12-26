import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';

export interface Result {
  score: number;
  total: number;
}

export type Completed = Record<string, Result>;

const STORAGE_KEY = 'syntaxe-progress-v1';

function isBetter(candidate: Result, current: Result | undefined): boolean {
  if (!current) return true;
  const difference = candidate.score * current.total - current.score * candidate.total;
  return difference > 0 || (difference === 0 && candidate.total > current.total);
}

export function mergeResults(current: Completed, incoming: Completed): Completed {
  const merged = { ...current };
  for (const [lesson, result] of Object.entries(incoming)) {
    if (isBetter(result, merged[lesson])) merged[lesson] = result;
  }
  return merged;
}

interface StoredProgress {
  profile: string;
  completed: Completed;
}

function readProgress(): StoredProgress | null {
  try {
    const saved: StoredProgress | null = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved?.profile && saved.completed) return saved;
  } catch {
    // Saving is optional when storage is disabled.
  }
  return null;
}

function createProgress(): StoredProgress {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const profile = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return { profile, completed: {} };
}

@Injectable({ providedIn: 'root' })
export class ProgressService {
  private readonly http = inject(HttpClient);
  private readonly stored = readProgress() ?? createProgress();
  private readonly auth = { headers: { Authorization: `Bearer ${this.stored.profile}` } };
  private readonly results = signal(this.stored.completed);
  readonly completed = this.results.asReadonly();

  constructor() {
    this.persist();
    this.synchronize();
    const onOnline = () => this.synchronize();
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) this.readOtherTab();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('storage', onStorage);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('storage', onStorage);
    });
  }

  record(lesson: string, result: Result): void {
    if (!isBetter(result, this.results()[lesson])) return;
    this.merge({ [lesson]: result });
    this.send(lesson, result);
  }

  private synchronize(): void {
    this.http.get<{ completed: Completed }>('/api/progress', this.auth).subscribe({
      next: ({ completed }) => {
        this.merge(completed);
        for (const [lesson, result] of Object.entries(this.results())) {
          if (isBetter(result, completed[lesson])) this.send(lesson, result);
        }
      },
      error: () => { /* Keep the browser copy until the next sync. */ },
    });
  }

  private send(lesson: string, result: Result): void {
    this.http.put<{ completed: Completed }>(`/api/progress/${lesson}`, result, this.auth).subscribe({
      next: ({ completed }) => this.merge(completed),
      error: () => { /* Keep the browser copy until the next sync. */ },
    });
  }

  private merge(completed: Completed): void {
    this.results.update((current) => mergeResults(current, completed));
    this.persist();
  }

  private persist(): void {
    try {
      this.readOtherTab();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        profile: this.stored.profile,
        completed: this.results(),
      }));
    } catch {
      // Progress remains available for the current page.
    }
  }

  private readOtherTab(): void {
    const saved = readProgress();
    if (saved?.profile === this.stored.profile) {
      this.results.update((current) => mergeResults(current, saved.completed));
    }
  }
}
