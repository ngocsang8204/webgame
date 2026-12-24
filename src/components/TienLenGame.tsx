'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  canBeatCombo,
  classifyCombo,
  createShuffledDeck,
  findBotPlay,
  getCardImagePath,
  sortCards,
  type Card,
  type Combo,
} from '@/lib/tienlen';

interface TienLenGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

const PLAYER_NAMES = ['Bạn', 'Máy Tây', 'Máy Bắc', 'Máy Đông'];

export default function TienLenGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: TienLenGameProps) {
  const [hands, setHands] = useState<Card[][]>([[], [], [], []]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentTurn, setCurrentTurn] = useState<number>(0);
  const [tableCombo, setTableCombo] = useState<Combo | null>(null);
  const [lastPlayer, setLastPlayer] = useState<number | null>(null);
  const [passedPlayers, setPassedPlayers] = useState<boolean[]>([
    false,
    false,
    false,
    false,
  ]);
  const [mustPlay3S, setMustPlay3S] = useState(false);
  const [winner, setWinner] = useState<number | null>(null);
  const [statusText, setStatusText] = useState('');
  const [errorText, setErrorText] = useState('');

  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startNewGame = useCallback(() => {
    if (botTimerRef.current) {
      clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }

    const deck = createShuffledDeck();
    const dealt: Card[][] = [
      sortCards(deck.slice(0, 13)),
      sortCards(deck.slice(13, 26)),
      sortCards(deck.slice(26, 39)),
      sortCards(deck.slice(39, 52)),
    ];

    let starter = 0;
    for (let i = 0; i < 4; i++) {
      if (dealt[i].some((c) => c.id === 's_3')) {
        starter = i;
        break;
      }
    }

    setHands(dealt);
    setSelectedIds([]);
    setCurrentTurn(starter);
    setTableCombo(null);
    setLastPlayer(null);
    setPassedPlayers([false, false, false, false]);
    setMustPlay3S(true);
    setWinner(null);
    setErrorText('');
    setStatusText(
      starter === 0
        ? 'Bạn có 3♠ — hãy đánh nước đầu tiên!'
        : `${PLAYER_NAMES[starter]} có 3♠ và đi trước...`
    );
  }, []);

  useEffect(() => {
    startNewGame();
    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [startNewGame]);

  const advanceTurn = useCallback(
    (
      nextHands: Card[][],
      nextTable: Combo | null,
      nextLastPlayer: number | null,
      nextPassed: boolean[],
      fromPlayer: number,
      nextMust3S: boolean
    ) => {
      // Check if fromPlayer won
      if (nextHands[fromPlayer].length === 0) {
        setWinner(fromPlayer);
        if (fromPlayer === 0) {
          const nextScore = currentScore + 50;
          setStatusText('Chúc mừng! Bạn đã về nhất (+50 điểm)');
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        } else {
          setStatusText(`${PLAYER_NAMES[fromPlayer]} đã về nhất!`);
          onGameFinished(currentScore);
        }
        return;
      }

      // Find next active player who hasn't passed
      let nextIdx = (fromPlayer + 1) % 4;
      let loops = 0;
      while (nextPassed[nextIdx] && loops < 4) {
        nextIdx = (nextIdx + 1) % 4;
        loops++;
      }

      // If we came back to the last player who played, round resets!
      if (nextLastPlayer !== null && nextIdx === nextLastPlayer) {
        setTableCombo(null);
        setLastPlayer(null);
        setPassedPlayers([false, false, false, false]);
        setCurrentTurn(nextLastPlayer);
        setMustPlay3S(false);
        setStatusText(
          nextLastPlayer === 0
            ? 'Tất cả bỏ lượt! Bạn được quyền đi vòng mới.'
            : `${PLAYER_NAMES[nextLastPlayer]} bắt đầu vòng mới...`
        );
        return;
      }

      setTableCombo(nextTable);
      setLastPlayer(nextLastPlayer);
      setPassedPlayers(nextPassed);
      setCurrentTurn(nextIdx);
      setMustPlay3S(nextMust3S);
      setStatusText(
        nextIdx === 0
          ? 'Lượt của bạn'
          : `Đang tới lượt ${PLAYER_NAMES[nextIdx]}...`
      );
    },
    [currentScore, onGameFinished, onScoreChange]
  );

  // Bot turn runner
  useEffect(() => {
    if (winner !== null || currentTurn === 0) return;

    botTimerRef.current = setTimeout(() => {
      const botHand = hands[currentTurn];
      const play = findBotPlay(botHand, tableCombo, mustPlay3S);

      if (!play) {
        const nextPassed = [...passedPlayers];
        nextPassed[currentTurn] = true;
        advanceTurn(
          hands,
          tableCombo,
          lastPlayer,
          nextPassed,
          currentTurn,
          mustPlay3S
        );
        return;
      }

      const playedSet = new Set(play.cards.map((c) => c.id));
      const nextHands = hands.map((h, idx) =>
        idx === currentTurn ? h.filter((c) => !playedSet.has(c.id)) : h
      );
      setHands(nextHands);
      advanceTurn(
        nextHands,
        play,
        currentTurn,
        passedPlayers,
        currentTurn,
        false
      );
    }, 800);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [
    advanceTurn,
    currentTurn,
    hands,
    lastPlayer,
    mustPlay3S,
    passedPlayers,
    tableCombo,
    winner,
  ]);

  const toggleCard = (id: string) => {
    if (currentTurn !== 0 || winner !== null) return;
    setErrorText('');
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePlayerPlay = () => {
    if (currentTurn !== 0 || winner !== null) return;
    setErrorText('');

    const chosen = hands[0].filter((c) => selectedIds.includes(c.id));
    const combo = classifyCombo(chosen);
    if (!combo) {
      setErrorText('Bộ bài chọn không hợp lệ!');
      return;
    }

    if (mustPlay3S && !combo.cards.some((c) => c.id === 's_3')) {
      setErrorText('Nước đi đầu tiên của ván phải chứa quân 3♠!');
      return;
    }

    if (!canBeatCombo(combo, tableCombo)) {
      setErrorText('Bài bạn chọn chưa đủ mạnh để chặt bài trên bàn!');
      return;
    }

    const playedSet = new Set(combo.cards.map((c) => c.id));
    const nextHands = hands.map((h, idx) =>
      idx === 0 ? h.filter((c) => !playedSet.has(c.id)) : h
    );
    setHands(nextHands);
    setSelectedIds([]);
    advanceTurn(nextHands, combo, 0, passedPlayers, 0, false);
  };

  const handlePlayerPass = () => {
    if (currentTurn !== 0 || winner !== null) return;
    if (!tableCombo) {
      setErrorText('Bạn đang dẫn vòng mới, không thể bỏ lượt!');
      return;
    }
    setErrorText('');
    setSelectedIds([]);
    const nextPassed = [...passedPlayers];
    nextPassed[0] = true;
    advanceTurn(hands, tableCombo, lastPlayer, nextPassed, 0, mustPlay3S);
  };

  return (
    <div className="flex w-full max-w-[800px] flex-col gap-3">
      {/* Top Status & Restart */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <p
          className={`text-sm font-medium ${
            winner === 0
              ? 'text-emerald-400'
              : winner !== null
                ? 'text-rose-400'
                : 'text-slate-200'
          }`}
        >
          {statusText}
        </p>
        <button
          type="button"
          onClick={startNewGame}
          className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
        >
          Chia ván mới
        </button>
      </div>

      {/* Felt Table */}
      <div className="relative flex min-h-[340px] flex-col justify-between rounded-2xl border-4 border-emerald-900/80 bg-gradient-to-b from-emerald-950 to-slate-900 p-4 shadow-2xl">
        {/* Top opponent (Player 2) */}
        <div className="flex flex-col items-center gap-1">
          <span
            className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
              currentTurn === 2
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/90 text-slate-300'
            }`}
          >
            {PLAYER_NAMES[2]} ({hands[2].length} lá)
            {passedPlayers[2] ? ' • Bỏ lượt' : ''}
          </span>
          <div className="flex -space-x-5">
            {hands[2].slice(0, 7).map((c) => (
              <img
                key={c.id}
                src="/cards/back.png"
                alt="Lá úp"
                className="h-12 w-9 rounded border border-slate-600 object-cover shadow"
              />
            ))}
          </div>
        </div>

        {/* Middle Row: Left opponent, Center table, Right opponent */}
        <div className="my-3 flex items-center justify-between gap-2">
          {/* Left opponent (Player 1) */}
          <div className="flex flex-col items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                currentTurn === 1
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800/90 text-slate-300'
              }`}
            >
              {PLAYER_NAMES[1]} ({hands[1].length})
            </span>
            <img
              src="/cards/back.png"
              alt="Lá úp"
              className="h-14 w-10 rounded border border-slate-600 object-cover shadow"
            />
            {passedPlayers[1] && (
              <span className="text-[10px] text-rose-400">Bỏ lượt</span>
            )}
          </div>

          {/* Center Played Cards */}
          <div className="flex min-h-[110px] flex-1 flex-col items-center justify-center rounded-xl border border-emerald-700/40 bg-emerald-950/50 p-3">
            {tableCombo ? (
              <>
                <div className="flex flex-wrap items-center justify-center -space-x-3 sm:-space-x-2">
                  {tableCombo.cards.map((card) => (
                    <img
                      key={card.id}
                      src={getCardImagePath(card)}
                      alt={card.id}
                      className="h-20 w-14 rounded-md border border-slate-300 bg-white object-contain shadow-lg sm:h-24 sm:w-16"
                    />
                  ))}
                </div>
                {lastPlayer !== null && (
                  <span className="mt-2 text-[11px] text-emerald-300/80">
                    Đánh bởi: {PLAYER_NAMES[lastPlayer]}
                  </span>
                )}
              </>
            ) : (
              <span className="text-xs text-emerald-300/60">
                Bàn trống — chờ nước đi mới
              </span>
            )}
          </div>

          {/* Right opponent (Player 3) */}
          <div className="flex flex-col items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                currentTurn === 3
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800/90 text-slate-300'
              }`}
            >
              {PLAYER_NAMES[3]} ({hands[3].length})
            </span>
            <img
              src="/cards/back.png"
              alt="Lá úp"
              className="h-14 w-10 rounded border border-slate-600 object-cover shadow"
            />
            {passedPlayers[3] && (
              <span className="text-[10px] text-rose-400">Bỏ lượt</span>
            )}
          </div>
        </div>

        {/* Bottom Player Hand */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap items-center justify-center gap-1 sm:-space-x-2">
            {hands[0].map((card) => {
              const isSelected = selectedIds.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => toggleCard(card.id)}
                  className={`cursor-pointer transition-transform ${
                    isSelected
                      ? '-translate-y-3 ring-2 ring-amber-400 rounded-md'
                      : 'hover:-translate-y-1'
                  }`}
                >
                  <img
                    src={getCardImagePath(card)}
                    alt={card.id}
                    className="h-20 w-14 rounded-md border border-slate-300 bg-white object-contain shadow-md sm:h-24 sm:w-16"
                  />
                </button>
              );
            })}
          </div>

          {errorText && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs text-rose-300">
              {errorText}
            </p>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={currentTurn !== 0 || winner !== null || !tableCombo}
              onClick={handlePlayerPass}
              className="cursor-pointer rounded-xl border border-slate-600 bg-slate-800 px-5 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Bỏ lượt
            </button>
            <button
              type="button"
              disabled={
                currentTurn !== 0 ||
                winner !== null ||
                selectedIds.length === 0
              }
              onClick={handlePlayerPlay}
              className="cursor-pointer rounded-xl bg-amber-500 px-6 py-2 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Đánh bài ({selectedIds.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
