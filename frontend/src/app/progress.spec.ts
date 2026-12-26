import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mergeResults, ProgressService } from './progress';

describe('progression Rust', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('conserve le meilleur pourcentage de chaque leçon lors d’une fusion', () => {
    expect(mergeResults(
      { move: { score: 2, total: 3 }, stack: { score: 3, total: 3 } },
      { move: { score: 3, total: 6 }, stack: { score: 6, total: 6 }, traits: { score: 1, total: 3 } },
    )).toEqual({ move: { score: 2, total: 3 }, stack: { score: 6, total: 6 }, traits: { score: 1, total: 3 } });
  });

  it('restaure la progression locale et renvoie le résultat après une indisponibilité', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    window.localStorage.setItem('syntaxe-progress-v1', JSON.stringify({
      profile: 'demo-profile',
      completed: { move: { score: 2, total: 3 } },
    }));
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ProgressService);
    const http = TestBed.inject(HttpTestingController);

    expect(service.completed().move).toEqual({ score: 2, total: 3 });
    const initialRequest = http.expectOne({ method: 'GET', url: '/api/progress' });
    expect(initialRequest.request.headers.get('Authorization')).toBe('Bearer demo-profile');
    initialRequest.flush(null, { status: 503, statusText: 'Unavailable' });

    service.record('traits', { score: 1, total: 3 });
    http.expectOne({ method: 'PUT', url: '/api/progress/traits' }).flush(
      null, { status: 503, statusText: 'Unavailable' },
    );
    expect(service.completed().traits).toEqual({ score: 1, total: 3 });

    window.dispatchEvent(new Event('online'));
    http.expectOne({ method: 'GET', url: '/api/progress' }).flush({ completed: { move: { score: 3, total: 3 } } });
    const push = http.expectOne({ method: 'PUT', url: '/api/progress/traits' });
    expect(push.request.body).toEqual({ score: 1, total: 3 });
    push.flush({ completed: { move: { score: 3, total: 3 }, traits: { score: 1, total: 3 } } });
    expect(service.completed()).toEqual({ move: { score: 3, total: 3 }, traits: { score: 1, total: 3 } });
    http.verify();
  });
});
