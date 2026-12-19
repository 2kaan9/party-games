import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Flame,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Trophy,
} from 'lucide-react';

type SprintPhase = 'idle' | 'playing' | 'finished';

interface MathProblem {
  expression: string;
  answer: number;
  tier: number;
}

interface FeedbackMessage {
  kind: 'correct' | 'wrong' | 'skipped';
  text: string;
}

interface MathSprintProps {
  bestScore: number | null;
  onFinishScore: (score: number) => boolean;
}

const SPRINT_DURATION_SEC = 60;
const SPRINT_DURATION_MS = SPRINT_DURATION_SEC * 1000;
const SKIP_PENALTY_MS = 3000;

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function getTierMeta(score: number): { tier: number; label: string } {
  if (score < 6) return { tier: 1, label: 'Stufe 1: Aufw\u00e4rmen' };
  if (score < 14) return { tier: 2, label: 'Stufe 2: Flott' };
  if (score < 24) return { tier: 3, label: 'Stufe 3: Knackig' };
  return { tier: 4, label: 'Stufe 4: Profi' };
}

function createSingleProblem(score: number): MathProblem {
  const { tier } = getTierMeta(score);

  if (tier === 1) {
    const roll = Math.random();
    if (roll < 0.4) {
      const a = randInt(3, 25);
      const b = randInt(2, 20);
      return { expression: `${a} + ${b}`, answer: a + b, tier };
    }
    if (roll < 0.75) {
      const b = randInt(2, 18);
      const answer = randInt(2, 22);
      const a = answer + b;
      return { expression: `${a} \u2212 ${b}`, answer, tier };
    }
    const a = randInt(2, 9);
    const b = randInt(2, 9);
    return { expression: `${a} \u00d7 ${b}`, answer: a * b, tier };
  }

  if (tier === 2) {
    const roll = Math.random();
    if (roll < 0.28) {
      const a = randInt(14, 65);
      const b = randInt(9, 48);
      return { expression: `${a} + ${b}`, answer: a + b, tier };
    }
    if (roll < 0.54) {
      const b = randInt(9, 45);
      const answer = randInt(8, 55);
      const a = answer + b;
      return { expression: `${a} \u2212 ${b}`, answer, tier };
    }
    if (roll < 0.78) {
      const a = randInt(3, 12);
      const b = randInt(3, 12);
      return { expression: `${a} \u00d7 ${b}`, answer: a * b, tier };
    }
    const divisor = randInt(2, 9);
    const quotient = randInt(3, 12);
    const dividend = divisor * quotient;
    return {
      expression: `${dividend} \u00f7 ${divisor}`,
      answer: quotient,
      tier,
    };
  }

  if (tier === 3) {
    const roll = Math.random();
    if (roll < 0.25) {
      const a = randInt(28, 135);
      const b = randInt(17, 89);
      return { expression: `${a} + ${b}`, answer: a + b, tier };
    }
    if (roll < 0.5) {
      const b = randInt(18, 79);
      const answer = randInt(15, 95);
      const a = answer + b;
      return { expression: `${a} \u2212 ${b}`, answer, tier };
    }
    if (roll < 0.75) {
      const a = randInt(11, 19);
      const b = randInt(3, 9);
      return { expression: `${a} \u00d7 ${b}`, answer: a * b, tier };
    }
    const divisor = randInt(3, 12);
    const quotient = randInt(5, 18);
    const dividend = divisor * quotient;
    return {
      expression: `${dividend} \u00f7 ${divisor}`,
      answer: quotient,
      tier,
    };
  }

  const roll = Math.random();
  if (roll < 0.24) {
    const a = randInt(65, 240);
    const b = randInt(35, 165);
    return { expression: `${a} + ${b}`, answer: a + b, tier };
  }
  if (roll < 0.48) {
    const b = randInt(35, 145);
    const answer = randInt(25, 160);
    const a = answer + b;
    return { expression: `${a} \u2212 ${b}`, answer, tier };
  }
  if (roll < 0.74) {
    const useTwoDigitPair = Math.random() < 0.45;
    const a = useTwoDigitPair ? randInt(11, 18) : randInt(12, 26);
    const b = useTwoDigitPair ? randInt(11, 15) : randInt(4, 12);
    return { expression: `${a} \u00d7 ${b}`, answer: a * b, tier };
  }
  const divisor = randInt(4, 15);
  const quotient = randInt(7, 24);
  const dividend = divisor * quotient;
  return {
    expression: `${dividend} \u00f7 ${divisor}`,
    answer: quotient,
    tier,
  };
}

function generateProblem(score: number, previousExpression?: string): MathProblem {
  let candidate = createSingleProblem(score);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (candidate.expression !== previousExpression) break;
    candidate = createSingleProblem(score);
  }
  return candidate;
}

