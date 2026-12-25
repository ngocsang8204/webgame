import * as Phaser from 'phaser';
import { EventBus } from '../EventBus';
import { generateDungeonMap, type GeneratedDungeon } from '@/lib/dungeonGen';

export type HeroId = 'knight_m' | 'wizzard_m' | 'elf_f' | 'dwarf_m';

export interface HeroConfig {
  id: HeroId;
  name: string;
  title: string;
  maxHp: number;
  speed: number;
  range: number;
  weaponKey: string;
  weaponFile: string;
  idleFrame: string;
}

export const HEROES: HeroConfig[] = [
  {
    id: 'knight_m',
    name: 'Hiệp Sĩ',
    title: 'Máu trâu • Cận chiến',
    maxHp: 6,
    speed: 195,
    range: 46,
    weaponKey: 'weapon_knight',
    weaponFile: 'weapon_knight_sword.png',
    idleFrame: 'knight_m_idle_anim_f0.png',
  },
  {
    id: 'wizzard_m',
    name: 'Pháp Sư',
    title: 'Phép tầm xa',
    maxHp: 4,
    speed: 205,
    range: 72,
    weaponKey: 'weapon_wizzard',
    weaponFile: 'weapon_red_magic_staff.png',
    idleFrame: 'wizzard_m_idle_anim_f0.png',
  },
  {
    id: 'elf_f',
    name: 'Cung Thủ Elf',
    title: 'Siêu nhanh nhẹn',
    maxHp: 4,
    speed: 240,
    range: 64,
    weaponKey: 'weapon_elf',
    weaponFile: 'weapon_bow.png',
    idleFrame: 'elf_f_idle_anim_f0.png',
  },
  {
    id: 'dwarf_m',
    name: 'Chiến Binh Lùn',
    title: 'Sát thương mạnh',
    maxHp: 5,
    speed: 185,
    range: 50,
    weaponKey: 'weapon_dwarf',
    weaponFile: 'weapon_double_axe.png',
    idleFrame: 'dwarf_m_idle_anim_f0.png',
  },
];

export const DUNGEON_EVENTS = {
  STATE_UPDATED: 'dungeon-state-updated',
  GENERATING_FLOOR: 'dungeon-generating-floor',
  VICTORY: 'dungeon-victory',
  GAME_OVER: 'dungeon-game-over',
  VIRTUAL_DIR: 'dungeon-virtual-dir',
  VIRTUAL_ATTACK: 'dungeon-virtual-attack',
} as const;

export interface DungeonHudState {
  floor: number;
  hp: number;
  maxHp: number;
  score: number;
  enemiesLeft: number;
}

interface EnemyEntity {
  sprite: Phaser.Physics.Arcade.Sprite;
  hp: number;
  speed: number;
  lastHitAt: number;
}

const ASSET_BASE = '/assets/dungen/0x72_DungeonTilesetII_v1.7/frames';
const TILE_SIZE = 32;
const MAX_FLOORS = 10;

export class DungeonScene extends Phaser.Scene {
  private heroCfg!: HeroConfig;
  private floor = 1;
  private hp = 6;
  private score = 0;

  private player!: Phaser.Physics.Arcade.Sprite;
  private weaponSprite!: Phaser.GameObjects.Image;
  private wallGroup!: Phaser.Physics.Arcade.StaticGroup;
  private enemies: EnemyEntity[] = [];
  private coinSprites: Phaser.GameObjects.Sprite[] = [];
  private chestSprites: Phaser.GameObjects.Sprite[] = [];
  private exitSprite!: Phaser.GameObjects.Image;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private spaceKey?: Phaser.Input.Keyboard.Key;

  private virtualDir = { x: 0, y: 0 };
  private facing = { x: 1, y: 0 };
  private lastAttackAt = 0;
  private lastHurtAt = 0;
  private isTransitioning = false;
  private isEnded = false;
  private dungeon!: GeneratedDungeon;

