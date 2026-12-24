'use client';

import { useEffect, useState } from 'react';

type PetStage = 'egg' | 'baby' | 'teen' | 'adult';
type PetAction = 'idle' | 'eat' | 'play' | 'sleep' | 'clean';

// 12x12 crisp pixel art matrices ('.' = transparent, '#' = dark pixel, 'o' = mid pixel)
const SPRITE_EGG_1 = [
  '....####....',
  '...#oooo#...',
  '..#oooooo#..',
  '.#oo####oo#.',
  '.#o#oooo#o#.',
  '.#o#oooo#o#.',
  '.#oo####oo#.',
  '.#oooooooo#.',
  '..#oooooo#..',
  '...######...',
];

const SPRITE_EGG_2 = [
  '....####....',
  '...#oooo#...',
  '..#oooooo#..',
  '.#oo####oo#.',
  '.#o#o##o#o#.',
  '.#o#oooo#o#.',
  '.#oo####oo#.',
  '..#oooooo#..',
  '...######...',
  '............',
];

const SPRITE_BABY_1 = [
  '............',
  '...######...',
  '..#oooooo#..',
  '.#oo#oo#oo#.',
  '.#oooooooo#.',
  '.#oo####oo#.',
  '..#oooooo#..',
  '..#o#..#o#..',
  '..##....##..',
  '............',
];

const SPRITE_BABY_2 = [
  '...######...',
  '..#oooooo#..',
  '.#oo#oo#oo#.',
  '.#oooooooo#.',
  '.#ooo##ooo#.',
  '..#oooooo#..',
  '.#o#....#o#.',
  '.##......##.',
  '............',
  '............',
];

const SPRITE_TEEN_1 = [
  '..##....##..',
  '.#oo####oo#.',
  '.#oooooooo#.',
  '.#o#oooo#o#.',
  '.#oooooooo#.',
  '..#oo##oo#..',
  '.#oooooooo#.',
  '.#o#oooo#o#.',
  '..##....##..',
  '............',
];

const SPRITE_TEEN_2 = [
  '..##....##..',
  '.#oo####oo#.',
  '.#oooooooo#.',
  '.#o##oo##o#.',
  '.#oooooooo#.',
  '.#ooo##ooo#.',
  '..#oooooo#..',
  '..#o#..#o#..',
  '..##....##..',
  '............',
];

const SPRITE_ADULT_1 = [
  '.##......##.',
  '#oo######oo#',
  '#oooooooooo#',
  '#o##oooo##o#',
  '#oooooooooo#',
  '#oo#oooo#oo#',
  '.#oo####oo#.',
  '.#o#oooo#o#.',
  '.##......##.',
  '............',
];

const SPRITE_ADULT_2 = [
  '.##......##.',
  '#oo######oo#',
  '#oooooooooo#',
  '#o#oooooo#o#',
  '#oooooooooo#',
  '#ooo####ooo#',
  '.#oooooooo#.',
  '#o#......#o#',
  '##........##',
  '............',
];

function PixelSprite({
  rows,
  className = '',
}: {
  rows: string[];
  className?: string;
}) {
  const height = rows.length;
  const width = rows[0]?.length ?? 12;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      className={className}
    >
      {rows.map((row, y) =>
        row.split('').map((ch, x) => {
          if (ch === '.') return null;
          return (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={1}
              height={1}
              fill={ch === '#' ? '#0f380f' : '#306230'}
            />
          );
        })
      )}
    </svg>
  );
}

interface TamagotchiGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function TamagotchiGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: TamagotchiGameProps) {
  const [stage, setStage] = useState<PetStage>('egg');
  const [action, setAction] = useState<PetAction>('idle');
  const [frame, setFrame] = useState<0 | 1>(0);
  const [exp, setExp] = useState(0);
  const [hunger, setHunger] = useState(80);
  const [happiness, setHappiness] = useState(80);
  const [energy, setEnergy] = useState(85);
  const [poopCount, setPoopCount] = useState(0);
  const [isSleeping, setIsSleeping] = useState(false);
  const [selectedMenu, setSelectedMenu] = useState(0);
  const [statusLog, setStatusLog] = useState('TRỨNG ĐANG ẤP...');

  const MENU_ITEMS = [
    { id: 'feed', label: 'ĂN', icon: '🍙' },
    { id: 'play', label: 'CHƠI', icon: '⚽' },
    { id: 'clean', label: 'DỌN', icon: '🧹' },
    { id: 'sleep', label: 'NGỦ', icon: '💤' },
  ] as const;