export function MathSprint({ bestScore, onFinishScore }: MathSprintProps) {
  const [phase, setPhase] = useState<SprintPhase>('idle');
  const [remainingMs, setRemainingMs] = useState<number>(SPRINT_DURATION_MS);
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [skippedCount, setSkippedCount] = useState<number>(0);
  const [problem, setProblem] = useState<MathProblem>(() => generateProblem(0));
  const [inputValue, setInputValue] = useState<string>('');
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);

  const endsAtRef = useRef<number>(0);
  const scoreRef = useRef<number>(0);
  const finishedRef = useRef<boolean>(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const finishSprint = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setRemainingMs(0);
    setPhase('finished');
    const improved = onFinishScore(scoreRef.current);
    setIsNewBest(improved);
  }, [onFinishScore]);

  const startSprint = useCallback(() => {
    finishedRef.current = false;
    scoreRef.current = 0;
    endsAtRef.current = Date.now() + SPRINT_DURATION_MS;

    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setSkippedCount(0);
    setRemainingMs(SPRINT_DURATION_MS);
    setProblem(generateProblem(0));
    setInputValue('');
    setFeedback(null);
    setIsNewBest(false);
    setPhase('playing');
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    const intervalId = window.setInterval(() => {
      const left = endsAtRef.current - Date.now();
      if (left <= 0) {
        window.clearInterval(intervalId);
        finishSprint();
        return;
      }
      setRemainingMs(left);
    }, 100);

    return () => {
      window.clearTimeout(focusTimer);
      window.clearInterval(intervalId);
    };
  }, [phase, finishSprint]);

  const acceptCorrectAnswer = useCallback(
    (solvedProblem: MathProblem) => {
      const nextScore = scoreRef.current + 1;
      scoreRef.current = nextScore;

      setScore(nextScore);
      setStreak((prev) => {
        const nextStreak = prev + 1;
        setBestStreak((best) => Math.max(best, nextStreak));
        return nextStreak;
      });
      setInputValue('');
      setFeedback({
        kind: 'correct',
        text: `${solvedProblem.expression} = ${solvedProblem.answer}`,
      });
      setProblem(generateProblem(nextScore, solvedProblem.expression));
      inputRef.current?.focus();
    },
    []
  );

  const handleInputChange = (rawValue: string) => {
    if (phase !== 'playing') return;
    const digitsOnly = rawValue.replace(/\D/g, '').slice(0, 5);
    setInputValue(digitsOnly);

    if (digitsOnly.length > 0 && Number(digitsOnly) === problem.answer) {
      acceptCorrectAnswer(problem);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (phase !== 'playing') return;
    if (inputValue.length === 0) return;

    if (Number(inputValue) === problem.answer) {
      acceptCorrectAnswer(problem);
      return;
    }

    setStreak(0);
    setInputValue('');
    setFeedback({
      kind: 'wrong',
      text: 'Nicht ganz \u2013 versuch es nochmal (Streak zur\u00fcckgesetzt).',
    });
    inputRef.current?.focus();
  };

  const handleSkip = () => {
    if (phase !== 'playing') return;

    endsAtRef.current -= SKIP_PENALTY_MS;
    const left = endsAtRef.current - Date.now();
    setStreak(0);
    setSkippedCount((prev) => prev + 1);
    setInputValue('');

    if (left <= 0) {
      finishSprint();
      return;
    }

    setRemainingMs(left);
    setFeedback({
      kind: 'skipped',
      text: `\u00dcbersprungen (${problem.expression} = ${problem.answer}) \u2013 \u22123s & Streak 0`,
    });
    setProblem(generateProblem(scoreRef.current, problem.expression));
    inputRef.current?.focus();
  };

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progressPercent = Math.max(
    0,
    Math.min(100, (remainingMs / SPRINT_DURATION_MS) * 100)
  );
  const tierMeta = getTierMeta(score);

  let timerTextClass = 'text-white';
  let progressBarClass = 'bg-amber-400';
  if (phase === 'playing' && secondsLeft <= 5) {
    timerTextClass = 'text-rose-300';
    progressBarClass = 'bg-rose-500';
  } else if (phase === 'playing' && secondsLeft <= 15) {
    timerTextClass = 'text-amber-300';
    progressBarClass = 'bg-amber-500';
  }

  return (
    <div className="space-y-4">
      {/* Statusleiste */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Timer className="h-3.5 w-3.5 text-amber-400" />
            <span>Zeit</span>
          </div>
          <p className={`mt-1 font-mono text-lg font-black sm:text-xl ${timerTextClass}`}>
            {phase === 'idle' ? `${SPRINT_DURATION_SEC}s` : `${secondsLeft}s`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Calculator className="h-3.5 w-3.5 text-emerald-400" />
            <span>Punkte</span>
          </div>
          <p className="mt-1 font-mono text-lg font-black text-white sm:text-xl">
            {score}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            <span>Streak</span>
          </div>
          <p className="mt-1 font-mono text-lg font-black text-orange-200 sm:text-xl">
            {streak}
          </p>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>Bestwert</span>
          </div>
          <p className="mt-1 font-mono text-lg font-black text-amber-200 sm:text-xl">
            {bestScore !== null ? `${bestScore}` : '--'}
          </p>
        </div>
      </div>

      {/* Startansicht */}
      {phase === 'idle' && (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-950/15 px-6 py-8 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
            <Calculator className="h-7 w-7" />
          </div>
          <h3 className="text-xl font-extrabold text-white">
            Kopfrechnen-Sprint ({SPRINT_DURATION_SEC}s)
          </h3>
          <p className="mt-2 max-w-md text-sm text-slate-300">
            L&ouml;se so viele Aufgaben (+, &minus;, &times;, ganzzahlige
            &divide;) wie m&ouml;glich. Die Schwierigkeit steigt leicht mit
            deiner Punktzahl. Richtige Antworten werden sofort automatisch
            gewertet.
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            &Uuml;berspringen ist jederzeit m&ouml;glich (kostet 3 Sekunden und
            setzt die Streak zur&uuml;ck).
          </p>

          <button
            type="button"
            onClick={startSprint}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>60-Sekunden-Sprint starten</span>
          </button>
        </div>
      )}

      {/* Aktive Spielansicht */}
      {phase === 'playing' && (
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/80 p-5">
          {/* Zeitbalken + Schwierigkeitsstufe */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-bold text-amber-200">
                {tierMeta.label}
              </span>
              <span className="font-mono text-xs text-slate-400">
                Auto-Submit aktiv
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-100 ${progressBarClass}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Rechenaufgabe */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/90 px-4 py-7 text-center">
            <p className="font-mono text-4xl font-black tracking-wide text-white sm:text-5xl">
              {problem.expression}
            </p>
          </div>

          {/* Eingabe + Steuerung */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Ergebnis eintippen..."
              value={inputValue}
              onChange={(e) => handleInputChange(e.target.value)}
              className="w-full rounded-2xl border-2 border-amber-500/50 bg-slate-900 px-4 py-4 text-center font-mono text-3xl font-black tracking-widest text-white placeholder-slate-600 outline-none transition focus:border-amber-400"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleSkip}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-300 transition hover:border-amber-500/50 hover:text-amber-200"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>&Uuml;berspringen (&minus;3s)</span>
              </button>

              <button
                type="submit"
                disabled={inputValue.length === 0}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Best&auml;tigen (Enter)
              </button>
            </div>
          </form>

          {/* Rueckmeldung */}
          <div className="min-h-[22px] text-center text-xs font-semibold">
            {feedback && (
              <span
                className={
                  feedback.kind === 'correct'
                    ? 'inline-flex items-center gap-1 text-emerald-300'
                    : feedback.kind === 'skipped'
                    ? 'text-amber-300'
                    : 'text-rose-300'
                }
              >
                {feedback.kind === 'correct' && (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>{feedback.text}</span>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Ergebnisansicht */}
      {phase === 'finished' && (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-amber-500/40 bg-slate-950/80 px-6 py-8 text-center">
          {isNewBest && (
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-500/20 px-3.5 py-1 text-xs font-extrabold text-amber-200">
              <Trophy className="h-3.5 w-3.5" />
              <span>Neuer pers&ouml;nlicher Rekord!</span>
            </span>
          )}

          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Zeit abgelaufen
          </p>
          <p className="mt-1 font-mono text-5xl font-black text-white">
            {score}{' '}
            <span className="text-2xl font-bold text-amber-300">
              {score === 1 ? 'Punkt' : 'Punkte'}
            </span>
          </p>

          <div className="mt-5 grid w-full max-w-md grid-cols-3 gap-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Beste Streak
              </span>
              <span className="mt-0.5 block font-mono text-base font-black text-orange-200">
                {bestStreak}
              </span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                &Uuml;bersprungen
              </span>
              <span className="mt-0.5 block font-mono text-base font-black text-slate-200">
                {skippedCount}
              </span>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Rekord
              </span>
              <span className="mt-0.5 block font-mono text-base font-black text-amber-200">
                {bestScore !== null ? bestScore : '--'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={startSprint}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Nochmal</span>
          </button>
        </div>
      )}
    </div>
  );
}
