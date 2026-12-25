'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import AuthScreen from '@/components/AuthScreen';
import GameGrid from '@/components/GameGrid';
import MobileControls from '@/components/MobileControls';
import ChessGame from '@/components/ChessGame';
import XiangqiGame from '@/components/XiangqiGame';
import TienLenGame from '@/components/TienLenGame';
import QuickChessGame from '@/components/QuickChessGame';
import AnMayGame from '@/components/AnMayGame';
import ShogiGame from '@/components/ShogiGame';
import MinesweeperGame from '@/components/MinesweeperGame';
import SudokuGame from '@/components/SudokuGame';
import NonogramGame from '@/components/NonogramGame';
import BauCuaGame from '@/components/BauCuaGame';
import CaroGame from '@/components/CaroGame';
import CheckersGame from '@/components/CheckersGame';
import OAnQuanGame from '@/components/OAnQuanGame';
import DoraemonPetGame from '@/components/DoraemonPetGame';
import TamagotchiGame from '@/components/TamagotchiGame';
import ChessVariantGame from '@/components/ChessVariantGame';
import CoGanhGame from '@/components/CoGanhGame';
import CaNguaGame from '@/components/CaNguaGame';
import SnakesLaddersGame from '@/components/SnakesLaddersGame';
import BattleshipGame from '@/components/BattleshipGame';
import {
  GAME_CATALOG,
  type GameId,
  type PublicUser,
  type UserScores,
} from '@/types/game';
import type { GameOverPayload, InputAction } from '@/game/EventBus';

const PhaserGame = dynamic(() => import('@/components/PhaserGame'), {
  ssr: false,
  loading: () => (
    <div className="flex w-full max-w-[800px] aspect-[4/3] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-400">
      Đang tải trò chơi...
    </div>
  ),
});

const DungeonGame = dynamic(() => import('@/components/DungeonGame'), {
  ssr: false,
  loading: () => (
    <div className="flex w-full max-w-[800px] aspect-[800/544] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-400">
      Đang tải Hầm Ngục...
    </div>
  ),
});

