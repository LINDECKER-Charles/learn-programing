import { describe, expect, it } from 'vitest';
import { CHAPTERS } from './curriculum';

describe('parcours Rust', () => {
  it('fournit des identifiants uniques et des étapes et quiz utilisables', () => {
    expect(new Set(CHAPTERS.map((chapter) => chapter.id)).size).toBe(CHAPTERS.length);
    const lessons = CHAPTERS.flatMap((chapter) => chapter.lessons);
    expect(new Set(lessons.map((lesson) => lesson.id)).size).toBe(lessons.length);
    expect(lessons).toHaveLength(18);

    for (const lesson of lessons) {
      expect(lesson.id).toMatch(/^[a-z0-9-]{1,64}$/);
      expect(lesson.steps.length).toBeGreaterThan(1);
      expect(lesson.questions).toHaveLength(3);

      for (const step of lesson.steps) {
        expect(step.lanes.length).toBeGreaterThan(0);
        expect(step.activeLine).toBeGreaterThanOrEqual(1);
        expect(step.activeLine).toBeLessThanOrEqual(step.code.split('\n').length);
      }

      for (const question of lesson.questions) {
        expect(question.options.length).toBeGreaterThan(1);
        expect(question.options[question.answer]).toBeTruthy();
        expect(question.explanation).toBeTruthy();
      }
    }
  });
});
