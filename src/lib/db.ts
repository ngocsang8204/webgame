import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose, { Schema, type Model } from 'mongoose';
import type { GameId, PublicUser, UserScores } from '@/types/game';

export interface StoredUser {
  id: string;
  username: string;
  passwordHash: string;
  scores: UserScores;
}

interface UserDocument extends mongoose.Document {
  username: string;
  passwordHash: string;
  scores: UserScores;
}

const UserSchema = new Schema<UserDocument>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: { type: String, required: true },
    scores: {
      snake: { type: Number, default: 0 },
      flappy: { type: Number, default: 0 },
      dino: { type: Number, default: 0 },
      chess: { type: Number, default: 0 },
      xiangqi: { type: Number, default: 0 },
      tienlen: { type: Number, default: 0 },
      quickchess: { type: Number, default: 0 },
      anmay: { type: Number, default: 0 },
      shogi: { type: Number, default: 0 },
      minesweeper: { type: Number, default: 0 },
      sudoku: { type: Number, default: 0 },
      nonogram: { type: Number, default: 0 },
      baucua: { type: Number, default: 0 },
      caro: { type: Number, default: 0 },
      checkers: { type: Number, default: 0 },
      oanquan: { type: Number, default: 0 },
      doraemon: { type: Number, default: 0 },
      tamagotchi: { type: Number, default: 0 },
      dungeon: { type: Number, default: 0 },
      chess_extinction: { type: Number, default: 0 },
      chess_atomic: { type: Number, default: 0 },
      chess_3check: { type: Number, default: 0 },
      chess_setup: { type: Number, default: 0 },
      coganh: { type: Number, default: 0 },
      cangua: { type: Number, default: 0 },
      snakes_ladders: { type: Number, default: 0 },
      battleship: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

const UserModel: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument>) ||
  mongoose.model<UserDocument>('User', UserSchema);

const globalForMongoose = globalThis as unknown as {
  mongooseConn?: Promise<typeof mongoose>;
};

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
}

async function connectMongo(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured');
  }

  if (mongoose.connection.readyState === 1) return;

  if (!globalForMongoose.mongooseConn) {
    globalForMongoose.mongooseConn = mongoose.connect(uri, {
      bufferCommands: false,
    });
  }

  await globalForMongoose.mongooseConn;
}

// Local JSON fallback when MONGODB_URI is not set yet
const LOCAL_DB_PATH = path.join(process.cwd(), '.data', 'users.json');

async function readLocalUsers(): Promise<StoredUser[]> {
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, 'utf8');
    return JSON.parse(raw) as StoredUser[];
  } catch {
    return [];
  }
}

async function writeLocalUsers(users: StoredUser[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_DB_PATH), { recursive: true });
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(users, null, 2), 'utf8');
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    scores: {
      snake: user.scores?.snake ?? 0,
      flappy: user.scores?.flappy ?? 0,
      dino: user.scores?.dino ?? 0,
      chess: user.scores?.chess ?? 0,
      xiangqi: user.scores?.xiangqi ?? 0,
      tienlen: user.scores?.tienlen ?? 0,
      quickchess: user.scores?.quickchess ?? 0,
      anmay: user.scores?.anmay ?? 0,
      shogi: user.scores?.shogi ?? 0,
      minesweeper: user.scores?.minesweeper ?? 0,
      sudoku: user.scores?.sudoku ?? 0,
      nonogram: user.scores?.nonogram ?? 0,
      baucua: user.scores?.baucua ?? 0,
      caro: user.scores?.caro ?? 0,
      checkers: user.scores?.checkers ?? 0,
      oanquan: user.scores?.oanquan ?? 0,
      doraemon: user.scores?.doraemon ?? 0,
      tamagotchi: user.scores?.tamagotchi ?? 0,
      dungeon: user.scores?.dungeon ?? 0,
      chess_extinction: user.scores?.chess_extinction ?? 0,
      chess_atomic: user.scores?.chess_atomic ?? 0,
      chess_3check: user.scores?.chess_3check ?? 0,
      chess_setup: user.scores?.chess_setup ?? 0,
      coganh: user.scores?.coganh ?? 0,
      cangua: user.scores?.cangua ?? 0,
      snakes_ladders: user.scores?.snakes_ladders ?? 0,
      battleship: user.scores?.battleship ?? 0,
    },
  };
}