export default function Home() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [storageMode, setStorageMode] = useState<'mongodb' | 'local-json'>(
    'local-json'
  );
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [selectedGame, setSelectedGame] = useState<GameId | null>(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then(
        (data: {
          user?: PublicUser | null;
          storageMode?: 'mongodb' | 'local-json';
        }) => {
          if (!active) return;
          setUser(data.user ?? null);
          if (data.storageMode) setStorageMode(data.storageMode);
        }
      )
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoadingAuth(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const saveScore = useCallback(async (gameId: GameId, finalScore: number) => {
    try {
      const res = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, score: finalScore }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { scores?: UserScores };
      if (data.scores) {
        setUser((prev) => (prev ? { ...prev, scores: data.scores! } : prev));
      }
    } catch {
      // Ignore transient network errors on score save
    }
  }, []);

  const isPhaserGame =
    selectedGame === 'snake' ||
    selectedGame === 'flappy' ||
    selectedGame === 'dino';

  useEffect(() => {
    if (!selectedGame || !isPhaserGame) {
      return;
    }

    let isMounted = true;
    let cleanup: (() => void) | undefined;

    import('@/game/EventBus').then(({ EventBus, GAME_EVENTS }) => {
      if (!isMounted) return;

      const handleScoreUpdated = (newScore: number) => {
        setScore(newScore);
      };

      const handleGameOver = (payload: GameOverPayload) => {
        if (isMounted) {
          void saveScore(payload.gameId, payload.score);
        }
      };

      EventBus.on(GAME_EVENTS.SCORE_UPDATED, handleScoreUpdated);
      EventBus.on(GAME_EVENTS.GAME_OVER, handleGameOver);

      cleanup = () => {
        EventBus.off(GAME_EVENTS.SCORE_UPDATED, handleScoreUpdated);
        EventBus.off(GAME_EVENTS.GAME_OVER, handleGameOver);
      };
    });

    return () => {
      isMounted = false;
      cleanup?.();
    };
  }, [selectedGame, saveScore]);

  const handleReset = async () => {
    const { EventBus, GAME_EVENTS } = await import('@/game/EventBus');
    EventBus.emit(GAME_EVENTS.RESET_GAME);
  };

  const handleVirtualAction = async (action: InputAction) => {
    const { EventBus, GAME_EVENTS } = await import('@/game/EventBus');
    EventBus.emit(GAME_EVENTS.INPUT_ACTION, action);
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setSelectedGame(null);
    setUser(null);
    setScore(0);
  };

  if (isLoadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        storageMode={storageMode}
        onAuthenticated={(loggedInUser) => setUser(loggedInUser)}
      />
    );
  }

  if (!selectedGame) {
    return (
      <GameGrid
        user={user}
        onSelectGame={(gameId) => {
          setScore(0);
          setSelectedGame(gameId);
        }}
        onLogout={handleLogout}
      />
    );
  }

  const currentGameMeta = GAME_CATALOG.find((g) => g.id === selectedGame)!;
  const bestScore = Math.max(user.scores[selectedGame] ?? 0, score);
  const isCustomReactGame =
    selectedGame !== 'snake' &&
    selectedGame !== 'flappy' &&
    selectedGame !== 'dino';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 p-4 text-slate-100">
      <header className="flex w-full max-w-[800px] flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-5 py-3 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedGame(null);
              setScore(0);
            }}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            ← Chọn game
          </button>
          <div>
            <h1 className="text-base font-bold text-white">
              {currentGameMeta.badge} {currentGameMeta.title}
            </h1>
            <p className="text-xs text-slate-400">{currentGameMeta.controls}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-slate-800 px-3.5 py-1.5 text-right">
            <span className="block text-[10px] uppercase tracking-wider text-slate-400">
              Điểm
            </span>
            <span className="font-mono text-lg font-bold text-amber-400">
              {score}
            </span>
          </div>

          <div className="rounded-lg bg-slate-800 px-3.5 py-1.5 text-right">
            <span className="block text-[10px] uppercase tracking-wider text-slate-400">
              Kỷ lục
            </span>
            <span className="font-mono text-lg font-bold text-emerald-400">
              {bestScore}
            </span>
          </div>

          {!isCustomReactGame && (
            <button
              type="button"
              onClick={handleReset}
              className="cursor-pointer rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 active:scale-95"
            >
              Chơi lại
            </button>
          )}
        </div>
      </header>

      {selectedGame === 'chess' ? (
        <ChessGame
          currentUserId={user.id}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('chess', finalScore)}
        />
      ) : selectedGame === 'xiangqi' ? (
        <XiangqiGame
          currentUserId={user.id}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('xiangqi', finalScore)}
        />
      ) : selectedGame === 'tienlen' ? (
        <TienLenGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('tienlen', finalScore)}
        />
      ) : selectedGame === 'quickchess' ? (
        <QuickChessGame
          currentUserId={user.id}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore('quickchess', finalScore)
          }
        />
      ) : selectedGame === 'anmay' ? (
        <AnMayGame
          currentUserId={user.id}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('anmay', finalScore)}
        />
      ) : selectedGame === 'shogi' ? (
        <ShogiGame
          currentUserId={user.id}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('shogi', finalScore)}
        />
      ) : selectedGame === 'minesweeper' ? (
        <MinesweeperGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore('minesweeper', finalScore)
          }
        />
      ) : selectedGame === 'sudoku' ? (
        <SudokuGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('sudoku', finalScore)}
        />
      ) : selectedGame === 'nonogram' ? (
        <NonogramGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore('nonogram', finalScore)
          }
        />
      ) : selectedGame === 'baucua' ? (
        <BauCuaGame
          currentUserId={user.id}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('baucua', finalScore)}
        />
      ) : selectedGame === 'caro' ? (
        <CaroGame
          currentUserId={user.id}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('caro', finalScore)}
        />
      ) : selectedGame === 'checkers' ? (
        <CheckersGame
          currentUserId={user.id}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore('checkers', finalScore)
          }
        />
      ) : selectedGame === 'oanquan' ? (
        <OAnQuanGame
          currentUserId={user.id}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('oanquan', finalScore)}
        />
      ) : selectedGame === 'doraemon' ? (
        <DoraemonPetGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore('doraemon', finalScore)
          }
        />
      ) : selectedGame === 'tamagotchi' ? (
        <TamagotchiGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore('tamagotchi', finalScore)
          }
        />
      ) : selectedGame === 'dungeon' ? (
        <DungeonGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore('dungeon', finalScore)
          }
        />
      ) : selectedGame === 'chess_extinction' ||
        selectedGame === 'chess_atomic' ||
        selectedGame === 'chess_3check' ||
        selectedGame === 'chess_setup' ? (
        <ChessVariantGame
          key={selectedGame}
          variant={selectedGame}
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore(selectedGame, finalScore)
          }
        />
      ) : selectedGame === 'coganh' ? (
        <CoGanhGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('coganh', finalScore)}
        />
      ) : selectedGame === 'cangua' ? (
        <CaNguaGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) => void saveScore('cangua', finalScore)}
        />
      ) : selectedGame === 'snakes_ladders' ? (
        <SnakesLaddersGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore('snakes_ladders', finalScore)
          }
        />
      ) : selectedGame === 'battleship' ? (
        <BattleshipGame
          currentScore={score}
          onScoreChange={setScore}
          onGameFinished={(finalScore) =>
            void saveScore('battleship', finalScore)
          }
        />
      ) : (
        <>
          <PhaserGame key={selectedGame} gameId={selectedGame} />

          <div className="w-full max-w-[800px] md:hidden">
            <MobileControls
              gameId={selectedGame}
              onAction={handleVirtualAction}
            />
          </div>
        </>
      )}
    </main>
  );
}