  constructor(heroId: HeroId = 'knight_m') {
    super('DungeonScene');
    this.heroCfg = HEROES.find((h) => h.id === heroId) ?? HEROES[0];
    this.hp = this.heroCfg.maxHp;
  }

  preload(): void {
    this.load.image('floor_1', `${ASSET_BASE}/floor_1.png`);
    this.load.image('floor_2', `${ASSET_BASE}/floor_2.png`);
    this.load.image('wall_mid', `${ASSET_BASE}/wall_mid.png`);
    this.load.image('floor_stairs', `${ASSET_BASE}/floor_stairs.png`);
    this.load.image('coin_0', `${ASSET_BASE}/coin_anim_f0.png`);
    this.load.image('chest_0', `${ASSET_BASE}/chest_full_open_anim_f0.png`);
    this.load.image(
      this.heroCfg.weaponKey,
      `${ASSET_BASE}/${this.heroCfg.weaponFile}`
    );

    // Hero frames
    for (let i = 0; i < 4; i++) {
      this.load.image(
        `hero_idle_${i}`,
        `${ASSET_BASE}/${this.heroCfg.id}_idle_anim_f${i}.png`
      );
      this.load.image(
        `hero_run_${i}`,
        `${ASSET_BASE}/${this.heroCfg.id}_run_anim_f${i}.png`
      );
    }

    // Enemy sprites
    for (const kind of ['chort', 'wogol', 'big_zombie', 'big_demon']) {
      this.load.image(
        `${kind}_0`,
        `${ASSET_BASE}/${kind}_idle_anim_f0.png`
      );
    }
  }