export async function findUserByUsername(
  username: string
): Promise<StoredUser | null> {
  const normalized = username.trim().toLowerCase();

  if (isMongoConfigured()) {
    await connectMongo();
    const doc = await UserModel.findOne({ username: normalized }).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      username: doc.username,
      passwordHash: doc.passwordHash,
      scores: doc.scores ?? {
        snake: 0,
        flappy: 0,
        dino: 0,
        chess: 0,
        xiangqi: 0,
        tienlen: 0,
        quickchess: 0,
        anmay: 0,
        shogi: 0,
        minesweeper: 0,
        sudoku: 0,
        nonogram: 0,
        baucua: 0,
        caro: 0,
        checkers: 0,
        oanquan: 0,
        doraemon: 0,
        tamagotchi: 0,
        dungeon: 0,
        chess_extinction: 0,
        chess_atomic: 0,
        chess_3check: 0,
        chess_setup: 0,
        coganh: 0,
        cangua: 0,
        snakes_ladders: 0,
        battleship: 0,
      },
    };
  }

  const users = await readLocalUsers();
  return users.find((u) => u.username === normalized) ?? null;
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  if (isMongoConfigured()) {
    await connectMongo();
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await UserModel.findById(id).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      username: doc.username,
      passwordHash: doc.passwordHash,
      scores: doc.scores ?? {
        snake: 0,
        flappy: 0,
        dino: 0,
        chess: 0,
        xiangqi: 0,
        tienlen: 0,
        quickchess: 0,
        anmay: 0,
        shogi: 0,
        minesweeper: 0,
        sudoku: 0,
        nonogram: 0,
        baucua: 0,
        caro: 0,
        checkers: 0,
        oanquan: 0,
        doraemon: 0,
        tamagotchi: 0,
        dungeon: 0,
        chess_extinction: 0,
        chess_atomic: 0,
        chess_3check: 0,
        chess_setup: 0,
        coganh: 0,
        cangua: 0,
        snakes_ladders: 0,
        battleship: 0,
      },
    };
  }

  const users = await readLocalUsers();
  return users.find((u) => u.id === id) ?? null;
}

export async function createUser(
  username: string,
  passwordHash: string
): Promise<StoredUser> {
  const normalized = username.trim().toLowerCase();
  const initialScores: UserScores = {
    snake: 0,
    flappy: 0,
    dino: 0,
    chess: 0,
    xiangqi: 0,
    tienlen: 0,
    quickchess: 0,
    anmay: 0,
    shogi: 0,
    minesweeper: 0,
    sudoku: 0,
    nonogram: 0,
    baucua: 0,
    caro: 0,
    checkers: 0,
    oanquan: 0,
    doraemon: 0,
    tamagotchi: 0,
    dungeon: 0,
    chess_extinction: 0,
    chess_atomic: 0,
    chess_3check: 0,
    chess_setup: 0,
    coganh: 0,
    cangua: 0,
    snakes_ladders: 0,
    battleship: 0,
  };

  if (isMongoConfigured()) {
    await connectMongo();
    const doc = await UserModel.create({
      username: normalized,
      passwordHash,
      scores: initialScores,
    });
    return {
      id: String(doc._id),
      username: doc.username,
      passwordHash: doc.passwordHash,
      scores: initialScores,
    };
  }

  const users = await readLocalUsers();
  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    username: normalized,
    passwordHash,
    scores: initialScores,
  };
  users.push(newUser);
  await writeLocalUsers(users);
  return newUser;
}

export async function updateUserHighScore(
  userId: string,
  gameId: GameId,
  score: number
): Promise<UserScores | null> {
  const safeScore = Math.max(0, Math.floor(score));

  if (isMongoConfigured()) {
    await connectMongo();
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const doc = await UserModel.findById(userId);
    if (!doc) return null;
    if (safeScore > (doc.scores?.[gameId] ?? 0)) {
      doc.scores[gameId] = safeScore;
      await doc.save();
    }
    return {
      snake: doc.scores.snake ?? 0,
      flappy: doc.scores.flappy ?? 0,
      dino: doc.scores.dino ?? 0,
      chess: doc.scores.chess ?? 0,
      xiangqi: doc.scores.xiangqi ?? 0,
      tienlen: doc.scores.tienlen ?? 0,
      quickchess: doc.scores.quickchess ?? 0,
      anmay: doc.scores.anmay ?? 0,
      shogi: doc.scores.shogi ?? 0,
      minesweeper: doc.scores.minesweeper ?? 0,
      sudoku: doc.scores.sudoku ?? 0,
      nonogram: doc.scores.nonogram ?? 0,
      baucua: doc.scores.baucua ?? 0,
      caro: doc.scores.caro ?? 0,
      checkers: doc.scores.checkers ?? 0,
      oanquan: doc.scores.oanquan ?? 0,
      doraemon: doc.scores.doraemon ?? 0,
      tamagotchi: doc.scores.tamagotchi ?? 0,
      dungeon: doc.scores.dungeon ?? 0,
      chess_extinction: doc.scores.chess_extinction ?? 0,
      chess_atomic: doc.scores.chess_atomic ?? 0,
      chess_3check: doc.scores.chess_3check ?? 0,
      chess_setup: doc.scores.chess_setup ?? 0,
      coganh: doc.scores.coganh ?? 0,
      cangua: doc.scores.cangua ?? 0,
      snakes_ladders: doc.scores.snakes_ladders ?? 0,
      battleship: doc.scores.battleship ?? 0,
    };
  }

  const users = await readLocalUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  if (safeScore > (users[idx].scores[gameId] ?? 0)) {
    users[idx].scores[gameId] = safeScore;
    await writeLocalUsers(users);
  }
  return users[idx].scores;
}
