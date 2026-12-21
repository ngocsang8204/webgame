export type GameId = 'snake' | 'flappy' | 'dino';

export interface UserScores {
  snake: number;
  flappy: number;
  dino: number;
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
];