  // 2-frame pixel animation tick
  useEffect(() => {
    const t = setInterval(() => {
      setFrame((f) => (f === 0 ? 1 : 0));
    }, 550);
    return () => clearInterval(t);
  }, []);

  // Egg auto-hatch after 4s
  useEffect(() => {
    if (stage !== 'egg') return;
    const t = setTimeout(() => {
      setStage('baby');
      setStatusLog('TRỨNG ĐÃ NỞ! BÉ THÚ ẢO');
    }, 4000);
    return () => clearTimeout(t);
  }, [stage]);

  // Life simulation tick
  useEffect(() => {
    if (stage === 'egg') return;
    const t = setInterval(() => {
      if (isSleeping) {
        setEnergy((e) => Math.min(100, e + 6));
        setHunger((h) => Math.max(0, h - 1));
      } else {
        setHunger((h) => Math.max(0, h - 2));
        setHappiness((hp) => Math.max(0, hp - 1));
        setEnergy((e) => Math.max(0, e - 1));
        if (Math.random() < 0.22) {
          setPoopCount((p) => Math.min(3, p + 1));
        }
      }
    }, 5000);
    return () => clearInterval(t);
  }, [isSleeping, stage]);

  const addExpAndScore = (gainExp: number, gainPts: number) => {
    const nextExp = exp + gainExp;
    setExp(nextExp);

    if (stage === 'baby' && nextExp >= 40) {
      setStage('teen');
      setStatusLog('TIẾN HÓA THÀNH THÚ NHỎ!');
    } else if (stage === 'teen' && nextExp >= 100) {
      setStage('adult');
      setStatusLog('TIẾN HÓA CẤP CUỐI!');
    }

    const nextScore = currentScore + gainPts;
    onScoreChange(nextScore);
    onGameFinished(nextScore);
  };

  const runAction = (menuIdx: number) => {
    if (stage === 'egg') {
      setStage('baby');
      setStatusLog('TRỨNG ĐÃ NỞ!');
      return;
    }

    const item = MENU_ITEMS[menuIdx].id;
    if (item === 'sleep') {
      setIsSleeping((s) => {
        const next = !s;
        setAction(next ? 'sleep' : 'idle');
        setStatusLog(next ? 'ĐANG NGỦ... ZZZ' : 'ĐÃ THỨC DẬY!');
        return next;
      });
      return;
    }

    if (isSleeping) {
      setIsSleeping(false);
    }

    if (item === 'feed') {
      setAction('eat');
      setHunger((h) => Math.min(100, h + 25));
      setStatusLog('MĂM MĂM! +25 NO');
      addExpAndScore(10, 5);
    } else if (item === 'play') {
      if (energy < 15) {
        setStatusLog('MỆT RỒI! CẦN NGỦ');
        return;
      }
      setAction('play');
      setHappiness((hp) => Math.min(100, hp + 20));
      setEnergy((e) => Math.max(0, e - 10));
      setStatusLog('VUI QUÁ! +20 VUI');
      addExpAndScore(15, 8);
    } else if (item === 'clean') {
      setAction('clean');
      setPoopCount(0);
      setHappiness((hp) => Math.min(100, hp + 10));
      setStatusLog('SẠCH SẼ RỒI!');
      addExpAndScore(8, 5);
    }

    setTimeout(() => setAction('idle'), 1200);
  };

  const getSpriteRows = (): string[] => {
    if (stage === 'egg') return frame === 0 ? SPRITE_EGG_1 : SPRITE_EGG_2;
    if (stage === 'baby') return frame === 0 ? SPRITE_BABY_1 : SPRITE_BABY_2;
    if (stage === 'teen') return frame === 0 ? SPRITE_TEEN_1 : SPRITE_TEEN_2;
    return frame === 0 ? SPRITE_ADULT_1 : SPRITE_ADULT_2;
  };

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-4">
      {/* Handheld Retro Tamagotchi Device */}
      <div className="flex w-full max-w-[380px] flex-col items-center rounded-[44px] border-4 border-amber-300/40 bg-gradient-to-b from-amber-500 via-orange-500 to-rose-500 p-6 shadow-2xl select-none">
        <div className="mb-2 text-center font-mono text-xs font-extrabold tracking-widest text-amber-950 uppercase">
          PIXEL PET • 1997
        </div>

