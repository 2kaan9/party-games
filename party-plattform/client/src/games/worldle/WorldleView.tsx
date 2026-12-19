import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Globe,
  Home,
  Lock,
  Medal,
  Search,
  Send,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  ActionResult,
  ClientRoomState,
  WorldleClientState,
  WorldleCountryChoice,
} from '../../../../shared/types';

interface WorldleViewProps {
  roomState: ClientRoomState;
  gameState: WorldleClientState;
  onGameAction: (
    type: string,
    data?: unknown,
    callback?: (res: ActionResult) => void
  ) => void;
  onEndGame: () => void;
}

function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss');
}

export function WorldleView({
  roomState,
  gameState,
  onGameAction,
  onEndGame,
}: WorldleViewProps) {
  const [searchText, setSearchText] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isHost = roomState.hostId === roomState.myPlayerId;
  const canGuess =
    gameState.phase === 'GUESS' && !gameState.mySolved && !gameState.myExhausted;

  useEffect(() => {
    setSearchText('');
    setDropdownOpen(false);
    setFeedbackError(null);
  }, [gameState.round, gameState.phase]);

  useEffect(() => {
    if (!gameState.endsAt) {
      setRemainingMs(0);
      return;
    }

    const update = () => {
      setRemainingMs(Math.max(0, gameState.endsAt! - Date.now()));
    };

    update();
    const interval = setInterval(update, 50);
    return () => clearInterval(interval);
  }, [gameState.endsAt]);

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progressPercent =
    gameState.phase === 'GUESS' && gameState.guessDurationMs > 0
      ? Math.min(100, Math.max(0, (remainingMs / gameState.guessDurationMs) * 100))
      : 0;

  const alreadyGuessedCodes = useMemo(
    () => new Set(gameState.myGuesses.map((g) => g.countryCode)),
    [gameState.myGuesses]
  );

  const filteredCountries = useMemo(() => {
    const q = normalizeSearch(searchText);
    const available = gameState.countryChoices.filter(
      (c) => !alreadyGuessedCodes.has(c.code)
    );
    if (!q) return available.slice(0, 8);

    const startsWith: WorldleCountryChoice[] = [];
    const includes: WorldleCountryChoice[] = [];

    for (const c of available) {
      const normName = normalizeSearch(c.name);
      const rawLower = c.name.toLowerCase();
      if (
        normName.startsWith(q) ||
        rawLower.startsWith(searchText.trim().toLowerCase())
      ) {
        startsWith.push(c);
      } else if (
        normName.includes(q) ||
        rawLower.includes(searchText.trim().toLowerCase())
      ) {
        includes.push(c);
      }
    }

    return [...startsWith, ...includes].slice(0, 8);
  }, [gameState.countryChoices, alreadyGuessedCodes, searchText]);

  const submitCountry = (country: WorldleCountryChoice) => {
    if (!canGuess) return;
    setFeedbackError(null);
    setDropdownOpen(false);

    onGameAction('submit_guess', { countryCode: country.code }, (res) => {
      if (res.ok) {
        setSearchText('');
      } else {
        setFeedbackError(res.error ?? 'Tipp konnte nicht ausgewertet werden.');
      }
    });
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canGuess || !searchText.trim()) return;

    const q = normalizeSearch(searchText);
    const exactMatch = gameState.countryChoices.find(
      (c) =>
        !alreadyGuessedCodes.has(c.code) &&
        (normalizeSearch(c.name) === q ||
          c.name.toLowerCase() === searchText.trim().toLowerCase())
    );

    const chosen = exactMatch ?? filteredCountries[0];
    if (!chosen) {
      setFeedbackError('Kein passendes Land in der Liste gefunden.');
      return;
    }

    submitCountry(chosen);
  };

  const handleNextCountry = () => {
    setFeedbackError(null);
    onGameAction('next_country', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Weiter-Aktion fehlgeschlagen.');
    });
  };

  const handlePlayAgain = () => {
    setFeedbackError(null);
    onGameAction('play_again', {}, (res) => {
      if (!res.ok) setFeedbackError(res.error ?? 'Neustart fehlgeschlagen.');
    });
  };

  const top1 = gameState.leaderboard[0];
  const top2 = gameState.leaderboard[1];
  const top3 = gameState.leaderboard[2];

  // Schrittweise Hinweis-Stufen für die Badge-Leiste
  const hintBadges = [
    {
      key: 'population',
      label: 'Einwohner',
      value: gameState.populationHint,
      unlockLabel: 'ab Versuch 2',
      unlockedClass: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
    },
    {
      key: 'region',
      label: 'Region',
      value: gameState.regionHint,
      unlockLabel: 'ab Versuch 3',
      unlockedClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    },
    {
      key: 'firstLetter',
      label: 'Anfangsbuchstabe',
      value: gameState.firstLetterHint ? `Beginnt mit „${gameState.firstLetterHint}“` : null,
      unlockLabel: 'ab Versuch 4',
      unlockedClass: 'border-violet-500/40 bg-violet-500/15 text-violet-200',
    },
    {
      key: 'capital',
      label: 'Hauptstadt',
      value: gameState.capitalHint,
      unlockLabel: 'ab Versuch 5',
      unlockedClass: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
    },
  ];

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <Globe className="h-3.5 w-3.5" />
            Geo-Raten
          </span>
          {gameState.phase !== 'RESULT' && (
            <span className="text-sm font-semibold text-slate-300">
              Land {gameState.round} von {gameState.totalRounds}
            </span>
          )}
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-400">
            {gameState.settings.difficulty === 'easy'
              ? 'Bekannte Länder'
              : 'Alle Länder'}
          </span>
        </div>

        {gameState.endsAt && (
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-mono text-sm font-bold ${
              gameState.phase === 'GUESS' && secondsLeft <= 10
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                : 'border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{secondsLeft}s</span>
          </div>
        )}
      </div>

      {feedbackError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm font-medium text-amber-200">
          {feedbackError}
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 1: GUESS (Stufen-Hinweise + Autocomplete)   */}
      {/* ================================================= */}
      {gameState.phase === 'GUESS' && (
        <div className="space-y-5">
          {/* Timer + Schrittweise Hinweis-Badge-Leiste direkt über dem Eingabefeld */}
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-xl">
            <div className="h-2 w-full bg-slate-950">
              <div
                className={`h-full transition-[width] duration-75 ease-linear ${
                  secondsLeft <= 10
                    ? 'bg-rose-500'
                    : secondsLeft <= 20
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="space-y-4 p-5">
              {/* Hinweis-Badge-Leiste */}
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Schrittweise Hinweise (schalten sich nach jedem Fehlversuch frei)
                </p>
                <div className="flex flex-wrap gap-2">
                  {hintBadges.map((hint) =>
                    hint.value ? (
                      <span
                        key={hint.key}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${hint.unlockedClass}`}
                      >
                        <span className="opacity-75">{hint.label}:</span>
                        <span className="text-white">{hint.value}</span>
                      </span>
                    ) : (
                      <span
                        key={hint.key}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs font-semibold text-slate-500"
                      >
                        <Lock className="h-3 w-3" />
                        <span>
                          {hint.label} · {hint.unlockLabel}
                        </span>
                      </span>
                    )
                  )}
                </div>
              </div>

              {/* Autocomplete-Eingabe ODER Statuskarte */}
              <div className="border-t border-slate-800 pt-4">
                {canGuess ? (
                  <form onSubmit={handleFormSubmit} className="relative space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-bold uppercase tracking-wider text-slate-400">
                        Land suchen & einloggen (Versuch{' '}
                        {gameState.myGuesses.length + 1} von {gameState.maxAttempts})
                      </label>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          autoFocus
                          autoComplete="off"
                          placeholder="Land eintippen (z. B. Japan, Brasilien, Norwegen)…"
                          value={searchText}
                          onFocus={() => setDropdownOpen(true)}
                          onBlur={() =>
                            setTimeout(() => setDropdownOpen(false), 150)
                          }
                          onChange={(e) => {
                            setSearchText(e.target.value);
                            setDropdownOpen(true);
                          }}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3.5 pr-4 pl-10 text-base text-white placeholder-slate-500 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/25"
                        />

                        {dropdownOpen && filteredCountries.length > 0 && (
                          <div className="absolute right-0 left-0 z-20 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-700 bg-slate-950 p-1.5 shadow-2xl">
                            {filteredCountries.map((country) => (
                              <button
                                key={country.code}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  submitCountry(country);
                                }}
                                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-100 transition hover:bg-emerald-500/20 hover:text-white"
                              >
                                <span>{country.name}</span>
                                <span className="font-mono text-xs text-slate-500">
                                  {country.code}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={
                          !searchText.trim() || filteredCountries.length === 0
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Send className="h-4 w-4" />
                        <span>Tippen</span>
                      </button>
                    </div>
                  </form>
                ) : gameState.mySolved ? (
                  <div className="flex flex-col items-center gap-1.5 py-3 text-center">
                    <CheckCircle2 className="h-10 w-10 text-emerald-400" />
                    <h3 className="text-lg font-extrabold text-white">
                      Erraten in {gameState.myGuesses.length} Versuch
                      {gameState.myGuesses.length === 1 ? '' : 'en'}!
                    </h3>
                    <p className="text-xs text-slate-400">
                      Warte auf die anderen Spieler…
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 py-3 text-center">
                    <XCircle className="h-10 w-10 text-rose-400" />
                    <h3 className="text-lg font-extrabold text-white">
                      Alle {gameState.maxAttempts} Versuche aufgebraucht!
                    </h3>
                    <p className="text-xs text-slate-400">
                      Warte auf die Auflösung…
                    </p>
                  </div>
                )}
              </div>

              {/* Eigene Versuche (6 Slots) */}
              <div className="space-y-2 border-t border-slate-800 pt-4">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <Compass className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Deine Versuche</span>
                </div>

                {Array.from({ length: gameState.maxAttempts }).map((_, idx) => {
                  const guess = gameState.myGuesses[idx];
                  if (!guess) {
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-2.5 text-xs text-slate-600"
                      >
                        <span>Versuch {idx + 1}</span>
                        <span>–</span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={guess.countryCode}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm ${
                        guess.isCorrect
                          ? 'border-emerald-400/70 bg-emerald-500/20 text-white'
                          : 'border-slate-700 bg-slate-950/90 text-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs text-slate-500">
                          {idx + 1}.
                        </span>
                        <span className="font-bold">{guess.countryName}</span>
                      </div>

                      <div className="flex items-center gap-3 font-mono text-xs sm:text-sm">
                        <span className="text-slate-300">
                          {guess.distanceKm.toLocaleString('de-DE')} km
                        </span>
                        <span className="text-base" title="Richtung zum Zielland">
                          {guess.directionArrow}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-extrabold ${
                            guess.proximityPercent === 100
                              ? 'bg-emerald-500 text-slate-950'
                              : guess.proximityPercent >= 80
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : guess.proximityPercent >= 50
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {guess.proximityPercent}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Fortschritt der Gruppe */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              Live-Status der Gruppe
            </p>
            <div className="flex flex-wrap gap-2">
              {gameState.playerProgress.map((p) => (
                <span
                  key={p.playerId}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                    p.solved
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : p.exhausted
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                      : 'border-slate-700 bg-slate-950 text-slate-300'
                  }`}
                >
                  <span>{p.name}</span>
                  <span className="font-mono">
                    {p.solved
                      ? `✅ (${p.attemptsUsed}/${gameState.maxAttempts})`
                      : p.exhausted
                      ? `❌ (${p.attemptsUsed}/${gameState.maxAttempts})`
                      : `${p.attemptsUsed}/${gameState.maxAttempts}`}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 2: REVEAL (Auflösung + Runden-Rangliste)    */}
      {/* ================================================= */}
      {gameState.phase === 'REVEAL' && gameState.revealedCountry && (
        <div className="space-y-5">
          <div className="rounded-3xl border border-emerald-500/50 bg-gradient-to-b from-emerald-500/20 via-slate-900 to-slate-950 p-6 text-center shadow-xl">
            <Sparkles className="mx-auto mb-1.5 h-7 w-7 text-emerald-400" />
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
              Gesuchtes Land
            </p>
            <h2 className="mt-1 text-3xl font-black text-white sm:text-4xl">
              {gameState.revealedCountry.name}
            </h2>

            <div className="mx-auto mt-5 grid max-w-xl grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Hauptstadt
                </p>
                <p className="mt-0.5 text-sm font-bold text-white">
                  {gameState.revealedCountry.capital}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Region
                </p>
                <p className="mt-0.5 text-sm font-bold text-white">
                  {gameState.revealedCountry.continent}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Einwohner
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-white">
                  {gameState.revealedCountry.populationMio.toLocaleString('de-DE')}{' '}
                  Mio.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Ergebnis dieser Runde
              </h3>
              <div className="space-y-2">
                {gameState.playerReveals.map((entry) => (
                  <div
                    key={entry.playerId}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {entry.solved ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <span className="font-semibold text-white">
                        {entry.name}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
                        {entry.solved
                          ? `${entry.attemptsUsed}. Versuch · ${(
                              (entry.solveTimeMs ?? 0) / 1000
                            ).toFixed(1)}s`
                          : 'Nicht erraten'}
                      </span>
                    </div>
                    <span
                      className={`font-mono text-xs font-extrabold ${
                        entry.points > 0 ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      +{entry.points}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Aktuelle Rangliste
              </h3>
              <div className="space-y-2">
                {gameState.leaderboard.map((entry, idx) => (
                  <div
                    key={entry.playerId}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 font-mono text-xs font-bold text-slate-500">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold text-white">
                        {entry.name}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-emerald-300">
                      {entry.matchScore} Pkt.
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-3.5">
            <span className="text-xs font-semibold text-slate-300">
              {gameState.round < gameState.totalRounds
                ? `Nächstes Land automatisch in ${secondsLeft}s…`
                : `Endergebnis automatisch in ${secondsLeft}s…`}
            </span>

            {isHost && (
              <button
                type="button"
                onClick={handleNextCountry}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-500"
              >
                <span>
                  {gameState.round < gameState.totalRounds
                    ? 'Nächstes Land'
                    : 'Zum Podium'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* PHASE 3: END-RANGLISTE MIT TOP-3-PODIUM           */}
      {/* ================================================= */}
      {gameState.phase === 'RESULT' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-emerald-500/15 via-slate-900 to-slate-950 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Geo-Raten beendet!
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Alle Punkte wurden automatisch zur Gesamtrangliste addiert.
            </p>

            <div className="mx-auto mt-8 grid max-w-xl grid-cols-3 items-end gap-3">
              <div className="flex flex-col items-center">
                {top2 ? (
                  <>
                    <span className="max-w-full truncate text-sm font-extrabold text-slate-200">
                      {top2.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-bold text-slate-400">
                      {top2.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-24 w-full flex-col items-center justify-center rounded-t-2xl border border-slate-600/60 bg-slate-800/90">
                      <Medal className="h-6 w-6 text-slate-300" />
                      <span className="mt-1 font-mono text-lg font-black text-slate-200">
                        2.
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="h-24 w-full" />
                )}
              </div>

              <div className="flex flex-col items-center">
                {top1 && (
                  <>
                    <span className="max-w-full truncate text-base font-black text-amber-300">
                      {top1.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-extrabold text-amber-200">
                      {top1.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-32 w-full flex-col items-center justify-center rounded-t-2xl border border-amber-400/70 bg-amber-500/20">
                      <Trophy className="h-7 w-7 text-amber-400" />
                      <span className="mt-1 font-mono text-xl font-black text-amber-300">
                        1.
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-col items-center">
                {top3 ? (
                  <>
                    <span className="max-w-full truncate text-sm font-extrabold text-amber-600">
                      {top3.name}
                    </span>
                    <span className="mt-0.5 font-mono text-xs font-bold text-slate-400">
                      {top3.matchScore} Pkt.
                    </span>
                    <div className="mt-2 flex h-20 w-full flex-col items-center justify-center rounded-t-2xl border border-amber-700/60 bg-amber-950/50">
                      <Medal className="h-5 w-5 text-amber-600" />
                      <span className="mt-0.5 font-mono text-base font-black text-amber-500">
                        3.
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="h-20 w-full" />
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Endstand & Erratene Länder
            </h3>
            <div className="space-y-2">
              {gameState.leaderboard.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 ${
                    idx === 0
                      ? 'border-amber-500/50 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono text-sm font-bold text-slate-400">
                      #{idx + 1}
                    </span>
                    <span className="font-bold text-white">{entry.name}</span>
                  </div>

                  <div className="flex items-center gap-4 text-xs sm:text-sm">
                    <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-slate-300">
                      {entry.solvedCount}/{entry.totalRounds} Länder erraten
                    </span>
                    <span className="font-mono text-base font-extrabold text-emerald-300">
                      {entry.matchScore} Pkt.
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {isHost ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handlePlayAgain}
                className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500"
              >
                <span>Nächste Runde</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onEndGame}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3.5 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
              >
                <Home className="h-4 w-4" />
                <span>Zurück zur Lobby</span>
              </button>
            </div>
          ) : (
            <p className="text-center text-sm text-slate-400">
              Warte auf den Host für die nächste Runde oder Rückkehr zur Lobby…
            </p>
          )}
        </div>
      )}
    </main>
  );
}
