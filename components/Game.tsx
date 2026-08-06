"use client";

import { useEffect, useReducer, useRef } from "react";
import { Player } from "@/lib/players";
import { PLAYER_COUNT, RoundState, pickGuessOptions, pickRound } from "@/lib/game";

type Phase = "setup" | "reveal" | "discuss" | "vote" | "result";
type Outcome = "insiders" | "spy" | null;

interface Score {
  insiders: number;
  spy: number;
  rounds: number;
}

interface GameState {
  phase: Phase;
  names: string[];
  usedNames: Set<string>;
  round: RoundState | null;
  revealIndex: number;
  cardOpen: boolean;
  accusedIndex: number | null;
  guessOptions: Player[] | null;
  spyGuessed: boolean;
  outcome: Outcome;
  score: Score;
  timerSeconds: number;
  timerRunning: boolean;
}

type Action =
  | { type: "SET_NAME"; index: number; value: string }
  | { type: "START_GAME" }
  | { type: "OPEN_CARD" }
  | { type: "NEXT_REVEAL" }
  | { type: "GO_TO_VOTE" }
  | { type: "TICK" }
  | { type: "TOGGLE_TIMER" }
  | { type: "RESET_TIMER" }
  | { type: "ACCUSE"; index: number }
  | { type: "SPY_GUESS"; name: string }
  | { type: "NEW_ROUND" }
  | { type: "RESET_GAME" };

const DISCUSS_SECONDS = 180;

const initialState: GameState = {
  phase: "setup",
  names: ["Oyuncu 1", "Oyuncu 2", "Oyuncu 3", "Oyuncu 4"],
  usedNames: new Set(),
  round: null,
  revealIndex: 0,
  cardOpen: false,
  accusedIndex: null,
  guessOptions: null,
  spyGuessed: false,
  outcome: null,
  score: { insiders: 0, spy: 0, rounds: 0 },
  timerSeconds: DISCUSS_SECONDS,
  timerRunning: false,
};

function startRound(state: GameState): GameState {
  const { round, usedNames } = pickRound(state.usedNames);
  return {
    ...state,
    phase: "reveal",
    round,
    usedNames,
    revealIndex: 0,
    cardOpen: false,
    accusedIndex: null,
    guessOptions: null,
    spyGuessed: false,
    outcome: null,
    timerSeconds: DISCUSS_SECONDS,
    timerRunning: false,
  };
}

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "SET_NAME": {
      const names = [...state.names];
      names[action.index] = action.value;
      return { ...state, names };
    }
    case "START_GAME":
      return startRound(state);
    case "OPEN_CARD":
      return { ...state, cardOpen: true };
    case "NEXT_REVEAL": {
      if (state.revealIndex < PLAYER_COUNT - 1) {
        return { ...state, revealIndex: state.revealIndex + 1, cardOpen: false };
      }
      return { ...state, phase: "discuss", cardOpen: false };
    }
    case "GO_TO_VOTE":
      return { ...state, phase: "vote", timerRunning: false };
    case "TICK":
      if (!state.timerRunning || state.timerSeconds <= 0) return state;
      return { ...state, timerSeconds: state.timerSeconds - 1 };
    case "TOGGLE_TIMER":
      return { ...state, timerRunning: !state.timerRunning };
    case "RESET_TIMER":
      return { ...state, timerSeconds: DISCUSS_SECONDS, timerRunning: false };
    case "ACCUSE": {
      if (!state.round) return state;
      const caught = action.index === state.round.spyIndex;
      if (caught) {
        return {
          ...state,
          phase: "result",
          accusedIndex: action.index,
          guessOptions: pickGuessOptions(state.round.player),
          outcome: null,
        };
      }
      const score = { ...state.score, spy: state.score.spy + 1, rounds: state.score.rounds + 1 };
      return { ...state, phase: "result", accusedIndex: action.index, outcome: "spy", score };
    }
    case "SPY_GUESS": {
      if (!state.round) return state;
      const spyWon = action.name === state.round.player.name;
      const score = {
        ...state.score,
        insiders: state.score.insiders + (spyWon ? 0 : 1),
        spy: state.score.spy + (spyWon ? 1 : 0),
        rounds: state.score.rounds + 1,
      };
      return { ...state, spyGuessed: true, outcome: spyWon ? "spy" : "insiders", score };
    }
    case "NEW_ROUND":
      return startRound(state);
    case "RESET_GAME":
      return { ...initialState, names: state.names };
    default:
      return state;
  }
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function Game() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (state.timerRunning && state.phase === "discuss") {
      intervalRef.current = setInterval(() => dispatch({ type: "TICK" }), 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [state.timerRunning, state.phase]);

  if (state.phase === "setup") return <SetupScreen state={state} dispatch={dispatch} />;
  if (state.phase === "reveal" && state.round)
    return <RevealScreen state={state} dispatch={dispatch} />;
  if (state.phase === "discuss") return <DiscussScreen state={state} dispatch={dispatch} />;
  if (state.phase === "vote") return <VoteScreen state={state} dispatch={dispatch} />;
  if (state.phase === "result" && state.round)
    return <ResultScreen state={state} dispatch={dispatch} />;
  return null;
}

