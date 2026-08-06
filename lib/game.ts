import { Player, PLAYERS } from "./players";

export const PLAYER_COUNT = 4;

export interface RoundState {
  player: Player;
  spyIndex: number;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickRound(usedNames: Set<string>): { round: RoundState; usedNames: Set<string> } {
  let pool = PLAYERS.filter((p) => !usedNames.has(p.name));
  let nextUsed = usedNames;
  if (pool.length === 0) {
    pool = PLAYERS;
    nextUsed = new Set<string>();
  }
  const player = pool[Math.floor(Math.random() * pool.length)];
  const spyIndex = Math.floor(Math.random() * PLAYER_COUNT);
  const updatedUsed = new Set(nextUsed);
  updatedUsed.add(player.name);
  return { round: { player, spyIndex }, usedNames: updatedUsed };
}

export function pickGuessOptions(correct: Player): Player[] {
  const decoyPool = PLAYERS.filter((p) => p.name !== correct.name);
  const decoys = shuffle(decoyPool).slice(0, 3);
  return shuffle([correct, ...decoys]);
}