        {/* LCD Screen Bezel */}
        <div className="w-full rounded-2xl border-4 border-slate-800 bg-slate-900 p-3 shadow-inner">
          {/* Green Dot-Matrix LCD */}
          <div
            className={`relative flex h-60 w-full flex-col justify-between rounded-lg border-2 border-[#0f380f]/40 p-3 font-mono text-[#0f380f] transition-colors ${
              isSleeping ? 'bg-[#306230]' : 'bg-[#9bbc0f]'
            }`}
          >
            {/* Top Menu Icons */}
            <div className="grid grid-cols-4 gap-1 border-b border-[#0f380f]/30 pb-1.5 text-center text-[11px] font-bold">
              {MENU_ITEMS.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMenu(idx);
                    runAction(idx);
                  }}
                  className={`cursor-pointer rounded px-1 py-0.5 transition ${
                    selectedMenu === idx
                      ? 'bg-[#0f380f] text-[#9bbc0f]'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {m.icon} {m.label}
                </button>
              ))}
            </div>

            {/* Center Pixel Stage */}
            <div className="relative flex flex-1 items-center justify-center">
              <div
                className={`transition-transform duration-200 ${
                  action === 'play' || action === 'eat'
                    ? '-translate-y-2 scale-110'
                    : ''
                }`}
              >
                <PixelSprite rows={getSpriteRows()} className="h-24 w-24" />
              </div>

              {isSleeping && (
                <span className="absolute top-2 right-6 animate-pulse text-sm font-extrabold text-[#9bbc0f]">
                  Zzz...
                </span>
              )}

              {action === 'eat' && (
                <span className="absolute bottom-4 left-8 animate-bounce text-lg">
                  🍙
                </span>
              )}

              {/* Pixel Poops */}
              {poopCount > 0 && (
                <div className="absolute right-2 bottom-1 flex gap-1 text-sm">
                  {Array.from({ length: poopCount }, (_, i) => (
                    <span key={i}>💩</span>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom LCD Status */}
            <div className="border-t border-[#0f380f]/30 pt-1 text-[10px] font-bold">
              <div className="flex justify-between">
                <span>NO:{hunger}%</span>
                <span>VUI:{happiness}%</span>
                <span>NL:{energy}%</span>
              </div>
              <div className="mt-0.5 truncate text-center uppercase">
                {statusLog}
              </div>
            </div>
          </div>
        </div>

        {/* 3 Physical Handheld Buttons (A = Select, B = Confirm, C = Next) */}
        <div className="mt-5 flex items-center justify-center gap-6">
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              aria-label="Chọn mục trước"
              onClick={() =>
                setSelectedMenu(
                  (m) => (m - 1 + MENU_ITEMS.length) % MENU_ITEMS.length
                )
              }
              className="h-11 w-11 cursor-pointer rounded-full border-b-4 border-amber-900 bg-amber-200 font-mono text-sm font-black text-amber-950 shadow-md active:translate-y-0.5 active:border-b-0"
            >
              A
            </button>
            <span className="text-[10px] font-bold text-amber-950">CHỌN</span>
          </div>

          <div className="flex flex-col items-center gap-1 pt-3">
            <button
              type="button"
              aria-label="Thực hiện"
              onClick={() => runAction(selectedMenu)}
              className="h-12 w-12 cursor-pointer rounded-full border-b-4 border-amber-900 bg-amber-200 font-mono text-sm font-black text-amber-950 shadow-md active:translate-y-0.5 active:border-b-0"
            >
              B
            </button>
            <span className="text-[10px] font-bold text-amber-950">OK</span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              aria-label="Chọn mục sau"
              onClick={() =>
                setSelectedMenu((m) => (m + 1) % MENU_ITEMS.length)
              }
              className="h-11 w-11 cursor-pointer rounded-full border-b-4 border-amber-900 bg-amber-200 font-mono text-sm font-black text-amber-950 shadow-md active:translate-y-0.5 active:border-b-0"
            >
              C
            </button>
            <span className="text-[10px] font-bold text-amber-950">TIẾP</span>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-slate-400">
        Dùng nút <strong>A / C</strong> để chuyển chức năng, <strong>B</strong>{' '}
        để thực hiện (hoặc bấm trực tiếp trên màn hình LCD). Chăm sóc để thú
        cưng tiến hóa qua 3 cấp!
      </p>
    </div>
  );
}
