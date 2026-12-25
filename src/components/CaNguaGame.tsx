'use client';

import { useEffect, useState } from 'react';

type ColorIdx = 0 | 1 | 2 | 3; // 0: Đỏ, 1: Xanh Dương, 2: Vàng, 3: Xanh Lá

const PLAYERS = [
  { name: 'Đỏ (Bạn)', color: 'bg-rose-500', text: 'text-rose-400', start: 0 },
  { name: 'Xanh Dương', color: 'bg-sky-500', text: 'text-sky-400', start: 14 },
  { name: 'Vàng', color: 'bg-amber-400', text: 'text-amber-300', start: 28 },
  { name: 'Xanh Lá', color: 'bg-emerald-500', text: 'text-emerald-400', start: 42 },
];

// Progress: -1 = in stable, 0..55 = steps from player's start, 56..61 = finish ladder (steps 1..6)
type HorsePos = number;

interface CaNguaGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

function toGlobalTrack(playerIdx: number, progress: number): number | null {
  if (progress < 0 || progress > 55) return null;
  return (PLAYERS[playerIdx].start + progress) % 56;
}

export default function CaNguaGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: CaNguaGameProps) {
  const [mode, setMode] = useState<'1p' | '2p'>('1p');
  const [horses, setHorses] = useState<HorsePos[][]>([
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
  ]);
  const [turn, setTurn] = useState<ColorIdx>(0);
  const [dice, setDice] = useState<number | null>(null);
  const [hasRolled, setHasRolled] = useState(false);
  const [winner, setWinner] = useState<ColorIdx | null>(null);
  const [statusText, setStatusText] = useState('Lượt Đỏ (Bạn) — Hãy tung xúc xắc!');

  const resetGame = (nextMode: '1p' | '2p' = mode) => {
    setMode(nextMode);
    setHorses([
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
    ]);
    setTurn(0);
    setDice(null);
    setHasRolled(false);
    setWinner(null);
    setStatusText('Lượt Đỏ — Hãy tung xúc xắc!');
  };

  const canMoveHorse = (
    pIdx: ColorIdx,
    hIdx: number,
    roll: number,
    state: HorsePos[][]
  ): boolean => {
    const pos = state[pIdx][hIdx];
    if (pos === -1) return roll === 1 || roll === 6;
    const next = pos + roll;
    if (next > 61) return false;
    // Cannot land on own horse
    return !state[pIdx].some((other, oi) => oi !== hIdx && other === next);
  };

  const applyHorseMove = (pIdx: ColorIdx, hIdx: number, roll: number) => {
    const nextHorses = horses.map((arr) => [...arr]);
    const curr = nextHorses[pIdx][hIdx];
    const nextPos = curr === -1 ? 0 : curr + roll;
    nextHorses[pIdx][hIdx] = nextPos;

    // Kick opponent horse on main track
    const gPos = toGlobalTrack(pIdx, nextPos);
    let kicked = false;
    if (gPos !== null) {
      for (let op = 0; op < 4; op++) {
        if (op === pIdx) continue;
        for (let oh = 0; oh < 4; oh++) {
          if (toGlobalTrack(op, nextHorses[op][oh]) === gPos) {
            nextHorses[op][oh] = -1;
            kicked = true;
          }
        }
      }
    }

    setHorses(nextHorses);

    // Check win (all 4 horses in finish zone >= 56)
    if (nextHorses[pIdx].every((p) => p >= 56)) {
      setWinner(pIdx);
      if (pIdx === 0) {
        const nextScore = currentScore + 50;
        setStatusText('Đỏ về nhất! Bạn đã thắng (+50đ)');
        onScoreChange(nextScore);
        onGameFinished(nextScore);
      } else {
        setStatusText(`${PLAYERS[pIdx].name} đã thắng!`);
        onGameFinished(currentScore);
      }
      return;
    }

    if (roll === 6 || roll === 1) {
      setHasRolled(false);
      setDice(null);
      setStatusText(
        `${PLAYERS[pIdx].name} ra ${roll}${kicked ? ' & đá ngựa!' : '!'} Được tung tiếp!`
      );
      return;
    }

    const nextTurn = ((pIdx + 1) % 4) as ColorIdx;
    setTurn(nextTurn);
    setHasRolled(false);
    setDice(null);
    setStatusText(
      `${kicked ? 'Đá ngựa thành công! ' : ''}Lượt ${PLAYERS[nextTurn].name}`
    );
  };

  const rollDice = () => {
    if (winner !== null || hasRolled) return;
    const val = Math.floor(Math.random() * 6) + 1;
    setDice(val);
    setHasRolled(true);

    const movable = [0, 1, 2, 3].filter((hi) =>
      canMoveHorse(turn, hi, val, horses)
    );
    if (movable.length === 0) {
      setTimeout(() => {
        const nextTurn = ((turn + 1) % 4) as ColorIdx;
        setTurn(nextTurn);
        setHasRolled(false);
        setDice(null);
        setStatusText(
          `${PLAYERS[turn].name} ra ${val}, không có ngựa đi được → Lượt ${PLAYERS[nextTurn].name}`
        );
      }, 900);
    } else {
      setStatusText(
        `${PLAYERS[turn].name} tung được ${val} — Chọn ngựa để đi!`
      );
    }
  };

  // Bot automation in 1p mode (players 1, 2, 3)
  useEffect(() => {
    if (mode !== '1p' || winner !== null || turn === 0) return;

    if (!hasRolled) {
      const t = setTimeout(() => {
        const val = Math.floor(Math.random() * 6) + 1;
        setDice(val);
        setHasRolled(true);
      }, 650);
      return () => clearTimeout(t);
    }

    if (dice !== null) {
      const t = setTimeout(() => {
        const movable = [0, 1, 2, 3].filter((hi) =>
          canMoveHorse(turn, hi, dice, horses)
        );
        if (movable.length === 0) {
          const nextTurn = ((turn + 1) % 4) as ColorIdx;
          setTurn(nextTurn);
          setHasRolled(false);
          setDice(null);
          setStatusText(`Lượt ${PLAYERS[nextTurn].name}`);
          return;
        }
        // Prefer horse furthest ahead
        movable.sort((a, b) => horses[turn][b] - horses[turn][a]);
        applyHorseMove(turn, movable[0], dice);
      }, 650);
      return () => clearTimeout(t);
    }
  });

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex rounded-lg bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => resetGame('1p')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '1p'
                ? 'bg-pink-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            1 người + 3 máy
          </button>
          <button
            type="button"
            onClick={() => resetGame('2p')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '2p'
                ? 'bg-pink-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            4 người 1 máy
          </button>
        </div>

        <button
          type="button"
          onClick={() => resetGame()}
          className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
        >
          Ván mới
        </button>
      </div>

      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2 text-center text-sm font-medium text-slate-200">
        {statusText}
      </div>

      {/* 4 Stables & Progress Track */}
      <div className="relative grid w-full grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:grid-cols-2">
        {PLAYERS.map((p, pIdx) => {
          const isTurn = turn === pIdx && winner === null;
          const isHumanTurn =
            isTurn && (mode === '2p' || pIdx === 0) && hasRolled && dice !== null;

          return (
            <div
              key={p.name}
              className={`rounded-xl border p-3.5 transition ${
                isTurn
                  ? 'border-amber-400 bg-slate-800/90 shadow-lg'
                  : 'border-slate-800 bg-slate-950/60'
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className={`text-sm font-bold ${p.text}`}>
                  🐴 {p.name}
                </span>
                <span className="text-xs text-slate-400">
                  Về đích: {horses[pIdx].filter((v) => v >= 56).length}/4
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {horses[pIdx].map((pos, hIdx) => {
                  const movable =
                    isHumanTurn &&
                    canMoveHorse(pIdx as ColorIdx, hIdx, dice!, horses);
                  const label =
                    pos === -1
                      ? 'Chuồng'
                      : pos >= 56
                        ? `Đích ${pos - 55}`
                        : `Ô ${pos + 1}/56`;

                  return (
                    <button
                      key={hIdx}
                      type="button"
                      disabled={!movable}
                      onClick={() => applyHorseMove(pIdx as ColorIdx, hIdx, dice!)}
                      className={`flex flex-col items-center rounded-lg border p-2 text-xs transition ${
                        movable
                          ? 'cursor-pointer border-amber-400 bg-amber-500/20 ring-2 ring-amber-400 hover:scale-105'
                          : 'border-slate-700 bg-slate-900 opacity-80'
                      }`}
                    >
                      <span
                        className={`h-5 w-5 rounded-full ${p.color} shadow`}
                      />
                      <span className="mt-1 font-mono text-[10px] text-slate-200">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {winner !== null && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xl font-bold text-amber-300">{statusText}</p>
              <button
                type="button"
                onClick={() => resetGame()}
                className="mt-4 cursor-pointer rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                Chơi ván mới
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Dice Control */}
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-amber-400/50 bg-slate-900 font-mono text-2xl font-extrabold text-amber-300 shadow">
          {dice ?? '🎲'}
        </div>
        <button
          type="button"
          disabled={
            winner !== null || hasRolled || (mode === '1p' && turn !== 0)
          }
          onClick={rollDice}
          className="cursor-pointer rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Tung xúc xắc
        </button>
      </div>
    </div>
  );
}
