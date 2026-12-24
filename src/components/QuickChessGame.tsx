'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import RoomPanel from '@/components/RoomPanel';
import type { GameRoom, RoomStatus, RoomWinner } from '@/lib/rooms';
import {
  applyQCMove,
  autoPickDraft,
  autoPlacePieces,
  cloneQCBoard,
  createEmptyQCBoard,
  findBestQCMove,
  getQCLegalMoves,
  getQCLegalMovesForSquare,
  isQCInsufficientMaterial,
  isQCKingInCheck,
  QC_DRAFT_SECONDS,
  QC_MAX_PIECES,
  QC_MAX_POINTS,
  QC_PIECE_NAMES,
  QC_PLACE_SECONDS,
  rollEightPieces,
  type QCBoard,
  type QCColor,
  type QCMove,
  type QCPieceType,
  type QCPromotionType,
  type QCRolledPiece,
} from '@/lib/quickchess';

export type QuickChessMode = '1p' | '2p' | 'online';
type Phase =
  | 'mode_select'
  | 'rolling'
  | 'w_draft'
  | 'w_place'
  | 'b_draft'
  | 'b_place'
  | 'playing'
  | 'ended';

const PIECE_FILE_MAP: Record<QCPieceType, string> = {
  p: 'pawn',
  r: 'rook',
  n: 'knight',
  b: 'bishop',
  q: 'queen',
  k: 'king',
};

function getPieceSrc(type: QCPieceType, color: QCColor): string {
  const c = color === 'w' ? 'white' : 'black';
  return `/chess-pack/chess-${PIECE_FILE_MAP[type]}-${c}.png`;
}

