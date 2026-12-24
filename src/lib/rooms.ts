import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose, { Schema, type Model } from 'mongoose';
import { isMongoConfigured } from '@/lib/db';

export type RoomGameType =
  | 'chess'
  | 'xiangqi'
  | 'quickchess'
  | 'anmay'
  | 'shogi'
  | 'baucua'
  | 'caro'
  | 'checkers'
  | 'oanquan';
export type RoomStatus = 'waiting' | 'playing' | 'finished';
export type RoomWinner = 'host' | 'guest' | 'draw' | null;
export type HostColorSide = 'primary' | 'secondary';

export interface GameRoom {
  code: string;
  gameType: RoomGameType;
  hostId: string;
  hostUsername: string;
  guestId: string | null;
  guestUsername: string | null;
  hostColor: HostColorSide;
  state: string;
  turn: 'host' | 'guest';
  status: RoomStatus;
  winner: RoomWinner;
  updatedAt: string;
}

interface RoomDocument extends mongoose.Document {
  code: string;
  gameType: RoomGameType;
  hostId: string;
  hostUsername: string;
  guestId: string | null;
  guestUsername: string | null;
  hostColor: HostColorSide;
  state: string;
  turn: 'host' | 'guest';
  status: RoomStatus;
  winner: RoomWinner;
  updatedAt: Date;
}

const RoomSchema = new Schema<RoomDocument>(
  {
    code: { type: String, required: true, unique: true, index: true },
    gameType: {
      type: String,
      required: true,
      enum: [
        'chess',
        'xiangqi',
        'quickchess',
        'anmay',
        'shogi',
        'baucua',
        'caro',
        'checkers',
        'oanquan',
      ],
    },
    hostId: { type: String, required: true },
    hostUsername: { type: String, required: true },
    guestId: { type: String, default: null },
    guestUsername: { type: String, default: null },
    hostColor: {
      type: String,
      default: 'primary',
      enum: ['primary', 'secondary'],
    },
    state: { type: String, required: true },
    turn: { type: String, default: 'host', enum: ['host', 'guest'] },
    status: {
      type: String,
      default: 'waiting',
      enum: ['waiting', 'playing', 'finished'],
    },
    winner: {
      type: String,
      default: null,
      enum: ['host', 'guest', 'draw', null],
    },
  },
  { timestamps: true }
);

const RoomModel: Model<RoomDocument> =
  (mongoose.models.Room as Model<RoomDocument>) ||
  mongoose.model<RoomDocument>('Room', RoomSchema);

const globalForMongoose = globalThis as unknown as {
  mongooseConn?: Promise<typeof mongoose>;
};

async function ensureMongo(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not configured');
  if (mongoose.connection.readyState === 1) return;
  if (!globalForMongoose.mongooseConn) {
    globalForMongoose.mongooseConn = mongoose.connect(uri, {
      bufferCommands: false,
    });
  }
  await globalForMongoose.mongooseConn;
}

const LOCAL_ROOMS_PATH = path.join(process.cwd(), '.data', 'rooms.json');

async function readLocalRooms(): Promise<GameRoom[]> {
  try {
    const raw = await fs.readFile(LOCAL_ROOMS_PATH, 'utf8');
    return JSON.parse(raw) as GameRoom[];
  } catch {
    return [];
  }
}

async function writeLocalRooms(rooms: GameRoom[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_ROOMS_PATH), { recursive: true });
  await fs.writeFile(LOCAL_ROOMS_PATH, JSON.stringify(rooms, null, 2), 'utf8');
}

function toRoom(doc: RoomDocument): GameRoom {
  return {
    code: doc.code,
    gameType: doc.gameType,
    hostId: doc.hostId,
    hostUsername: doc.hostUsername,
    guestId: doc.guestId ?? null,
    guestUsername: doc.guestUsername ?? null,
    hostColor: doc.hostColor ?? 'primary',
    state: doc.state,
    turn: doc.turn,
    status: doc.status,
    winner: doc.winner ?? null,
    updatedAt: doc.updatedAt
      ? new Date(doc.updatedAt).toISOString()
      : new Date().toISOString(),
  };
}

export async function findRoomByCode(code: string): Promise<GameRoom | null> {
  const cleanCode = code.trim();
  if (isMongoConfigured()) {
    await ensureMongo();
    const doc = await RoomModel.findOne({ code: cleanCode }).lean();
    if (!doc) return null;
    return toRoom(doc as unknown as RoomDocument);
  }

  const rooms = await readLocalRooms();
  return rooms.find((r) => r.code === cleanCode) ?? null;
}

