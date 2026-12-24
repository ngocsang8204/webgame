'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import RoomPanel from '@/components/RoomPanel';
import type { GameRoom, RoomStatus, RoomWinner } from '@/lib/rooms';

export type ChessDifficulty = 'easy' | 'medium' | 'hard';
export type ChessMode = '1p' | '2p' | 'online';

const AI_MOVE_DELAY_MS = 2000;

interface DifficultyConfig {
  label: string;
  skillLevel: number;
  depth: number;
  winPoints: number;
}

const DIFFICULTIES: Record<ChessDifficulty, DifficultyConfig> = {
  easy: { label: 'Dễ (+10đ)', skillLevel: 2, depth: 2, winPoints: 10 },
  medium: { label: 'Trung bình (+25đ)', skillLevel: 10, depth: 6, winPoints: 25 },
  hard: { label: 'Khó (+50đ)', skillLevel: 18, depth: 12, winPoints: 50 },
};

const PIECE_FILE_MAP: Record<PieceSymbol, string> = {
  p: 'pawn',
  r: 'rook',
  n: 'knight',
  b: 'bishop',
  q: 'queen',
  k: 'king',
};

function getPieceImageSrc(type: PieceSymbol, color: 'w' | 'b'): string {
  const pieceName = PIECE_FILE_MAP[type];
  const colorName = color === 'w' ? 'white' : 'black';
  return `/chess-pack/chess-${pieceName}-${colorName}.png`;
}

