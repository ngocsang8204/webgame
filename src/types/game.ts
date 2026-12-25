export type GameId =
  | 'snake'
  | 'flappy'
  | 'dino'
  | 'chess'
  | 'xiangqi'
  | 'tienlen'
  | 'quickchess'
  | 'anmay'
  | 'shogi'
  | 'minesweeper'
  | 'sudoku'
  | 'nonogram'
  | 'baucua'
  | 'caro'
  | 'checkers'
  | 'oanquan'
  | 'doraemon'
  | 'tamagotchi'
  | 'dungeon'
  | 'chess_extinction'
  | 'chess_atomic'
  | 'chess_3check'
  | 'chess_setup'
  | 'coganh'
  | 'cangua'
  | 'snakes_ladders'
  | 'battleship';

export interface UserScores {
  snake: number;
  flappy: number;
  dino: number;
  chess: number;
  xiangqi: number;
  tienlen: number;
  quickchess: number;
  anmay: number;
  shogi: number;
  minesweeper: number;
  sudoku: number;
  nonogram: number;
  baucua: number;
  caro: number;
  checkers: number;
  oanquan: number;
  doraemon: number;
  tamagotchi: number;
  dungeon: number;
  chess_extinction: number;
  chess_atomic: number;
  chess_3check: number;
  chess_setup: number;
  coganh: number;
  cangua: number;
  snakes_ladders: number;
  battleship: number;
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
    subtitle: 'Đấu Trí 6 Lá',
    description:
      'Bộ 6 lá (4×10♦, 1×K♥, 1×A♠). Chia 3 lá mỗi bên, vòng khắc chế K > 10 > A > K. Luân phiên đổi phe K/A sau mỗi ván!',
    controls: 'Chọn 1 lá úp xuống trong 10 giây mỗi lượt',
    badge: '🎭',
    accentColor: 'from-fuchsia-500/20 to-amber-500/10 border-fuchsia-500/40',
  },
  {
    id: 'shogi',
    title: 'Cờ Shogi',
    subtitle: '1 hoặc 2 người chơi',
    description:
      'Cờ tướng Nhật Bản 9×9: ăn quân đối thủ có thể thả lại xuống bàn, phong cấp khi vào vùng địch.',
    controls: 'Chạm hoặc Click chọn quân / quân dự bị để đi hoặc thả',
    badge: '🏯',
    accentColor: 'from-amber-500/20 to-orange-500/10 border-amber-500/40',
  },
  {
    id: 'minesweeper',
    title: 'Gỡ Mìn',
    subtitle: 'Giải Đố Cổ Điển',
    description:
      'Mở hết các ô an toàn và cắm cờ đánh dấu mìn dựa vào các con số gợi ý xung quanh.',
    controls: 'Chạm để mở ô, bật chế độ Cắm cờ để đánh dấu mìn',
    badge: '💣',
    accentColor: 'from-slate-500/20 to-zinc-500/10 border-slate-500/40',
  },
  {
    id: 'sudoku',
    title: 'Sudoku',
    subtitle: 'Trí Tuệ 9×9',
    description:
      'Điền các số từ 1 đến 9 sao cho mỗi hàng, cột và vùng 3×3 không trùng lặp.',
    controls: 'Chọn ô trống và bấm số 1–9 để điền',
    badge: '🔢',
    accentColor: 'from-indigo-500/20 to-blue-500/10 border-indigo-500/40',
  },
  {
    id: 'nonogram',
    title: 'Nonogram',
    subtitle: 'Tranh Logic',
    description:
      'Tô các ô trên lưới dựa vào dãy số gợi ý theo hàng và cột để hoàn thành bức tranh.',
    controls: 'Chạm ô để tô hoặc đánh dấu X loại trừ',
    badge: '🧩',
    accentColor: 'from-teal-500/20 to-emerald-500/10 border-teal-500/40',
  },
  {
    id: 'baucua',
    title: 'Bầu Cua Tôm Cá',
    subtitle: 'Giải Trí Vui Nhộn',
    description:
      'Lắc 3 viên xúc xắc Bầu, Cua, Tôm, Cá, Gà, Nai để giải trí vui vẻ (không cá cược).',
    controls: 'Chọn linh vật yêu thích rồi bấm Lắc Bầu Cua',
    badge: '🎲',
    accentColor: 'from-red-500/20 to-amber-500/10 border-red-500/40',
  },
  {
    id: 'caro',
    title: 'Cờ Caro',
    subtitle: '1 hoặc 2 người chơi',
    description:
      'Đánh X/O trên bàn cờ 15×15. Ai xếp đủ 5 quân liên tiếp theo hàng ngang, dọc hoặc chéo sẽ thắng!',
    controls: 'Chạm hoặc Click vào ô trống để đánh X/O',
    badge: '⭕',
    accentColor: 'from-sky-500/20 to-cyan-500/10 border-sky-500/40',
  },
  {
    id: 'checkers',
    title: 'Cờ Checker',
    subtitle: '1 hoặc 2 người chơi',
    description:
      'Di chuyển chéo trên bàn 8×8, nhảy qua ăn quân đối thủ (ăn liên tiếp) và phong Vua ở cuối bàn.',
    controls: 'Chọn quân và ô chéo hợp lệ để di chuyển hoặc ăn quân',
    badge: '🔴',
    accentColor: 'from-rose-500/20 to-pink-500/10 border-rose-500/40',
  },
  {
    id: 'oanquan',
    title: 'Ô Ăn Quan',
    subtitle: 'Dân Gian Việt Nam',
    description:
      'Rải quân theo chiều kim đồng hồ hoặc ngược lại, ăn dân và ăn Quan để giành tổng điểm cao hơn!',
    controls: 'Chọn 1 ô dân bên mình và chọn hướng rải (Trái / Phải)',
    badge: '🪨',
    accentColor: 'from-lime-500/20 to-emerald-500/10 border-lime-500/40',
  },
  {
    id: 'doraemon',
    title: 'Nuôi Doraemon',
    subtitle: 'Thú Cưng Tương Tác',
    description:
      'Chăm sóc Doraemon tại phòng nhà Nobita: cho ăn bánh rán Dorayaki, chạm vào để xem phản ứng và nhấc bổng lên!',
    controls: 'Chạm để trêu, kéo để nhấc lên, bấm nút cho ăn bánh rán',
    badge: '🔔',
    accentColor: 'from-sky-400/25 to-blue-500/10 border-sky-400/40',
  },
  {
    id: 'tamagotchi',
    title: 'Thú Ảo Pixel',
    subtitle: 'Máy Chơi Game 1997',
    description:
      'Máy nuôi thú ảo màn hình LCD hoài cổ: cho ăn, vui chơi, dọn dẹp, tắt đèn ngủ và tiến hóa qua 3 cấp!',
    controls: 'Dùng nút A / B / C hoặc chạm trực tiếp trên màn hình LCD',
    badge: '👾',
    accentColor: 'from-lime-500/20 to-amber-500/10 border-lime-500/40',
  },
  {
    id: 'dungeon',
    title: 'Hầm Ngục 10 Tầng',
    subtitle: 'Roguelike Pixel',
    description:
      'Chọn 1 trong 4 Hero, vượt qua 10 tầng bản đồ tự động sinh, tiêu diệt quái và tìm cầu thang thoát hiểm!',
    controls: 'WASD / Phím mũi tên + Space (Xoay ngang trên điện thoại)',
    badge: '⚔️',
    accentColor: 'from-orange-500/20 to-red-500/10 border-orange-500/40',
  },
  {
    id: 'chess_extinction',
    title: 'Cờ Vua Ăn Hết Quân',
    subtitle: 'Biến Thể Cờ Vua',
    description:
      'Cách đi như cờ vua nhưng không có luật chiếu: phải ăn sạch toàn bộ quân đối phương (kể cả Vua) mới thắng!',
    controls: 'Chạm hoặc Click chọn quân và ô muốn đi',
    badge: '👑',
    accentColor: 'from-violet-500/20 to-purple-500/10 border-violet-500/40',
  },
  {
    id: 'chess_atomic',
    title: 'Cờ Vua Nổ (3×3)',
    subtitle: 'Biến Thể Cờ Vua',
    description:
      'Khi ăn một quân (khác Vua), vụ nổ lan rộng 8 ô xung quanh thành vùng 9 ô, tiêu diệt mọi quân trong phạm vi!',
    controls: 'Chạm hoặc Click chọn quân và ô muốn đi',
    badge: '💥',
    accentColor: 'from-rose-500/20 to-orange-500/10 border-rose-500/40',
  },
  {
    id: 'chess_3check',
    title: 'Cờ Vua 3 Chiếu',
    subtitle: 'Biến Thể Cờ Vua',
    description:
      'Luật như cờ vua bình thường, nhưng bên nào bị chiếu tướng đủ 3 lần sẽ bị xử thua ngay!',
    controls: 'Chạm hoặc Click chọn quân và ô muốn đi',
    badge: '⚡',
    accentColor: 'from-amber-500/20 to-yellow-500/10 border-amber-500/40',
  },
  {
    id: 'chess_setup',
    title: 'Cờ Vua Xếp Hàng Cuối',
    subtitle: 'Biến Thể Cờ Vua',
    description:
      'Trước khi đánh, bạn được tự do hoán đổi vị trí các quân ở hàng cuối của mình để tạo đội hình bất ngờ!',
    controls: 'Bấm 2 quân ở hàng cuối để đổi chỗ, xong bấm Sẵn sàng',
    badge: '♟️',
    accentColor: 'from-sky-500/20 to-indigo-500/10 border-sky-500/40',
  },
  {
    id: 'coganh',
    title: 'Cờ Gánh',
    subtitle: 'Dân Gian Việt Nam',
    description:
      'Bàn cờ 5×5 truyền thống: đi vào giữa 2 quân địch để Gánh hoặc Vây kín khiến quân địch đổi phe!',
    controls: 'Chọn quân mình rồi chạm giao điểm kề còn trống để đi',
    badge: '☯️',
    accentColor: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/40',
  },
  {
    id: 'cangua',
    title: 'Cờ Cá Ngựa',
    subtitle: '4 Chuồng Vui Nhộn',
    description:
      'Tung xúc xắc 1 hoặc 6 để xuất chuồng, chạy đua 56 ô, đá ngựa đối thủ và về chuồng đích!',
    controls: 'Bấm Tung xúc xắc rồi chọn chú ngựa muốn đi',
    badge: '🐴',
    accentColor: 'from-pink-500/20 to-rose-500/10 border-pink-500/40',
  },
  {
    id: 'snakes_ladders',
    title: 'Rắn và Thang',
    subtitle: 'Bàn Cờ 100 Ô',
    description:
      'Tung xúc xắc leo bảng 10×10: gặp thang trèo lên cao, gặp rắn tụt xuống! Chạm ô 100 trước để thắng.',
    controls: 'Bấm Tung xúc xắc để di chuyển',
    badge: '🪜',
    accentColor: 'from-lime-500/20 to-green-500/10 border-lime-500/40',
  },
  {
    id: 'battleship',
    title: 'Bắn Tàu',
    subtitle: 'Hải Chiến 8×8',
    description:
      'Sắp xếp hạm đội 4 chiến hạm và bắn phá tọa độ đối thủ để đánh chìm toàn bộ tàu địch!',
    controls: 'Chạm ô trên bản đồ địch để khai hỏa',
    badge: '🚢',
    accentColor: 'from-blue-500/20 to-cyan-500/10 border-blue-500/40',
  },
];