function Header({ subtitle }: { subtitle?: string }) {
  return (
    <div className="mb-6 text-center">
      <h1 className="text-3xl font-black tracking-tight">
        ⚽ Süper <span className="text-emerald-400">Casus</span>
      </h1>
      {subtitle && <p className="mt-1 text-sm text-emerald-100/70">{subtitle}</p>}
    </div>
  );
}

function ScoreStrip({ score }: { score: Score }) {
  if (score.rounds === 0) return null;
  return (
    <div className="mb-4 flex items-center justify-center gap-3 text-xs text-emerald-100/60">
      <span>Tur {score.rounds}</span>
      <span>·</span>
      <span>Taraftarlar {score.insiders}</span>
      <span>-</span>
      <span>{score.spy} Casus</span>
    </div>
  );
}

function SetupScreen({
  state,
  dispatch,
}: {
  state: GameState;
  dispatch: React.Dispatch<Action>;
}) {
  return (
    <div className="flex flex-1 flex-col justify-center animate-pop">
      <Header subtitle="4 kişilik, tek telefonla oynanan Süper Lig casus oyunu" />
      <div className="space-y-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
        {state.names.map((name, i) => (
          <div key={i}>
            <label className="mb-1 block text-xs font-medium text-emerald-100/60">
              {i + 1}. Oyuncu
            </label>
            <input
              value={name}
              onChange={(e) => dispatch({ type: "SET_NAME", index: i, value: e.target.value })}
              maxLength={16}
              className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-white outline-none focus:border-emerald-400"
            />
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-2xl bg-emerald-950/50 p-4 text-sm leading-relaxed text-emerald-100/80 ring-1 ring-emerald-400/20">
        <p className="mb-1 font-semibold text-emerald-300">Nasıl Oynanır?</p>
        <ul className="list-inside list-disc space-y-1">
          <li>3 kişi gerçek bir Süper Lig oyuncusunun adını ve takımını görür.</li>
          <li>1 kişi (Casus) sadece o oyuncunun takımını görür, adını bilmez.</li>
          <li>Sırayla oyuncuyu ele vermeden birer ipucu verin.</li>
          <li>Sonunda casusu oylayarak bulmaya çalışın!</li>
        </ul>
      </div>

      <button
        onClick={() => dispatch({ type: "START_GAME" })}
        className="mt-6 w-full rounded-xl bg-emerald-500 py-3.5 text-lg font-bold text-emerald-950 shadow-lg shadow-emerald-500/20 transition active:scale-[0.98]"
      >
        Oyunu Başlat
      </button>
    </div>
  );
}

function RevealScreen({
  state,
  dispatch,
}: {
  state: GameState;
  dispatch: React.Dispatch<Action>;
}) {
  const round = state.round!;
  const isSpy = state.revealIndex === round.spyIndex;
  const name = state.names[state.revealIndex];
  const isLast = state.revealIndex === PLAYER_COUNT - 1;

  return (
    <div className="flex flex-1 flex-col justify-center animate-pop">
      <ScoreStrip score={state.score} />
      <p className="mb-1 text-center text-xs uppercase tracking-widest text-emerald-100/50">
        Kart {state.revealIndex + 1} / {PLAYER_COUNT}
      </p>
      <h2 className="mb-6 text-center text-2xl font-bold">Sıra: {name}</h2>

      {!state.cardOpen ? (
        <div className="card-flip">
          <button
            onClick={() => dispatch({ type: "OPEN_CARD" })}
            className="flex h-56 w-full flex-col items-center justify-center gap-3 rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-950 pitch-lines ring-1 ring-white/10 transition active:scale-[0.98]"
          >
            <span className="text-4xl">🔒</span>
            <span className="font-semibold">Kartını Görmek İçin Dokun</span>
            <span className="px-6 text-center text-xs text-emerald-100/60">
              📱 Telefonu {name} isimli oyuncuya ver, diğerleri bakmasın
            </span>
          </button>
        </div>
      ) : isSpy ? (
        <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-rose-900 to-rose-950 p-6 text-center ring-1 ring-rose-400/30 animate-pop">
          <span className="text-3xl">🕵️</span>
          <p className="text-lg font-black text-rose-300">SEN CASUSSUN</p>
          <p className="text-sm text-rose-100/80">
            Bildiğin tek şey: bu oyuncu şu an <span className="font-bold">{round.player.team}</span>{" "}
            forması giyiyor. Oyuncunun kim olduğunu bilmiyorsun — belli etmeden blöf yap!
          </p>
        </div>
      ) : (
        <div className="flex h-56 flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-900 p-6 text-center ring-1 ring-emerald-300/30 animate-pop">
          <span className="text-3xl">✅</span>
          <p className="text-2xl font-black">{round.player.name}</p>
          <p className="text-emerald-100/80">
            {round.player.team} · {round.player.position}
          </p>
          <p className="mt-2 text-xs text-emerald-100/60">
            Adını doğrudan söyleme, sadece ipucu ver. Aranızda bir casus var!
          </p>
        </div>
      )}

      {state.cardOpen && (
        <button
          onClick={() => dispatch({ type: "NEXT_REVEAL" })}
          className="mt-6 w-full rounded-xl bg-white/10 py-3.5 font-bold ring-1 ring-white/15 transition active:scale-[0.98]"
        >
          Gördüm, Gizle {isLast ? "ve Tartışmaya Geç" : "ve Devam Et"} →
        </button>
      )}
    </div>
  );
}

function DiscussScreen({
  state,
  dispatch,
}: {
  state: GameState;
  dispatch: React.Dispatch<Action>;
}) {
  return (
    <div className="flex flex-1 flex-col justify-center animate-pop">
      <ScoreStrip score={state.score} />
      <Header />
      <div className="rounded-2xl bg-white/5 p-4 text-sm leading-relaxed text-emerald-100/80 ring-1 ring-white/10">
        <p className="mb-1 font-semibold text-emerald-300">🗣️ Tartışma Zamanı</p>
        <p>
          Sırayla herkes oyuncuyla ilgili tek bir ipucu söylesin (mevki, milliyet, forma
          numarası, geçmiş takımı vb.). İsim ya da takımı direkt söylemek yok! İpuçlarından sonra
          serbestçe tartışıp kimin casus olduğunu konuşun.
        </p>
      </div>

      <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl bg-black/20 p-6 ring-1 ring-white/10">
        <span className="font-mono text-5xl font-bold tabular-nums">
          {formatTime(state.timerSeconds)}
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => dispatch({ type: "TOGGLE_TIMER" })}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-emerald-950"
          >
            {state.timerRunning ? "Duraklat" : "Başlat"}
          </button>
          <button
            onClick={() => dispatch({ type: "RESET_TIMER" })}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-bold ring-1 ring-white/15"
          >
            Sıfırla
          </button>
        </div>
      </div>

      <button
        onClick={() => dispatch({ type: "GO_TO_VOTE" })}
        className="mt-6 w-full rounded-xl bg-emerald-500 py-3.5 text-lg font-bold text-emerald-950 shadow-lg shadow-emerald-500/20 transition active:scale-[0.98]"
      >
        Oylamaya Geç
      </button>
    </div>
  );
}

function VoteScreen({ state, dispatch }: { state: GameState; dispatch: React.Dispatch<Action> }) {
  return (
    <div className="flex flex-1 flex-col justify-center animate-pop">
      <ScoreStrip score={state.score} />
      <Header subtitle="Gerçek hayatta tartışıp oy verin, sonra en çok oy alanı seçin" />
      <div className="grid grid-cols-2 gap-3">
        {state.names.map((name, i) => (
          <button
            key={i}
            onClick={() => dispatch({ type: "ACCUSE", index: i })}
            className="rounded-xl bg-white/5 py-6 text-lg font-bold ring-1 ring-white/10 transition active:scale-[0.97]"
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

function ResultScreen({ state, dispatch }: { state: GameState; dispatch: React.Dispatch<Action> }) {
  const round = state.round!;
  const accusedName = state.accusedIndex !== null ? state.names[state.accusedIndex] : "";
  const spyName = state.names[round.spyIndex];
  const caught = state.accusedIndex === round.spyIndex;
  const needsGuess = caught && !state.spyGuessed;

  return (
    <div className="flex flex-1 flex-col justify-center animate-pop">
      <ScoreStrip score={state.score} />
      <Header />

      {needsGuess ? (
        <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 animate-pop">
          <p className="mb-3 text-center text-sm text-emerald-100/80">
            🎯 <span className="font-bold">{spyName}</span> Casus olarak yakalandı! Ama son bir
            hakkı var: oyuncuyu doğru tahmin ederse yine de kazanır.
          </p>
          <div className="grid grid-cols-1 gap-2">
            {state.guessOptions?.map((p) => (
              <button
                key={p.name}
                onClick={() => dispatch({ type: "SPY_GUESS", name: p.name })}
                className="rounded-lg bg-black/20 px-4 py-3 text-left font-semibold ring-1 ring-white/10 transition active:scale-[0.98]"
              >
                {p.name} <span className="text-xs text-emerald-100/50">({p.team})</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div
            className={`rounded-2xl p-5 text-center ring-1 animate-pop ${
              state.outcome === "spy"
                ? "bg-rose-950/60 ring-rose-400/30"
                : "bg-emerald-900/60 ring-emerald-400/30"
            }`}
          >
            <p className="text-3xl">{state.outcome === "spy" ? "🕵️ Casus Kazandı!" : "🏆 Taraftarlar Kazandı!"}</p>
            <p className="mt-2 text-sm text-emerald-100/80">
              {caught
                ? `${spyName} casustu ve oylamada yakalandı ama oyuncuyu bilemedi.`
                : `${spyName} casustu ve oylamada yakalanamadı!`}
            </p>
            {!caught && (
              <p className="mt-1 text-xs text-emerald-100/60">Oy verilen: {accusedName}</p>
            )}
          </div>

          <div className="rounded-2xl bg-white/5 p-4 text-center ring-1 ring-white/10">
            <p className="text-xs uppercase tracking-widest text-emerald-100/50">Gerçek Oyuncu</p>
            <p className="text-xl font-black">{round.player.name}</p>
            <p className="text-sm text-emerald-100/70">
              {round.player.team} · {round.player.position}
            </p>
            <p className="mt-2 text-xs text-emerald-100/50">Casus: {spyName}</p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => dispatch({ type: "NEW_ROUND" })}
              className="flex-1 rounded-xl bg-emerald-500 py-3.5 font-bold text-emerald-950 shadow-lg shadow-emerald-500/20 transition active:scale-[0.98]"
            >
              Yeni Tur
            </button>
            <button
              onClick={() => dispatch({ type: "RESET_GAME" })}
              className="rounded-xl bg-white/10 px-4 py-3.5 font-bold ring-1 ring-white/15 transition active:scale-[0.98]"
            >
              Sıfırla
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