  create(): void {
    if (!this.anims.exists('hero_idle')) {
      this.anims.create({
        key: 'hero_idle',
        frames: [0, 1, 2, 3].map((i) => ({ key: `hero_idle_${i}` })),
        frameRate: 6,
        repeat: -1,
      });
    }
    if (!this.anims.exists('hero_run')) {
      this.anims.create({
        key: 'hero_run',
        frames: [0, 1, 2, 3].map((i) => ({ key: `hero_run_${i}` })),
        frameRate: 10,
        repeat: -1,
      });
    }

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys('W,A,S,D') as {
        W: Phaser.Input.Keyboard.Key;
        A: Phaser.Input.Keyboard.Key;
        S: Phaser.Input.Keyboard.Key;
        D: Phaser.Input.Keyboard.Key;
      };
      this.spaceKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.SPACE
      );
    }

    const onVirtualDir = (dir: { x: number; y: number }) => {
      this.virtualDir = dir;
    };
    const onVirtualAttack = () => {
      this.performAttack();
    };

    EventBus.on(DUNGEON_EVENTS.VIRTUAL_DIR, onVirtualDir);
    EventBus.on(DUNGEON_EVENTS.VIRTUAL_ATTACK, onVirtualAttack);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.off(DUNGEON_EVENTS.VIRTUAL_DIR, onVirtualDir);
      EventBus.off(DUNGEON_EVENTS.VIRTUAL_ATTACK, onVirtualAttack);
    });

    this.buildFloor(1);
  }

  private buildFloor(floorNum: number): void {
    this.children.removeAll(true);
    this.enemies = [];
    this.coinSprites = [];
    this.chestSprites = [];
    this.floor = floorNum;
    this.isTransitioning = false;

    this.dungeon = generateDungeonMap(floorNum);
    const { width, height, grid, spawn, exit, enemies, coins, chests } =
      this.dungeon;

    this.physics.world.setBounds(0, 0, width * TILE_SIZE, height * TILE_SIZE);
    this.wallGroup = this.physics.add.staticGroup();

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const px = x * TILE_SIZE + TILE_SIZE / 2;
        const py = y * TILE_SIZE + TILE_SIZE / 2;

        if (grid[y][x] === 1) {
          const floorImg = this.add.image(
            px,
            py,
            (x + y) % 3 === 0 ? 'floor_2' : 'floor_1'
          );
          floorImg.setDisplaySize(TILE_SIZE, TILE_SIZE);
        } else {
          const wall = this.wallGroup.create(px, py, 'wall_mid') as Phaser.Physics.Arcade.Image;
          wall.setDisplaySize(TILE_SIZE, TILE_SIZE);
          wall.refreshBody();
        }
      }
    }

    // Exit stairs
    this.exitSprite = this.add.image(
      exit.x * TILE_SIZE + TILE_SIZE / 2,
      exit.y * TILE_SIZE + TILE_SIZE / 2,
      'floor_stairs'
    );
    this.exitSprite.setDisplaySize(TILE_SIZE, TILE_SIZE);

    // Coins
    for (const c of coins) {
      const sp = this.add.sprite(
        c.x * TILE_SIZE + TILE_SIZE / 2,
        c.y * TILE_SIZE + TILE_SIZE / 2,
        'coin_0'
      );
      sp.setScale(2);
      this.coinSprites.push(sp);
    }

    // Chests
    for (const ch of chests) {
      const sp = this.add.sprite(
        ch.x * TILE_SIZE + TILE_SIZE / 2,
        ch.y * TILE_SIZE + TILE_SIZE / 2,
        'chest_0'
      );
      sp.setScale(1.7);
      this.chestSprites.push(sp);
    }

    // Player
    this.player = this.physics.add.sprite(
      spawn.x * TILE_SIZE + TILE_SIZE / 2,
      spawn.y * TILE_SIZE + TILE_SIZE / 2,
      'hero_idle_0'
    );
    this.player.setScale(1.75);
    this.player.setCollideWorldBounds(true);
    this.player.body?.setSize(12, 14);
    this.player.play('hero_idle');

    this.weaponSprite = this.add.image(
      this.player.x + 14,
      this.player.y + 2,
      this.heroCfg.weaponKey
    );
    this.weaponSprite.setScale(1.6);

    this.physics.add.collider(this.player, this.wallGroup);

    // Enemies
    for (const e of enemies) {
      const esp = this.physics.add.sprite(
        e.x * TILE_SIZE + TILE_SIZE / 2,
        e.y * TILE_SIZE + TILE_SIZE / 2,
        `${e.kind}_0`
      );
      esp.setScale(e.kind.startsWith('big_') ? 1.55 : 1.7);
      esp.setCollideWorldBounds(true);
      this.physics.add.collider(esp, this.wallGroup);
      this.enemies.push({
        sprite: esp,
        hp: e.hp,
        speed: 55 + floorNum * 5,
        lastHitAt: 0,
      });
    }

    this.emitHud();
  }

  private emitHud(): void {
    EventBus.emit(DUNGEON_EVENTS.STATE_UPDATED, {
      floor: this.floor,
      hp: this.hp,
      maxHp: this.heroCfg.maxHp,
      score: this.score,
      enemiesLeft: this.enemies.length,
    } satisfies DungeonHudState);
  }

  private performAttack(): void {
    if (this.isEnded || this.isTransitioning || !this.player) return;
    const now = this.time.now;
    if (now - this.lastAttackAt < 280) return;
    this.lastAttackAt = now;

    // Weapon swing tween
    this.tweens.add({
      targets: this.weaponSprite,
      angle: this.facing.x >= 0 ? 75 : -75,
      duration: 110,
      yoyo: true,
    });

    const hitX = this.player.x + this.facing.x * (this.heroCfg.range * 0.55);
    const hitY = this.player.y + this.facing.y * (this.heroCfg.range * 0.55);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const en = this.enemies[i];
      const dist = Phaser.Math.Distance.Between(
        hitX,
        hitY,
        en.sprite.x,
        en.sprite.y
      );
      if (dist <= this.heroCfg.range) {
        en.hp -= 1;
        en.sprite.setTint(0xff4444);
        this.time.delayedCall(120, () => {
          if (en.sprite.active) en.sprite.clearTint();
        });

        if (en.hp <= 0) {
          en.sprite.destroy();
          this.enemies.splice(i, 1);
          this.score += 20;
          this.emitHud();
        }
      }
    }
  }

  update(time: number): void {
    if (this.isEnded || this.isTransitioning || !this.player) return;

    let vx = this.virtualDir.x;
    let vy = this.virtualDir.y;

    if (this.cursors?.left.isDown || this.wasd?.A.isDown) vx -= 1;
    if (this.cursors?.right.isDown || this.wasd?.D.isDown) vx += 1;
    if (this.cursors?.up.isDown || this.wasd?.W.isDown) vy -= 1;
    if (this.cursors?.down.isDown || this.wasd?.S.isDown) vy += 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      vx /= len;
      vy /= len;
      this.facing = { x: vx, y: vy };
      if (vx < 0) this.player.setFlipX(true);
      else if (vx > 0) this.player.setFlipX(false);

      if (this.player.anims.currentAnim?.key !== 'hero_run') {
        this.player.play('hero_run');
      }
    } else {
      if (this.player.anims.currentAnim?.key !== 'hero_idle') {
        this.player.play('hero_idle');
      }
    }

    this.player.setVelocity(vx * this.heroCfg.speed, vy * this.heroCfg.speed);
    this.weaponSprite.setPosition(
      this.player.x + (this.player.flipX ? -13 : 13),
      this.player.y + 3
    );
    this.weaponSprite.setFlipX(this.player.flipX);

    if (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
      this.performAttack();
    }

    // Coin pickup
    for (let i = this.coinSprites.length - 1; i >= 0; i--) {
      const c = this.coinSprites[i];
      if (
        Phaser.Math.Distance.Between(this.player.x, this.player.y, c.x, c.y) <
        24
      ) {
        c.destroy();
        this.coinSprites.splice(i, 1);
        this.score += 15;
        this.emitHud();
      }
    }

    // Chest pickup (+1 HP)
    for (let i = this.chestSprites.length - 1; i >= 0; i--) {
      const ch = this.chestSprites[i];
      if (
        Phaser.Math.Distance.Between(this.player.x, this.player.y, ch.x, ch.y) <
        26
      ) {
        ch.destroy();
        this.chestSprites.splice(i, 1);
        this.hp = Math.min(this.heroCfg.maxHp, this.hp + 1);
        this.score += 10;
        this.emitHud();
      }
    }

    // Enemy chase & contact damage
    for (const en of this.enemies) {
      const dist = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        en.sprite.x,
        en.sprite.y
      );
      if (dist < 220) {
        this.physics.moveToObject(en.sprite, this.player, en.speed);
        en.sprite.setFlipX(this.player.x < en.sprite.x);
      } else {
        en.sprite.setVelocity(0, 0);
      }

      if (dist < 22 && time - this.lastHurtAt > 900) {
        this.lastHurtAt = time;
        this.hp -= 1;
        this.player.setTint(0xff5555);
        this.time.delayedCall(150, () => {
          if (this.player.active) this.player.clearTint();
        });
        this.emitHud();

        if (this.hp <= 0) {
          this.isEnded = true;
          this.player.setVelocity(0, 0);
          EventBus.emit(DUNGEON_EVENTS.GAME_OVER, this.score);
          return;
        }
      }
    }

    // Exit stairs check
    if (
      Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        this.exitSprite.x,
        this.exitSprite.y
      ) < 22
    ) {
      this.isTransitioning = true;
      this.player.setVelocity(0, 0);
      this.score += 50;

      if (this.floor >= MAX_FLOORS) {
        this.isEnded = true;
        this.score += 200;
        this.emitHud();
        EventBus.emit(DUNGEON_EVENTS.VICTORY, this.score);
        return;
      }

      const nextFloor = this.floor + 1;
      EventBus.emit(DUNGEON_EVENTS.GENERATING_FLOOR, nextFloor);
      this.time.delayedCall(1400, () => {
        this.buildFloor(nextFloor);
      });
    }
  }
}
