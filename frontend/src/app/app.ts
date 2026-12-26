import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { IonApp } from '@ionic/angular/ion-app';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { addIcons } from 'ionicons';
import {
  arrowBack, arrowDown, arrowForward, barChartOutline, checkmark, chevronBack, chevronForward,
  close, codeSlash, cubeOutline, flashOutline, gitBranchOutline, gridOutline, hardwareChipOutline,
  layersOutline, play, reload, settingsOutline, timeOutline,
} from 'ionicons/icons';
import { CHAPTERS, Chapter, Lesson } from './curriculum';
import { ProgressService } from './progress';

const LANGUAGES = [
  { id: 'rust', name: 'Rust', mark: '', description: 'Possession, mémoire et concurrence.' },
  { id: 'csharp', name: 'C#', mark: 'C#', description: 'CLR, types valeur, ramasse-miettes et tâches asynchrones.' },
  { id: 'c', name: 'C', mark: 'C', description: 'Pointeurs, organisation de la mémoire, compilation et édition de liens.' },
  { id: 'java', name: 'Java', mark: 'J', description: 'Bytecode, JVM, compilation à la volée et ramasse-miettes.' },
] as const;

const CHAPTER_ICONS: Record<string, string> = {
  cpu: 'hardware-chip-outline',
  layers: 'layers-outline',
  'git-branch': 'git-branch-outline',
  clock: 'time-outline',
  box: 'cube-outline',
  workflow: 'flash-outline',
};

const EXPERIMENT = [
  {
    action: 'Créer', code: 'let a = String::from("Rust");', owner: 'a', detail: 'a possède la chaîne.',
  },
  {
    action: 'Déplacer', code: 'let b = a;', owner: 'b', detail: 'b devient propriétaire. a est inutilisable.',
  },
  {
    action: 'Emprunter', code: 'let c = &b;', owner: 'b', detail: 'c emprunte b en lecture.',
  },
];

type Screen = 'catalogue' | 'chapitre' | 'progression';
type Phase = 'demo' | 'quiz' | 'result';

@Component({
  selector: 'app-root',
  imports: [IonApp, IonIcon, IonModal],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly progress = inject(ProgressService);
  private readonly modal = viewChild.required(IonModal);
  private returnFocus: HTMLElement | null = null;
  readonly languages = LANGUAGES;
  readonly chapters = CHAPTERS;
  readonly icons = CHAPTER_ICONS;
  readonly lessons = CHAPTERS.flatMap((chapter) => chapter.lessons);
  readonly totalQuestions = this.lessons.reduce((sum, lesson) => sum + lesson.questions.length, 0);
  readonly completed = this.progress.completed;
  readonly done = computed(() => this.lessons.filter((lesson) => this.completed()[lesson.id]).length);
  readonly percent = computed(() => Math.round(this.done() * 100 / this.lessons.length));
  readonly nextLesson = computed(() => this.lessons.find((lesson) => !this.completed()[lesson.id]));
  readonly screen = signal<Screen>('catalogue');
  readonly language = signal<(typeof LANGUAGES)[number]>(LANGUAGES[0]);
  readonly chapter = signal<Chapter>(CHAPTERS[0]);
  readonly experiments = EXPERIMENT;
  readonly experimentIndex = signal(0);
  readonly experiment = computed(() => EXPERIMENT[this.experimentIndex()]);

  readonly lesson = signal<Lesson | null>(null);
  readonly phase = signal<Phase>('demo');
  readonly stepIndex = signal(0);
  readonly questionIndex = signal(0);
  readonly choice = signal<number | null>(null);
  readonly checked = signal(false);
  readonly score = signal(0);
  readonly step = computed(() => this.lesson()?.steps[this.stepIndex()]);
  readonly question = computed(() => this.lesson()?.questions[this.questionIndex()]);
  readonly followingLesson = computed(() => {
    const index = this.lessons.findIndex((lesson) => lesson.id === this.lesson()?.id);
    return index < 0 ? undefined : this.lessons[index + 1];
  });

  constructor() {
    addIcons({
      arrowBack, arrowDown, arrowForward, barChartOutline, checkmark, chevronBack, chevronForward,
      close, codeSlash, cubeOutline, flashOutline, gitBranchOutline, gridOutline, hardwareChipOutline,
      layersOutline, play, reload, settingsOutline, timeOutline,
    });
  }

  selectLanguage(language: (typeof LANGUAGES)[number]): void {
    this.language.set(language);
    this.show('catalogue');
  }

  home(): void {
    this.selectLanguage(LANGUAGES[0]);
  }

  openChapter(chapter: Chapter): void {
    this.chapter.set(chapter);
    this.show('chapitre');
  }

  show(screen: Screen): void {
    this.screen.set(screen);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => document.getElementById('page-title')?.focus({ preventScroll: true }));
  }

  showModules(): void {
    document.getElementById('modules-title')?.focus({ preventScroll: true });
    document.getElementById('modules-title')?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  chapterDone(chapter: Chapter): number {
    return chapter.lessons.filter((lesson) => this.completed()[lesson.id]).length;
  }

  openLesson(lesson: Lesson, opener: HTMLElement): void {
    this.returnFocus = opener;
    this.resetLesson(lesson);
  }

  resetLesson(lesson: Lesson): void {
    this.stepIndex.set(0);
    this.resetQuiz();
    this.phase.set('demo');
    this.lesson.set(lesson);
    this.focusActivity();
  }

  showStep(index: number): void {
    if (index >= 0 && index < (this.lesson()?.steps.length ?? 0)) this.stepIndex.set(index);
  }

  startQuiz(): void {
    this.resetQuiz();
    this.phase.set('quiz');
    this.focusActivity();
  }

  verifyAnswer(): void {
    const choice = this.choice();
    if (choice === null || this.checked()) return;
    if (choice === this.question()?.answer) this.score.update((score) => score + 1);
    this.checked.set(true);
    requestAnimationFrame(() => document.getElementById('quiz-feedback')?.focus({ preventScroll: true }));
  }

  nextQuestion(): void {
    const lesson = this.lesson();
    if (!lesson || !this.checked()) return;

    if (this.questionIndex() + 1 === lesson.questions.length) {
      this.progress.record(lesson.id, { score: this.score(), total: lesson.questions.length });
      this.phase.set('result');
    } else {
      this.questionIndex.update((index) => index + 1);
      this.choice.set(null);
      this.checked.set(false);
    }
    this.focusActivity();
  }

  closeLesson(): void {
    void this.modal().dismiss();
  }

  onLessonClosed(): void {
    this.lesson.set(null);
    const opener = this.returnFocus;
    this.returnFocus = null;
    requestAnimationFrame(() => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      else document.getElementById('page-title')?.focus({ preventScroll: true });
    });
  }

  focusActivity(): void {
    requestAnimationFrame(() => {
      document.getElementById('activity-scroll')?.scrollTo(0, 0);
      document.getElementById('activity-title')?.focus({ preventScroll: true });
    });
  }

  private resetQuiz(): void {
    this.questionIndex.set(0);
    this.choice.set(null);
    this.checked.set(false);
    this.score.set(0);
  }
}