interface ChessGameProps {
  currentUserId: string;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function ChessGame({
  currentUserId,
  currentScore,
  onScoreChange,
  onGameFinished,
}: ChessGameProps) {
  const chessRef = useRef<Chess>(new Chess());
  const workerRef = useRef<Worker | null>(null);
  const aiDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiRequestStartRef = useRef<number>(0);

  const [fen, setFen] = useState<string>(() => chessRef.current.fen());
  const [gameMode, setGameMode] = useState<ChessMode>('1p');
  const [difficulty, setDifficulty] = useState<ChessDifficulty>('medium');
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Square[]>([]);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(
    null
  );
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    'Lượt của bạn (Quân Trắng)'
  );
  const [isGameOver, setIsGameOver] = useState(false);
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [isSyncingMove, setIsSyncingMove] = useState(false);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);

  const applyRoomSnapshot = useCallback(
    (nextRoom: GameRoom) => {
      setRoom(nextRoom);
      try {
        const parsed = JSON.parse(nextRoom.state) as {
          fen: string;
          lastMove: { from: Square; to: Square } | null;
        };
        const syncedChess = new Chess(parsed.fen);
        chessRef.current = syncedChess;
        setFen(parsed.fen);
        setLastMove(parsed.lastMove);
        setSelectedSquare(null);
        setLegalTargets([]);
        setPendingPromotion(null);

        const myRole = nextRoom.hostId === currentUserId ? 'host' : 'guest';
        if (nextRoom.status === 'waiting') {
          setIsGameOver(false);
          setStatusMessage(
            `Mã phòng ${nextRoom.code} — Đang chờ đối thủ vào phòng...`
          );
          return;
        }

        if (nextRoom.status === 'finished') {
          setIsGameOver(true);
          if (nextRoom.winner === 'draw') {
            setStatusMessage('Hòa cờ!');
          } else if (nextRoom.winner === myRole) {
            setStatusMessage('Chiếu hết! Bạn đã thắng (+30 điểm)');
          } else {
            setStatusMessage('Chiếu hết! Đối thủ đã thắng.');
          }
          return;
        }

        setIsGameOver(false);
        const turnLabel =
          nextRoom.turn === myRole ? 'Lượt của bạn' : 'Đang chờ đối thủ đi...';
        setStatusMessage(
          syncedChess.isCheck() ? `Chiếu tướng! ${turnLabel}` : turnLabel
        );
      } catch {
        // Ignore malformed snapshot
      }
    },
    [currentUserId]
  );

  useEffect(() => {
    if (gameMode !== 'online' || !room) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/rooms/${room.code}`);
        if (!res.ok) return;
        const data = (await res.json()) as { room?: GameRoom };
        if (data.room && data.room.updatedAt !== room.updatedAt) {
          applyRoomSnapshot(data.room);
        }
      } catch {
        // Ignore transient polling error
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [applyRoomSnapshot, gameMode, room]);

  const evaluateGameState = useCallback(
    (chess: Chess, scoreBeforeGame: number, mode: ChessMode = gameMode) => {
      if (chess.isCheckmate()) {
        const whiteWon = chess.turn() === 'b';
        setIsGameOver(true);
        if (mode === '1p') {
          if (whiteWon) {
            const reward = DIFFICULTIES[difficulty].winPoints;
            const nextScore = scoreBeforeGame + reward;
            setStatusMessage(`Chiếu hết! Bạn đã thắng (+${reward} điểm)`);
            onScoreChange(nextScore);
            onGameFinished(nextScore);
          } else {
            setStatusMessage('Chiếu hết! Máy đã thắng.');
            onGameFinished(scoreBeforeGame);
          }
        } else {
          setStatusMessage(
            whiteWon
              ? 'Chiếu hết! Quân Trắng thắng!'
              : 'Chiếu hết! Quân Đen thắng!'
          );
        }
        return true;
      }

      if (chess.isDraw() || chess.isStalemate()) {
        setIsGameOver(true);
        setStatusMessage(
          chess.isStalemate()
            ? 'Hòa cờ (Stalemate - hết nước đi)!'
            : 'Hòa cờ!'
        );
        if (mode === '1p') {
          onGameFinished(scoreBeforeGame);
        }
        return true;
      }

      const turnText =
        mode === '1p'
          ? chess.turn() === 'w'
            ? 'Lượt của bạn (Quân Trắng)'
            : 'Máy đang suy nghĩ...'
          : chess.turn() === 'w'
            ? 'Lượt Quân Trắng'
            : 'Lượt Quân Đen';
      setStatusMessage(
        chess.isCheck() ? `Chiếu tướng! ${turnText}` : turnText
      );
      return false;
    },
    [difficulty, gameMode, onGameFinished, onScoreChange]
  );

  const requestAiMove = useCallback(
    (currentFen: string) => {
      if (aiDelayTimerRef.current) {
        clearTimeout(aiDelayTimerRef.current);
        aiDelayTimerRef.current = null;
      }

      aiRequestStartRef.current = Date.now();
      const worker = workerRef.current;

      if (!worker) {
        setIsAiThinking(true);
        setStatusMessage('Máy đang suy nghĩ...');
        aiDelayTimerRef.current = setTimeout(() => {
          aiDelayTimerRef.current = null;
          const chess = chessRef.current;
          if (chess.turn() !== 'b' || chess.isGameOver()) {
            setIsAiThinking(false);
            return;
          }
          const moves = chess.moves({ verbose: true });
          if (moves.length === 0) {
            setIsAiThinking(false);
            return;
          }
          const pick = moves[Math.floor(Math.random() * moves.length)];
          chess.move(pick);
          setFen(chess.fen());
          setLastMove({ from: pick.from, to: pick.to });
          setIsAiThinking(false);
          evaluateGameState(chess, currentScore);
        }, AI_MOVE_DELAY_MS);
        return;
      }

      const cfg = DIFFICULTIES[difficulty];
      setIsAiThinking(true);
      setStatusMessage('Máy đang suy nghĩ...');
      worker.postMessage(`setoption name Skill Level value ${cfg.skillLevel}`);
      worker.postMessage(`position fen ${currentFen}`);
      worker.postMessage(`go depth ${cfg.depth}`);
    },
    [currentScore, difficulty, evaluateGameState]
  );

  useEffect(() => {
    const worker = new Worker('/stockfish/stockfish-19-lite-single.js');
    workerRef.current = worker;
    worker.postMessage('uci');

    worker.onmessage = (event: MessageEvent<string>) => {
      const line = typeof event.data === 'string' ? event.data : '';
      if (!line.startsWith('bestmove ')) return;

      const parts = line.split(' ');
      const bestMove = parts[1];
      if (!bestMove || bestMove === '(none)') {
        setIsAiThinking(false);
        return;
      }

      const from = bestMove.slice(0, 2) as Square;
      const to = bestMove.slice(2, 4) as Square;
      const promotion =
        bestMove.length > 4
          ? (bestMove[4] as 'q' | 'r' | 'b' | 'n')
          : undefined;

      const elapsed = Date.now() - aiRequestStartRef.current;
      const remainingDelay = Math.max(0, AI_MOVE_DELAY_MS - elapsed);

      if (aiDelayTimerRef.current) {
        clearTimeout(aiDelayTimerRef.current);
      }

      aiDelayTimerRef.current = setTimeout(() => {
        aiDelayTimerRef.current = null;
        const chess = chessRef.current;
        if (chess.turn() !== 'b' || chess.isGameOver()) {
          setIsAiThinking(false);
          return;
        }

        try {
          chess.move({ from, to, promotion });
          setFen(chess.fen());
          setLastMove({ from, to });
          setIsAiThinking(false);
          evaluateGameState(chess, currentScore);
        } catch {
          setIsAiThinking(false);
        }
      }, remainingDelay);
    };

    return () => {
      if (aiDelayTimerRef.current) {
        clearTimeout(aiDelayTimerRef.current);
        aiDelayTimerRef.current = null;
      }
      worker.terminate();
      workerRef.current = null;
    };
  }, [currentScore, evaluateGameState]);

  const executePlayerMove = async (
    from: Square,
    to: Square,
    promotion?: 'q' | 'r' | 'b' | 'n'
  ) => {
    const chess = chessRef.current;
    try {
      const move = chess.move({ from, to, promotion });
      setFen(chess.fen());
      setLastMove({ from: move.from, to: move.to });
      setSelectedSquare(null);
      setLegalTargets([]);
      setPendingPromotion(null);

      if (gameMode === 'online' && room) {
        const myRole: 'host' | 'guest' =
          room.hostId === currentUserId ? 'host' : 'guest';
        let nextStatus: RoomStatus = 'playing';
        let winner: RoomWinner = null;

        if (chess.isCheckmate()) {
          nextStatus = 'finished';
          winner = myRole;
          const nextScore = currentScore + 30;
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        } else if (chess.isDraw() || chess.isStalemate()) {
          nextStatus = 'finished';
          winner = 'draw';
        }

        setIsSyncingMove(true);
        try {
          const res = await fetch(`/api/rooms/${room.code}/move`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              state: JSON.stringify({
                fen: chess.fen(),
                lastMove: { from: move.from, to: move.to },
              }),
              status: nextStatus,
              winner,
            }),
          });
          const data = (await res.json()) as { room?: GameRoom };
          if (res.ok && data.room) {
            applyRoomSnapshot(data.room);
          }
        } finally {
          setIsSyncingMove(false);
        }
        return;
      }

      const ended = evaluateGameState(chess, currentScore, gameMode);
      if (!ended && gameMode === '1p' && chess.turn() === 'b') {
        requestAiMove(chess.fen());
      }
    } catch {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  const handleSquareClick = (square: Square) => {
    if (isGameOver || isAiThinking || isSyncingMove || pendingPromotion) return;

    const chess = chessRef.current;
    const activeTurn = chess.turn();
    if (gameMode === '1p' && activeTurn !== 'w') return;

    if (gameMode === 'online') {
      if (!room || room.status !== 'playing') return;
      const myRole = room.hostId === currentUserId ? 'host' : 'guest';
      const myColor: 'w' | 'b' =
        (myRole === 'host' && room.hostColor === 'primary') ||
        (myRole === 'guest' && room.hostColor === 'secondary')
          ? 'w'
          : 'b';
      if (room.turn !== myRole || activeTurn !== myColor) return;
    }

    if (selectedSquare && legalTargets.includes(square)) {
      const moves = chess.moves({ square: selectedSquare, verbose: true });
      const needsPromotion = moves.some(
        (m) => m.to === square && m.isPromotion()
      );
      if (needsPromotion) {
        setPendingPromotion({ from: selectedSquare, to: square });
        return;
      }
      void executePlayerMove(selectedSquare, square);
      return;
    }

    const piece = chess.get(square);
    if (piece && piece.color === activeTurn) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        setLegalTargets([]);
        return;
      }
      const moves = chess.moves({ square, verbose: true });
      setSelectedSquare(square);
      setLegalTargets(moves.map((m) => m.to));
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  const handleNewGame = async (
    nextDifficulty?: ChessDifficulty,
    nextMode?: ChessMode
  ) => {
    const resolvedMode = nextMode ?? gameMode;
    if (nextMode) {
      setGameMode(nextMode);
      if (nextMode !== 'online') {
        setRoom(null);
      }
    }
    if (nextDifficulty) {
      setDifficulty(nextDifficulty);
    }
    if (aiDelayTimerRef.current) {
      clearTimeout(aiDelayTimerRef.current);
      aiDelayTimerRef.current = null;
    }
    if (isAiThinking && workerRef.current) {
      workerRef.current.postMessage('stop');
    }

    if (resolvedMode === 'online' && !nextMode && room) {
      const res = await fetch(`/api/rooms/${room.code}/reset`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = (await res.json()) as { room?: GameRoom };
        if (data.room) applyRoomSnapshot(data.room);
      }
      return;
    }

    chessRef.current = new Chess();
    setFen(chessRef.current.fen());
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastMove(null);
    setPendingPromotion(null);
    setIsAiThinking(false);
    setIsGameOver(false);
    setStatusMessage(
      resolvedMode === '1p'
        ? 'Lượt của bạn (Quân Trắng)'
        : resolvedMode === '2p'
          ? 'Lượt Quân Trắng'
          : 'Tạo phòng mới hoặc nhập mã 4 số để bắt đầu'
    );
  };

  const handleUndo = () => {
    if (isAiThinking || isGameOver) return;
    const chess = chessRef.current;
    const stepsBack = gameMode === '1p' ? 2 : 1;
    if (chess.history().length < stepsBack) return;
    for (let i = 0; i < stepsBack; i++) {
      chess.undo();
    }
    setFen(chess.fen());
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastMove(null);
    evaluateGameState(chess, currentScore, gameMode);
  };

  // Recompute board matrix from current FEN
  const boardView = new Chess(fen).board();
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const isFlipped =
    gameMode === 'online' &&
    room !== null &&
    ((room.hostId === currentUserId && room.hostColor === 'secondary') ||
      (room.guestId === currentUserId && room.hostColor === 'primary'));

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-4">
      {/* Mode, Difficulty & Controls bar */}
      <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => handleNewGame(difficulty, '1p')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${gameMode === '1p'
                ? 'bg-violet-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
                }`}
            >
              Chơi với máy
            </button>
            <button
              type="button"
              onClick={() => void handleNewGame(difficulty, '2p')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${gameMode === '2p'
                ? 'bg-violet-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
                }`}
            >
              2 người (1 máy)
            </button>
            <button
              type="button"
              onClick={() => void handleNewGame(difficulty, 'online')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${gameMode === 'online'
                ? 'bg-violet-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
                }`}
            >
              Tạo / Vào phòng
            </button>
          </div>

          {gameMode === '1p' &&
            (Object.keys(DIFFICULTIES) as ChessDifficulty[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => void handleNewGame(key, '1p')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${difficulty === key
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
              >
                {DIFFICULTIES[key].label}
              </button>
            ))}
        </div>

        <div className="flex items-center gap-2">
          {gameMode !== 'online' && (
            <button
              type="button"
              onClick={handleUndo}
              disabled={isAiThinking || isGameOver}
              className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Hoàn tác
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleNewGame()}
            className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Ván mới
          </button>
        </div>
      </div>

      {gameMode === 'online' && (
        <RoomPanel
          gameType="chess"
          currentUserId={currentUserId}
          room={room}
          onRoomChange={(nextRoom) => {
            if (!nextRoom) {
              setRoom(null);
              void handleNewGame(difficulty, 'online');
            } else {
              applyRoomSnapshot(nextRoom);
            }
          }}
        />
      )}

      {/* Status Banner */}
      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-center text-sm font-medium text-slate-200">
        {isGameOver ? 'Trận đấu đã kết thúc' : statusMessage}
      </div>

      {/* Chess Board */}
      <div className="relative w-full max-w-[540px] aspect-square overflow-hidden rounded-xl border-2 border-slate-700 shadow-2xl select-none touch-none">
        <img
          src="/chess-pack/board.png"
          alt="Bàn cờ vua"
          className="h-full w-full object-cover pointer-events-none"
        />

        <div className="absolute inset-0 grid grid-cols-8 grid-rows-8">
          {Array.from({ length: 8 }, (_, displayRowIdx) =>
            Array.from({ length: 8 }, (_, displayColIdx) => {
              const rowIdx = isFlipped ? 7 - displayRowIdx : displayRowIdx;
              const colIdx = isFlipped ? 7 - displayColIdx : displayColIdx;
              const cell = boardView[rowIdx][colIdx];
              const square = `${files[colIdx]}${8 - rowIdx}` as Square;
              const isSelected = selectedSquare === square;
              const isLegalTarget = legalTargets.includes(square);
              const isLastMove =
                lastMove?.from === square || lastMove?.to === square;

              return (
                <button
                  key={square}
                  type="button"
                  onClick={() => handleSquareClick(square)}
                  aria-label={`Ô ${square}`}
                  className={`relative flex items-center justify-center p-1 transition ${isSelected
                    ? 'bg-sky-400/45 ring-2 ring-inset ring-sky-300'
                    : isLastMove
                      ? 'bg-amber-400/30'
                      : 'hover:bg-white/10'
                    }`}
                >
                  {cell && (
                    <img
                      src={getPieceImageSrc(cell.type, cell.color)}
                      alt={`${cell.color}${cell.type}`}
                      className="h-[84%] w-[84%] scale-150 object-contain drop-shadow pointer-events-none"
                    />
                  )}

                  {isLegalTarget && !cell && (
                    <span className="h-3.5 w-3.5 rounded-full bg-emerald-400/80 shadow" />
                  )}

                  {isLegalTarget && cell && (
                    <span className="absolute inset-1 rounded-full border-4 border-rose-500/85 pointer-events-none" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Game Over Overlay on Board */}
        {isGameOver && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-lg font-bold text-amber-300">
                {statusMessage}
              </p>
              <button
                type="button"
                onClick={() => void handleNewGame()}
                className="mt-4 cursor-pointer rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                Chơi ván mới
              </button>
            </div>
          </div>
        )}

        {/* Pawn Promotion Modal */}
        {pendingPromotion && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs">
            <div className="rounded-2xl border border-slate-700 bg-slate-900 p-5 text-center shadow-2xl">
              <p className="mb-3 text-sm font-semibold text-white">
                Chọn quân phong cấp
              </p>
              <div className="flex items-center gap-3">
                {(['q', 'r', 'b', 'n'] as const).map((promo) => (
                  <button
                    key={promo}
                    type="button"
                    onClick={() =>
                      executePlayerMove(
                        pendingPromotion.from,
                        pendingPromotion.to,
                        promo
                      )
                    }
                    className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 p-2.5 transition hover:border-sky-400 hover:bg-slate-700"
                  >
                    <img
                      src={getPieceImageSrc(promo, 'w')}
                      alt={promo}
                      className="h-10 w-10 object-contain"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