interface QuickChessGameProps {
  currentUserId: string;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function QuickChessGame({
  currentUserId,
  currentScore,
  onScoreChange,
  onGameFinished,
}: QuickChessGameProps) {
  const [gameMode, setGameMode] = useState<QuickChessMode>('1p');
  const [phase, setPhase] = useState<Phase>('mode_select');
  const [board, setBoard] = useState<QCBoard>(() => createEmptyQCBoard());
  const [turn, setTurn] = useState<QCColor>('w');
  const [lastMove, setLastMove] = useState<QCMove | null>(null);
  const [rollingSeconds, setRollingSeconds] = useState<number>(3);
  const rollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [wRolled, setWRolled] = useState<QCRolledPiece[]>(() =>
    rollEightPieces('w')
  );
  const [bRolled, setBRolled] = useState<QCRolledPiece[]>(() =>
    rollEightPieces('b')
  );
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [unplacedTray, setUnplacedTray] = useState<
    { id: string; type: QCPieceType }[]
  >([]);
  const [selectedTrayId, setSelectedTrayId] = useState<string | null>(null);

  const [selectedSq, setSelectedSq] = useState<{ r: number; c: number } | null>(
    null
  );
  const [legalMoves, setLegalMoves] = useState<QCMove[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{
    fromR: number;
    fromC: number;
    toR: number;
    toC: number;
  } | null>(null);

  const [secondsLeft, setSecondsLeft] = useState<number>(QC_DRAFT_SECONDS);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Chọn chế độ chơi để bắt đầu'
  );
  const [isComputerThinking, setIsComputerThinking] = useState(false);
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const computerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current) clearTimeout(rollTimerRef.current);
      if (computerTimerRef.current) clearTimeout(computerTimerRef.current);
    };
  }, []);

  const myOnlineRole: 'host' | 'guest' | null =
    gameMode === 'online' && room
      ? room.hostId === currentUserId
        ? 'host'
        : 'guest'
      : null;

  const myOnlineColor: QCColor | null =
    myOnlineRole && room
      ? (myOnlineRole === 'host' && room.hostColor === 'primary') ||
        (myOnlineRole === 'guest' && room.hostColor === 'secondary')
        ? 'w'
        : 'b'
      : null;

  const isFlipped =
    gameMode === 'online' && myOnlineColor === 'b';

  const applyRoomSnapshot = useCallback(
    (nextRoom: GameRoom) => {
      setRoom(nextRoom);
      try {
        const parsed = JSON.parse(nextRoom.state) as {
          phase: Phase;
          board: QCBoard;
          turn: QCColor;
          lastMove: QCMove | null;
          wRolled: QCRolledPiece[];
          bRolled: QCRolledPiece[];
        };

        setPhase(parsed.phase);
        setBoard(parsed.board);
        setTurn(parsed.turn);
        setLastMove(parsed.lastMove);
        setWRolled(parsed.wRolled);
        setBRolled(parsed.bRolled);
        setSelectedSq(null);
        setLegalMoves([]);
        setPendingPromotion(null);

        const role = nextRoom.hostId === currentUserId ? 'host' : 'guest';
        const myCol: QCColor =
          (role === 'host' && nextRoom.hostColor === 'primary') ||
          (role === 'guest' && nextRoom.hostColor === 'secondary')
            ? 'w'
            : 'b';

        if (nextRoom.status === 'waiting') {
          setStatusMessage(
            `Mã phòng ${nextRoom.code} — Đang chờ đối thủ vào phòng...`
          );
          return;
        }

        if (nextRoom.status === 'finished') {
          setPhase('ended');
          if (nextRoom.winner === 'draw') {
            setStatusMessage('Hòa cờ!');
          } else if (nextRoom.winner === role) {
            setStatusMessage('Chiếu hết! Bạn đã thắng (+40 điểm)');
          } else {
            setStatusMessage('Chiếu hết! Đối thủ đã thắng.');
          }
          return;
        }

        if (parsed.phase === 'w_draft') {
          setPickedIds([]);
          setSecondsLeft(QC_DRAFT_SECONDS);
          setStatusMessage(
            myCol === 'w'
              ? 'Quân Trắng: Chọn tối đa 5 quân (≤ 15đ) — 45s'
              : 'Đang chờ Quân Trắng chọn quân...'
          );
        } else if (parsed.phase === 'b_draft') {
          setPickedIds([]);
          setSecondsLeft(QC_DRAFT_SECONDS);
          setStatusMessage(
            myCol === 'b'
              ? 'Quân Đen: Chọn tối đa 5 quân (≤ 15đ) — 45s'
              : 'Đang chờ Quân Đen chọn quân...'
          );
        } else if (parsed.phase === 'playing') {
          const inCheck = isQCKingInCheck(parsed.board, parsed.turn);
          const turnLabel =
            parsed.turn === myCol
              ? 'Lượt của bạn'
              : 'Đang chờ đối thủ đi...';
          setStatusMessage(inCheck ? `Chiếu tướng! ${turnLabel}` : turnLabel);
        }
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
        // Ignore transient polling errors
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [applyRoomSnapshot, gameMode, room]);

  const activeSetupColor: QCColor | null =
    phase === 'w_draft' || phase === 'w_place'
      ? 'w'
      : phase === 'b_draft' || phase === 'b_place'
        ? 'b'
        : null;

  const isMySetupTurn =
    gameMode !== 'online' ||
    (room?.status === 'playing' && activeSetupColor === myOnlineColor);

  const confirmDraft = useCallback(() => {
    if (phase !== 'w_draft' && phase !== 'b_draft') return;
    const color: QCColor = phase === 'w_draft' ? 'w' : 'b';
    const rolled = color === 'w' ? wRolled : bRolled;

    let chosen = rolled.filter((r) => pickedIds.includes(r.id));
    if (chosen.length === 0) {
      chosen = autoPickDraft(rolled);
    }

    const tray: { id: string; type: QCPieceType }[] = [
      { id: `${color}-king`, type: 'k' },
      ...chosen.map((c) => ({ id: c.id, type: c.type })),
    ];

    setUnplacedTray(tray);
    setSelectedTrayId(tray[0].id);
    setPickedIds([]);
    setPhase(color === 'w' ? 'w_place' : 'b_place');
    setSecondsLeft(QC_PLACE_SECONDS);
    setStatusMessage(
      `Quân ${color === 'w' ? 'Trắng' : 'Đen'}: Đặt Vua + ${chosen.length} quân lên 2 hàng phe mình (30s)`
    );
  }, [bRolled, phase, pickedIds, wRolled]);

  const syncOnlineSetupComplete = useCallback(
    async (
      nextPhase: Phase,
      nextBoard: QCBoard,
      nextTurn: QCColor
    ) => {
      if (!room) return;
      setIsSyncing(true);
      try {
        const res = await fetch(`/api/rooms/${room.code}/move`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            state: JSON.stringify({
              phase: nextPhase,
              board: nextBoard,
              turn: nextTurn,
              lastMove: null,
              wRolled,
              bRolled,
            }),
            status: 'playing',
            winner: null,
          }),
        });
        const data = (await res.json()) as { room?: GameRoom };
        if (res.ok && data.room) {
          applyRoomSnapshot(data.room);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [applyRoomSnapshot, bRolled, room, wRolled]
  );

  const confirmPlacement = useCallback(() => {
    if (phase !== 'w_place' && phase !== 'b_place') return;
    const color: QCColor = phase === 'w_place' ? 'w' : 'b';

    let finalBoard = cloneQCBoard(board);
    if (unplacedTray.length > 0) {
      finalBoard = autoPlacePieces(
        finalBoard,
        color,
        unplacedTray.map((t) => t.type)
      );
      setBoard(finalBoard);
      setUnplacedTray([]);
      setSelectedTrayId(null);
    }

    if (color === 'w') {
      if (gameMode === '1p') {
        const aiPicked = autoPickDraft(bRolled);
        const aiBoard = autoPlacePieces(finalBoard, 'b', [
          'k',
          ...aiPicked.map((p) => p.type),
        ]);
        setBoard(aiBoard);
        setPhase('playing');
        setTurn('w');
        setStatusMessage('Trận đấu bắt đầu! Lượt của bạn (Quân Trắng)');
        return;
      }

      if (gameMode === 'online') {
        void syncOnlineSetupComplete('b_draft', finalBoard, 'w');
        return;
      }

      // 2p local
      setPhase('b_draft');
      setPickedIds([]);
      setSecondsLeft(QC_DRAFT_SECONDS);
      setStatusMessage('Quân Đen: Chọn tối đa 5 quân (≤ 15đ) trong 45 giây');
      return;
    }

    // Black placement complete -> start playing (White always goes first!)
    if (gameMode === 'online') {
      void syncOnlineSetupComplete('playing', finalBoard, 'w');
      return;
    }

    setPhase('playing');
    setTurn('w');
    setStatusMessage('Trận đấu bắt đầu! Lượt Quân Trắng');
  }, [
    bRolled,
    board,
    gameMode,
    phase,
    syncOnlineSetupComplete,
    unplacedTray,
  ]);

  // Countdown timer ONLY during Draft (45s) and Placement (30s); NO timer during playing!
  useEffect(() => {
    const isSetupPhase =
      phase === 'w_draft' ||
      phase === 'w_place' ||
      phase === 'b_draft' ||
      phase === 'b_place';

    if (!isSetupPhase || !isMySetupTurn) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isMySetupTurn, phase]);

  useEffect(() => {
    if (secondsLeft !== 0 || !isMySetupTurn) return;
    if (phase === 'w_draft' || phase === 'b_draft') {
      confirmDraft();
    } else if (phase === 'w_place' || phase === 'b_place') {
      confirmPlacement();
    }
  }, [confirmDraft, confirmPlacement, isMySetupTurn, phase, secondsLeft]);

  const evaluateAfterPlayMove = useCallback(
    (nextBoard: QCBoard, nextTurn: QCColor) => {
      const legal = getQCLegalMoves(nextBoard, nextTurn);
      if (legal.length === 0) {
        setPhase('ended');
        if (isQCKingInCheck(nextBoard, nextTurn)) {
          const winnerColor: QCColor = nextTurn === 'w' ? 'b' : 'w';
          if (gameMode === '1p') {
            if (winnerColor === 'w') {
              const nextScore = currentScore + 40;
              setStatusMessage('Chiếu hết! Bạn đã thắng (+40 điểm)');
              onScoreChange(nextScore);
              onGameFinished(nextScore);
            } else {
              setStatusMessage('Chiếu hết! Máy đã thắng.');
              onGameFinished(currentScore);
            }
          } else {
            setStatusMessage(
              winnerColor === 'w'
                ? 'Chiếu hết! Quân Trắng thắng!'
                : 'Chiếu hết! Quân Đen thắng!'
            );
          }
        } else {
          setStatusMessage('Hòa cờ (Stalemate - hết nước đi)!');
        }
        return true;
      }

      if (isQCInsufficientMaterial(nextBoard)) {
        setPhase('ended');
        setStatusMessage('Hòa cờ (không đủ quân chiếu hết)!');
        return true;
      }

      const inCheck = isQCKingInCheck(nextBoard, nextTurn);
      const turnText =
        gameMode === '1p'
          ? nextTurn === 'w'
            ? 'Lượt của bạn (Quân Trắng)'
            : 'Máy đang suy nghĩ...'
          : nextTurn === 'w'
            ? 'Lượt Quân Trắng'
            : 'Lượt Quân Đen';

      setStatusMessage(inCheck ? `Chiếu tướng! ${turnText}` : turnText);
      return false;
    },
    [currentScore, gameMode, onGameFinished, onScoreChange]
  );

  // Computer move in 1P mode
  useEffect(() => {
    if (gameMode !== '1p' || phase !== 'playing' || turn !== 'b') return;

    setIsComputerThinking(true);
    computerTimerRef.current = setTimeout(() => {
      const move = findBestQCMove(board, 'b', 2);
      if (!move) {
        setIsComputerThinking(false);
        evaluateAfterPlayMove(board, 'b');
        return;
      }
      const nextBoard = applyQCMove(board, move);
      setBoard(nextBoard);
      setLastMove(move);
      setTurn('w');
      setIsComputerThinking(false);
      evaluateAfterPlayMove(nextBoard, 'w');
    }, 650);

    return () => {
      if (computerTimerRef.current) clearTimeout(computerTimerRef.current);
    };
  }, [board, evaluateAfterPlayMove, gameMode, phase, turn]);

  const executePlayMove = async (move: QCMove) => {
    const nextBoard = applyQCMove(board, move);
    const nextTurn: QCColor = turn === 'w' ? 'b' : 'w';

    setBoard(nextBoard);
    setLastMove(move);
    setSelectedSq(null);
    setLegalMoves([]);
    setPendingPromotion(null);
    setTurn(nextTurn);

    if (gameMode === 'online' && room && myOnlineRole) {
      const oppLegal = getQCLegalMoves(nextBoard, nextTurn);
      let nextStatus: RoomStatus = 'playing';
      let winner: RoomWinner = null;

      if (oppLegal.length === 0) {
        nextStatus = 'finished';
        if (isQCKingInCheck(nextBoard, nextTurn)) {
          winner = myOnlineRole;
          const nextScore = currentScore + 40;
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        } else {
          winner = 'draw';
        }
      } else if (isQCInsufficientMaterial(nextBoard)) {
        nextStatus = 'finished';
        winner = 'draw';
      }

      setIsSyncing(true);
      try {
        const res = await fetch(`/api/rooms/${room.code}/move`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            state: JSON.stringify({
              phase: nextStatus === 'finished' ? 'ended' : 'playing',
              board: nextBoard,
              turn: nextTurn,
              lastMove: move,
              wRolled,
              bRolled,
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
        setIsSyncing(false);
      }
      return;
    }

    evaluateAfterPlayMove(nextBoard, nextTurn);
  };

  const handleSquareClick = (r: number, c: number) => {
    if (isComputerThinking || isSyncing || pendingPromotion) return;

    // Placement Phase
    if (phase === 'w_place' || phase === 'b_place') {
      if (!isMySetupTurn) return;
      const color: QCColor = phase === 'w_place' ? 'w' : 'b';
      const isOwnZone = color === 'w' ? r >= 4 : r <= 1;
      if (!isOwnZone) return;

      const existing = board[r][c];
      if (existing && existing.color === color) {
        // Pick piece back up to tray
        const nextBoard = cloneQCBoard(board);
        nextBoard[r][c] = null;
        const returnedId = `${color}-ret-${r}-${c}-${Date.now()}`;
        setBoard(nextBoard);
        setUnplacedTray((prev) => [
          ...prev,
          { id: returnedId, type: existing.type },
        ]);
        setSelectedTrayId(returnedId);
        return;
      }

      if (!existing && selectedTrayId) {
        const trayItem = unplacedTray.find((t) => t.id === selectedTrayId);
        if (!trayItem) return;
        const nextBoard = cloneQCBoard(board);
        nextBoard[r][c] = { type: trayItem.type, color };
        const remaining = unplacedTray.filter((t) => t.id !== selectedTrayId);
        setBoard(nextBoard);
        setUnplacedTray(remaining);
        setSelectedTrayId(remaining[0]?.id ?? null);
      }
      return;
    }

    // Playing Phase
    if (phase !== 'playing') return;
    if (gameMode === '1p' && turn !== 'w') return;
    if (gameMode === 'online') {
      if (!room || room.status !== 'playing') return;
      if (room.turn !== myOnlineRole || turn !== myOnlineColor) return;
    }

    if (selectedSq) {
      const matching = legalMoves.filter((m) => m.toR === r && m.toC === c);
      if (matching.length > 0) {
        if (matching.some((m) => m.promotion)) {
          setPendingPromotion({
            fromR: selectedSq.r,
            fromC: selectedSq.c,
            toR: r,
            toC: c,
          });
          return;
        }
        void executePlayMove(matching[0]);
        return;
      }
    }

    const piece = board[r][c];
    if (piece && piece.color === turn) {
      if (selectedSq && selectedSq.r === r && selectedSq.c === c) {
        setSelectedSq(null);
        setLegalMoves([]);
        return;
      }
      setSelectedSq({ r, c });
      setLegalMoves(getQCLegalMovesForSquare(board, r, c));
    } else {
      setSelectedSq(null);
      setLegalMoves([]);
    }
  };

  const beginWithRollDelay = useCallback(
    (targetPhase: Phase, targetMessage: string) => {
      if (rollTimerRef.current) clearTimeout(rollTimerRef.current);
      setPhase('rolling');
      setRollingSeconds(3);
      setStatusMessage('Đang chọn quân ngẫu nhiên...');

      const tick = (sec: number) => {
        if (sec <= 0) {
          setPhase(targetPhase);
          setSecondsLeft(QC_DRAFT_SECONDS);
          setStatusMessage(targetMessage);
          return;
        }
        setRollingSeconds(sec);
        rollTimerRef.current = setTimeout(() => tick(sec - 1), 1000);
      };

      rollTimerRef.current = setTimeout(() => tick(2), 1000);
    },
    []
  );

  const resetGame = async (
    nextMode: QuickChessMode = gameMode,
    forceLocal = false
  ) => {
    if (rollTimerRef.current) {
      clearTimeout(rollTimerRef.current);
      rollTimerRef.current = null;
    }
    if (computerTimerRef.current) {
      clearTimeout(computerTimerRef.current);
      computerTimerRef.current = null;
    }
    setGameMode(nextMode);

    if (nextMode !== 'online') {
      setRoom(null);
    } else if (!forceLocal && room && nextMode === gameMode) {
      const res = await fetch(`/api/rooms/${room.code}/reset`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = (await res.json()) as { room?: GameRoom };
        if (data.room) applyRoomSnapshot(data.room);
      }
      return;
    }

    setBoard(createEmptyQCBoard());
    setTurn('w');
    setLastMove(null);
    setWRolled(rollEightPieces('w'));
    setBRolled(rollEightPieces('b'));
    setPickedIds([]);
    setUnplacedTray([]);
    setSelectedTrayId(null);
    setSelectedSq(null);
    setLegalMoves([]);
    setPendingPromotion(null);
    setIsComputerThinking(false);
    setSecondsLeft(QC_DRAFT_SECONDS);

    if (nextMode === 'online') {
      setPhase('w_draft');
      setStatusMessage('Tạo phòng mới hoặc nhập mã 4 số để bắt đầu');
    } else {
      beginWithRollDelay(
        'w_draft',
        'Chọn tối đa 5 quân (≤ 15 điểm) trong 45 giây'
      );
    }
  };

  const currentRolled =
    phase === 'w_draft' ? wRolled : phase === 'b_draft' ? bRolled : [];
  const pickedItems = currentRolled.filter((r) => pickedIds.includes(r.id));
  const pickedPoints = pickedItems.reduce((sum, item) => sum + item.cost, 0);

  const toggleDraftPiece = (item: QCRolledPiece) => {
    if (!isMySetupTurn) return;
    if (pickedIds.includes(item.id)) {
      setPickedIds((prev) => prev.filter((id) => id !== item.id));
      return;
    }
    if (pickedIds.length >= QC_MAX_PIECES) return;
    if (pickedPoints + item.cost > QC_MAX_POINTS) return;
    setPickedIds((prev) => [...prev, item.id]);
  };

  if (phase === 'mode_select') {
    return (
      <div className="flex w-full max-w-[800px] flex-col items-center gap-4">
        <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/95 p-6 text-center shadow-2xl">
          <p className="text-3xl">⚡</p>
          <h2 className="mt-2 text-xl font-bold text-white">
            Chọn chế độ chơi Cờ Nhanh 5×6
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Sau khi chọn chế độ, hệ thống sẽ roll ngẫu nhiên 8 quân cờ cho bạn
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => void resetGame('1p', true)}
              className="cursor-pointer rounded-xl border border-cyan-500/40 bg-cyan-500/15 p-4 text-left transition hover:bg-cyan-500/25"
            >
              <div className="text-lg font-bold text-cyan-300">
                🤖 Chơi với máy
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Chọn quân 45s, xếp quân 30s rồi đấu trí cùng máy.
              </p>
            </button>

            <button
              type="button"
              onClick={() => void resetGame('2p', true)}
              className="cursor-pointer rounded-xl border border-amber-500/40 bg-amber-500/15 p-4 text-left transition hover:bg-amber-500/25"
            >
              <div className="text-lg font-bold text-amber-300">
                👥 1 máy 2 người
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Hai người lần lượt chọn quân, xếp đội hình và đấu trên 1 máy.
              </p>
            </button>

            <button
              type="button"
              onClick={() => void resetGame('online', true)}
              className="cursor-pointer rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-left transition hover:bg-emerald-500/25"
            >
              <div className="text-lg font-bold text-emerald-300">
                🔑 Tạo / Vào phòng
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Tạo mã 4 số để 2 tài khoản đấu nhau (đổi màu sau mỗi ván).
              </p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      {/* Mode Bar */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex rounded-lg bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => void resetGame('1p', true)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              gameMode === '1p'
                ? 'bg-cyan-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Chơi với máy
          </button>
          <button
            type="button"
            onClick={() => void resetGame('2p', true)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              gameMode === '2p'
                ? 'bg-cyan-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            2 người (1 máy)
          </button>
          <button
            type="button"
            onClick={() => void resetGame('online', true)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              gameMode === 'online'
                ? 'bg-cyan-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Tạo / Vào phòng
          </button>
        </div>

        <button
          type="button"
          onClick={() => void resetGame()}
          className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
        >
          Ván mới
        </button>
      </div>

      {gameMode === 'online' && (
        <RoomPanel
          gameType="quickchess"
          currentUserId={currentUserId}
          room={room}
          onRoomChange={(nextRoom) => {
            if (!nextRoom) {
              setRoom(null);
              void resetGame('online', true);
            } else {
              applyRoomSnapshot(nextRoom);
            }
          }}
        />
      )}

      {/* Status + Setup Timer Banner */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2.5">
        <span className="text-sm font-medium text-slate-100">
          {phase === 'ended' ? 'Trận đấu đã kết thúc' : statusMessage}
        </span>
        {activeSetupColor && isMySetupTurn && (
          <span className="rounded-lg bg-amber-500/20 px-3 py-1 font-mono text-sm font-bold text-amber-300">
            ⏱ {secondsLeft}s
          </span>
        )}
      </div>

      {/* 3-second Rolling Overlay Banner */}
      {phase === 'rolling' && (
        <div className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border border-cyan-500/40 bg-slate-900/95 p-8 text-center shadow-xl">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-cyan-400 border-t-transparent" />
          <p className="text-lg font-bold text-cyan-300">
            Đang chọn quân ngẫu nhiên...
          </p>
          <p className="font-mono text-sm text-slate-400">
            Bắt đầu sau {rollingSeconds}s
          </p>
        </div>
      )}

      {/* Draft Phase Panel (45s) */}
      {(phase === 'w_draft' || phase === 'b_draft') && isMySetupTurn && (
        <div className="w-full rounded-2xl border border-slate-700 bg-slate-900/95 p-4 shadow-xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-300">
              Đã chọn:{' '}
              <span className="font-bold text-cyan-400">
                {pickedIds.length}/{QC_MAX_PIECES} quân
              </span>{' '}
              • Tổng điểm:{' '}
              <span className="font-bold text-amber-400">
                {pickedPoints}/{QC_MAX_POINTS}đ
              </span>{' '}
              <span className="text-slate-400">(Vua có sẵn)</span>
            </div>
            <button
              type="button"
              onClick={confirmDraft}
              className="cursor-pointer rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Xong & Xếp quân →
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {currentRolled.map((item) => {
              const isPicked = pickedIds.includes(item.id);
              const color: QCColor = phase === 'w_draft' ? 'w' : 'b';
              const disabled =
                !isPicked &&
                (pickedIds.length >= QC_MAX_PIECES ||
                  pickedPoints + item.cost > QC_MAX_POINTS);

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleDraftPiece(item)}
                  className={`flex cursor-pointer flex-col items-center rounded-xl border p-2 transition ${
                    isPicked
                      ? 'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400'
                      : 'border-slate-700 bg-slate-800/80 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-35'
                  }`}
                >
                  <img
                    src={getPieceSrc(item.type, color)}
                    alt={item.type}
                    className="h-11 w-11 object-contain"
                  />
                  <span className="mt-1 text-[11px] font-semibold text-slate-200">
                    {QC_PIECE_NAMES[item.type]}
                  </span>
                  <span className="font-mono text-[10px] text-amber-400">
                    {item.cost}đ
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Placement Tray (30s) */}
      {(phase === 'w_place' || phase === 'b_place') && isMySetupTurn && (
        <div className="w-full rounded-2xl border border-slate-700 bg-slate-900/95 p-4 shadow-xl">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-300">
              Chọn quân bên dưới rồi bấm vào 2 hàng phe mình để đặt (bấm quân
              trên bàn để thu lại):
            </span>
            <button
              type="button"
              onClick={confirmPlacement}
              className="cursor-pointer rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Hoàn tất xếp quân
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {unplacedTray.length === 0 ? (
              <span className="text-xs text-emerald-400">
                Đã đặt hết quân! Bấm &quot;Hoàn tất xếp quân&quot; để tiếp tục.
              </span>
            ) : (
              unplacedTray.map((item) => {
                const color: QCColor = phase === 'w_place' ? 'w' : 'b';
                const active = selectedTrayId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedTrayId(item.id)}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400'
                        : 'border-slate-700 bg-slate-800 hover:border-slate-500'
                    }`}
                  >
                    <img
                      src={getPieceSrc(item.type, color)}
                      alt={item.type}
                      className="h-8 w-8 object-contain"
                    />
                    <span className="text-xs font-medium text-slate-200">
                      {QC_PIECE_NAMES[item.type]}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 5x6 Chess Board */}
      <div className="relative w-full max-w-[430px] aspect-[5/6] overflow-hidden rounded-xl border-2 border-slate-700 shadow-2xl select-none touch-none">
        <div className="grid h-full w-full grid-cols-5 grid-rows-6">
          {Array.from({ length: 6 }, (_, displayR) =>
            Array.from({ length: 5 }, (_, displayC) => {
              const r = isFlipped ? 5 - displayR : displayR;
              const c = isFlipped ? 4 - displayC : displayC;
              const piece = board[r][c];
              const isLight = (r + c) % 2 === 0;
              const isNeutral = r === 2 || r === 3;
              const isSelected = selectedSq?.r === r && selectedSq?.c === c;
              const isTarget = legalMoves.some(
                (m) => m.toR === r && m.toC === c
              );
              const isLast =
                (lastMove?.fromR === r && lastMove?.fromC === c) ||
                (lastMove?.toR === r && lastMove?.toC === c);

              const isBlockedInPlacement =
                (phase === 'w_place' && r < 4) ||
                (phase === 'b_place' && r > 1);
              const isPlacementDarkNeutral =
                (phase === 'w_place' || phase === 'b_place') && isNeutral;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  aria-label={`Hàng ${r + 1} Cột ${c + 1}`}
                  className={`relative flex items-center justify-center transition ${
                    isPlacementDarkNeutral
                      ? isLight
                        ? 'bg-slate-600/80'
                        : 'bg-slate-700/80'
                      : isLight
                        ? 'bg-[#efe6d5]'
                        : 'bg-[#9c7350]'
                  } ${
                    isSelected
                      ? 'ring-3 ring-inset ring-sky-400'
                      : isLast
                        ? 'ring-2 ring-inset ring-amber-400/80'
                        : ''
                  } ${
                    isBlockedInPlacement
                      ? 'opacity-50 cursor-not-allowed'
                      : 'cursor-pointer hover:brightness-105'
                  }`}
                >
                  {piece && (
                    <img
                      src={getPieceSrc(piece.type, piece.color)}
                      alt={`${piece.color}${piece.type}`}
                      className="h-[88%] w-[88%] scale-125 object-contain drop-shadow pointer-events-none"
                    />
                  )}

                  {isTarget && !piece && (
                    <span className="h-3.5 w-3.5 rounded-full bg-emerald-400/85 shadow pointer-events-none" />
                  )}

                  {isTarget && piece && (
                    <span className="absolute inset-1 rounded-full border-4 border-rose-500/85 pointer-events-none" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Game Over Overlay on Board */}
        {phase === 'ended' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-lg font-bold text-amber-300">
                {statusMessage}
              </p>
              <button
                type="button"
                onClick={() => void resetGame()}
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
                {(['q', 'r', 'b', 'n'] as QCPromotionType[]).map((promo) => (
                  <button
                    key={promo}
                    type="button"
                    onClick={() =>
                      void executePlayMove({
                        ...pendingPromotion,
                        promotion: promo,
                      })
                    }
                    className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 p-2.5 transition hover:border-sky-400 hover:bg-slate-700"
                  >
                    <img
                      src={getPieceSrc(promo, turn)}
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
