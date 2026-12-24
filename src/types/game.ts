export type GameId =
  | 'snake'
  | 'flappy'
  | 'dino'
  | 'chess'
  | 'xiangqi'
  | 'tienlen'
  | 'quickchess'
  | 'anmay';

export interface UserScores {
  snake: number;
  flappy: number;
  dino: number;
  chess: number;
  xiangqi: number;
  tienlen: number;
  quickchess: number;
  anmay: number;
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
  {
    id: 'tienlen',
    title: 'Tiến Lên (4 người)',
    subtitle: 'Game Bài 52 Lá',
    description:
      'Đánh bài Tiến Lên Miền Nam với 3 đối thủ máy. Đánh hết 13 lá trên tay trước để chiến thắng!',
    controls: 'Chọn bài trên tay rồi bấm Đánh hoặc Bỏ lượt',
    badge: '🃏',
    accentColor: 'from-amber-500/20 to-rose-500/10 border-amber-500/40',
  },
  {
    id: 'quickchess',
    title: 'Cờ Nhanh 5×6',
    subtitle: 'Draft & Chiến Thuật',
    description:
      'Roll 8 quân ngẫu nhiên, chọn tối đa 5 quân (≤15đ) trong 45s, xếp đội hình 30s và giao chiến trên bàn 5×6!',
    controls: 'Chọn quân, đặt lên 2 hàng phe mình rồi đấu cờ',
    badge: '⚡',
    accentColor: 'from-cyan-500/20 to-blue-500/10 border-cyan-500/40',
  },
  {
    id: 'anmay',
    title: 'Bài Ăn Mày',
    subtitle: 'Đấu Trí 10 Lá',
    description:
      'Bộ 6 lá (4×10♦, 1×K♥, 1×A♠). Chia 3 lá mỗi bên, vòng khắc chế K > 10 > A > K. Luân phiên đổi phe K/A sau mỗi ván!',
    controls: 'Chọn 1 lá úp xuống trong 10 giây mỗi lượt',
    badge: '🎭',
    accentColor: 'from-fuchsia-500/20 to-amber-500/10 border-fuchsia-500/40',
  },
];
