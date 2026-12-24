export type Suit = 's' | 'c' | 'd' | 'h';

export interface Card {
  rank: number; // 3..15 (11=J, 12=Q, 13=K, 14=A, 15=2)
  suit: Suit;
  id: string;
}

export type ComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'quad'
  | 'straight'
  | 'double_seq';

export interface Combo {
  type: ComboType;
  cards: Card[];
  highCard: Card;
}

const SUIT_ORDER: Record<Suit, number> = {
  s: 0, // Bích
  c: 1, // Chuồn
  d: 2, // Rô
  h: 3, // Cơ
};

export function compareCards(a: Card, b: Card): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
}

export function sortCards(cards: Card[]): Card[] {
  return [...cards].sort(compareCards);
}

export function getCardImagePath(card: Card): string {
  return `/cards/${card.suit}_${card.rank}.png`;
}

export function createShuffledDeck(): Card[] {
  const suits: Suit[] = ['s', 'c', 'd', 'h'];
  const deck: Card[] = [];

  for (const suit of suits) {
    for (let rank = 3; rank <= 15; rank++) {
      deck.push({ rank, suit, id: `${suit}_${rank}` });
    }
  }

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  return deck;
}

export function classifyCombo(rawCards: Card[]): Combo | null {
  if (rawCards.length === 0) return null;
  const cards = sortCards(rawCards);
  const n = cards.length;
  const highCard = cards[n - 1];

  if (n === 1) {
    return { type: 'single', cards, highCard };
  }

  const allSameRank = cards.every((c) => c.rank === cards[0].rank);
  if (allSameRank) {
    if (n === 2) return { type: 'pair', cards, highCard };
    if (n === 3) return { type: 'triple', cards, highCard };
    if (n === 4) return { type: 'quad', cards, highCard };
    return null;
  }

  // Straight: >= 3 consecutive ranks, no 2 (rank 15)
  if (n >= 3 && !cards.some((c) => c.rank === 15)) {
    let isStraight = true;
    for (let i = 1; i < n; i++) {
      if (cards[i].rank !== cards[i - 1].rank + 1) {
        isStraight = false;
        break;
      }
    }
    if (isStraight) {
      return { type: 'straight', cards, highCard };
    }
  }

  // Double sequence (Đôi thông): >= 6 cards, even length, consecutive pairs, no 2
  if (n >= 6 && n % 2 === 0 && !cards.some((c) => c.rank === 15)) {
    let isDoubleSeq = true;
    for (let i = 0; i < n; i += 2) {
      if (cards[i].rank !== cards[i + 1].rank) {
        isDoubleSeq = false;
        break;
      }
      if (i >= 2 && cards[i].rank !== cards[i - 2].rank + 1) {
        isDoubleSeq = false;
        break;
      }
    }
    if (isDoubleSeq) {
      return { type: 'double_seq', cards, highCard };
    }
  }

  return null;
}

export function canBeatCombo(play: Combo, table: Combo | null): boolean {
  if (!table) return true;

  // Special chops on 2s
  if (table.type === 'single' && table.highCard.rank === 15) {
    if (play.type === 'quad') return true;
    if (play.type === 'double_seq' && play.cards.length >= 6) return true;
  }

  if (table.type === 'pair' && table.highCard.rank === 15) {
    if (play.type === 'quad') return true;
    if (play.type === 'double_seq' && play.cards.length >= 8) return true;
  }

  if (table.type === 'double_seq' && table.cards.length === 6) {
    if (play.type === 'quad') return true;
    if (play.type === 'double_seq' && play.cards.length >= 8) return true;
  }

  if (play.type !== table.type) return false;
  if (play.cards.length !== table.cards.length) return false;

  return compareCards(play.highCard, table.highCard) > 0;
}

function generateAllCombos(hand: Card[]): Combo[] {
  const sorted = sortCards(hand);
  const combos: Combo[] = [];

  // Singles
  for (const c of sorted) {
    combos.push({ type: 'single', cards: [c], highCard: c });
  }

  // Group by rank
  const byRank = new Map<number, Card[]>();
  for (const c of sorted) {
    const list = byRank.get(c.rank) ?? [];
    list.push(c);
    byRank.set(c.rank, list);
  }

  for (const group of byRank.values()) {
    if (group.length >= 2) {
      combos.push({
        type: 'pair',
        cards: group.slice(0, 2),
        highCard: group[1],
      });
    }
    if (group.length >= 3) {
      combos.push({
        type: 'triple',
        cards: group.slice(0, 3),
        highCard: group[2],
      });
    }
    if (group.length === 4) {
      combos.push({
        type: 'quad',
        cards: group.slice(0, 4),
        highCard: group[3],
      });
    }
  }

  // Straights (length 3..7)
  const ranksNo2 = Array.from(byRank.keys())
    .filter((r) => r < 15)
    .sort((a, b) => a - b);

  for (let i = 0; i < ranksNo2.length; i++) {
    const seqCards: Card[] = [byRank.get(ranksNo2[i])![0]];
    for (let j = i + 1; j < ranksNo2.length; j++) {
      if (ranksNo2[j] !== ranksNo2[j - 1] + 1) break;
      seqCards.push(byRank.get(ranksNo2[j])![0]);
      if (seqCards.length >= 3) {
        const copy = [...seqCards];
        combos.push({
          type: 'straight',
          cards: copy,
          highCard: copy[copy.length - 1],
        });
      }
    }
  }

  // 3+ double sequences
  const pairRanks = ranksNo2.filter((r) => (byRank.get(r)?.length ?? 0) >= 2);
  for (let i = 0; i < pairRanks.length; i++) {
    const seq: Card[] = [...byRank.get(pairRanks[i])!.slice(0, 2)];
    for (let j = i + 1; j < pairRanks.length; j++) {
      if (pairRanks[j] !== pairRanks[j - 1] + 1) break;
      seq.push(...byRank.get(pairRanks[j])!.slice(0, 2));
      if (seq.length >= 6) {
        const copy = [...seq];
        combos.push({
          type: 'double_seq',
          cards: copy,
          highCard: copy[copy.length - 1],
        });
      }
    }
  }

  return combos;
}

export function findBotPlay(
  hand: Card[],
  table: Combo | null,
  mustInclude3S = false
): Combo | null {
  const all = generateAllCombos(hand);

  let candidates = all.filter((combo) => canBeatCombo(combo, table));
  if (mustInclude3S) {
    candidates = candidates.filter((combo) =>
      combo.cards.some((c) => c.id === 's_3')
    );
  }

  if (candidates.length === 0) return null;

  if (!table) {
    // When leading, prefer longer combos (straights/pairs) with lowest highCard
    candidates.sort((a, b) => {
      if (b.cards.length !== a.cards.length) {
        return b.cards.length - a.cards.length;
      }
      return compareCards(a.highCard, b.highCard);
    });
  } else {
    // When responding, play the smallest valid combo
    candidates.sort((a, b) => compareCards(a.highCard, b.highCard));
  }

  return candidates[0];
}
