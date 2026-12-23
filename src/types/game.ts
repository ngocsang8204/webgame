export type GameId = 'snake' | 'flappy' | 'dino' | 'chess' | 'xiangqi';

export interface UserScores {
  snake: number;
  flappy: number;
  dino: number;
  chess: number;
  xiangqi: number;
}

export interface PublicUser {
  id: string;
  username: string;
  scores: UserScores;
}

export interface GameMetadata {
  id: GameId;
  title: string;
  subtitle: string;
  description: string;
  controls: string;
  badge: string;
  accentColor: string;
}

export const GAME_CATALOG: GameMetadata[] = [
  {
    id: 'snake',
    title: 'Rắn Săn Mồi',
    subtitle: 'Classic Arcade',
    description:
      'Điều khiển chú rắn ăn mồi để dài ra và ghi điểm tối đa. Tránh đâm vào tường hoặc thân mình!',
    controls: 'Phím mũi tên hoặc W A S D',
    badge: '🐍',
    accentColor: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/40',
  },
  {
    id: 'flappy',
    title: 'Flappy Bird',
    subtitle: 'Tap & Fly',
    description:
      'Vỗ cánh bay qua các khe ống xanh liên tiếp. Chỉ một cú chạm nhẹ là kết thúc lượt chơi!',
    controls: 'Space, Mũi tên lên hoặc Click chuột',
    badge: '🐦',
    accentColor: 'from-amber-500/20 to-yellow-500/10 border-amber-500/40',
  },
  {
    id: 'dino',
    title: 'Khủng Long Chạy Bộ',
    subtitle: 'Endless Runner',
    description:
      'Chạy trốn trên sa mạc, nhảy qua xương rồng và né chim bay khi tốc độ ngày càng tăng.',
    controls: 'Space / W để nhảy, S / Mũi tên xuống để cúi',
    badge: '🦖',
    accentColor: 'from-sky-500/20 to-indigo-500/10 border-sky-500/40',
  },
  {
    id: 'chess',
    title: 'Cờ Vua',
    subtitle: '1 hoặc 2 người chơi',
    description:
      'Đấu trí cùng máy với 3 mức độ khó hoặc chơi 2 người trực tiếp trên cùng thiết bị.',
    controls: 'Chạm hoặc Click chọn quân cờ và ô muốn đi',
    badge: '♟️',
    accentColor: 'from-violet-500/20 to-fuchsia-500/10 border-violet-500/40',
  },
  {
    id: 'xiangqi',
    title: 'Cờ Tướng',
    subtitle: '1 hoặc 2 người chơi',
    description:
      'Cờ tướng truyền thống với chế độ đấu với máy (3 mức độ) và chế độ 2 người chơi.',
    controls: 'Chạm hoặc Click chọn quân cờ và điểm muốn đi',
    badge: '🏮',
    accentColor: 'from-rose-500/20 to-orange-500/10 border-rose-500/40',
  },
];