export async function createRoom(params: {
  gameType: RoomGameType;
  hostId: string;
  hostUsername: string;
  initialState: string;
}): Promise<GameRoom> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const existing = await findRoomByCode(code);
    if (existing) continue;

    if (isMongoConfigured()) {
      await ensureMongo();
      const doc = await RoomModel.create({
        code,
        gameType: params.gameType,
        hostId: params.hostId,
        hostUsername: params.hostUsername,
        guestId: null,
        guestUsername: null,
        hostColor: 'primary',
        state: params.initialState,
        turn: 'host',
        status: 'waiting',
        winner: null,
      });
      return toRoom(doc);
    }

    const rooms = await readLocalRooms();
    const newRoom: GameRoom = {
      code,
      gameType: params.gameType,
      hostId: params.hostId,
      hostUsername: params.hostUsername,
      guestId: null,
      guestUsername: null,
      hostColor: 'primary',
      state: params.initialState,
      turn: 'host',
      status: 'waiting',
      winner: null,
      updatedAt: new Date().toISOString(),
    };
    rooms.push(newRoom);
    await writeLocalRooms(rooms);
    return newRoom;
  }

  throw new Error('Không thể tạo mã phòng 4 số, vui lòng thử lại.');
}

export async function joinRoom(params: {
  code: string;
  gameType: RoomGameType;
  userId: string;
  username: string;
}): Promise<{ room?: GameRoom; error?: string; statusCode?: number }> {
  const cleanCode = params.code.trim();

  if (isMongoConfigured()) {
    await ensureMongo();
    const doc = await RoomModel.findOne({ code: cleanCode });
    if (!doc) {
      return { error: 'Không tìm thấy phòng với mã này.', statusCode: 404 };
    }
    if (doc.gameType !== params.gameType) {
      return {
        error: 'Mã phòng này thuộc trò chơi khác.',
        statusCode: 400,
      };
    }

    if (doc.hostId === params.userId || doc.guestId === params.userId) {
      return { room: toRoom(doc) };
    }

    if (doc.guestId) {
      return { error: 'Phòng đã đủ 2 người chơi.', statusCode: 409 };
    }

    doc.guestId = params.userId;
    doc.guestUsername = params.username;
    doc.status = 'playing';
    await doc.save();
    return { room: toRoom(doc) };
  }

  const rooms = await readLocalRooms();
  const idx = rooms.findIndex((r) => r.code === cleanCode);
  if (idx === -1) {
    return { error: 'Không tìm thấy phòng với mã này.', statusCode: 404 };
  }
  const room = rooms[idx];
  if (room.gameType !== params.gameType) {
    return { error: 'Mã phòng này thuộc trò chơi khác.', statusCode: 400 };
  }

  if (room.hostId === params.userId || room.guestId === params.userId) {
    return { room };
  }

  if (room.guestId) {
    return { error: 'Phòng đã đủ 2 người chơi.', statusCode: 409 };
  }

  room.guestId = params.userId;
  room.guestUsername = params.username;
  room.status = 'playing';
  room.updatedAt = new Date().toISOString();
  await writeLocalRooms(rooms);
  return { room };
}

export async function updateRoomState(params: {
  code: string;
  state: string;
  turn: 'host' | 'guest';
  status: RoomStatus;
  winner: RoomWinner;
  hostColor?: HostColorSide;
}): Promise<GameRoom | null> {
  if (isMongoConfigured()) {
    await ensureMongo();
    const updateFields: Record<string, unknown> = {
      state: params.state,
      turn: params.turn,
      status: params.status,
      winner: params.winner,
    };
    if (params.hostColor) {
      updateFields.hostColor = params.hostColor;
    }
    const doc = await RoomModel.findOneAndUpdate(
      { code: params.code },
      updateFields,
      { new: true }
    );
    return doc ? toRoom(doc) : null;
  }

  const rooms = await readLocalRooms();
  const idx = rooms.findIndex((r) => r.code === params.code);
  if (idx === -1) return null;

  rooms[idx] = {
    ...rooms[idx],
    state: params.state,
    turn: params.turn,
    status: params.status,
    winner: params.winner,
    hostColor: params.hostColor ?? rooms[idx].hostColor ?? 'primary',
    updatedAt: new Date().toISOString(),
  };
  await writeLocalRooms(rooms);
  return rooms[idx];
}
