'use client';

import { GAME_CATALOG, type GameId, type PublicUser } from '@/types/game';

interface GameGridProps {
  user: PublicUser;
  onSelectGame: (gameId: GameId) => void;
  onLogout: () => void;
}

export default function GameGrid({
  user,
  onSelectGame,
  onLogout,
}: GameGridProps) {
  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 px-6 py-4 shadow-lg">
          <div>
            <h1 className="text-xl font-bold text-white">
              Xin chào,{' '}
              <span className="text-sky-400">{user.username}</span>
            </h1>
            <p className="text-sm text-slate-400">
              Chọn một trò chơi bên dưới để bắt đầu lập kỷ lục mới
            </p>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700"
          >
            Đăng xuất
          </button>
        </header>

        <section className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {GAME_CATALOG.map((game) => {
            const bestScore = user.scores[game.id] ?? 0;

            return (
              <article
                key={game.id}
                className={`flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-6 shadow-xl transition hover:-translate-y-1 ${game.accentColor}`}
              >
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900/80 text-2xl shadow-inner">
                      {game.badge}
                    </span>
                    <div className="rounded-lg bg-slate-900/80 px-3 py-1.5 text-right">
                      <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                        Kỷ lục
                      </span>
                      <span className="font-mono text-base font-bold text-amber-400">
                        {bestScore}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {game.subtitle}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    {game.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {game.description}
                  </p>
                </div>

                <div className="mt-6 space-y-3 border-t border-white/10 pt-4">
                  <p className="text-xs text-slate-400">
                    Điều khiển:{' '}
                    <span className="text-slate-200">{game.controls}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectGame(game.id)}
                    className="w-full cursor-pointer rounded-xl bg-white/95 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-white active:scale-[0.98]"
                  >
                    Chơi ngay
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </div>
  );
}
