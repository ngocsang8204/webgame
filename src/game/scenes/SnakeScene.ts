import * as Phaser from 'phaser';
import { EventBus, GAME_EVENTS, type InputAction } from '../EventBus';

interface GridPoint {
  x: number;
  y: number;
}

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export class SnakeScene extends Phaser.Scene {
  private readonly cellSize = 20;
  private readonly cols = 40;
  private readonly rows = 30;

  private snake: GridPoint[] = [];
  private direction: Direction = 'RIGHT';
  private directionQueue: Direction[] = [];
  private food: GridPoint = { x: 10, y: 10 };

  private score = 0;
  private isGameOver = false;
  private moveTimer = 0;
  private moveInterval = 115;

  private boardGraphics!: Phaser.GameObjects.Graphics;
  private overlayContainer!: Phaser.GameObjects.Container;
  private overlayScoreText!: Phaser.GameObjects.Text;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private swipeStart: { x: number; y: number } | null = null;

  constructor() {
    super('SnakeScene');
  }

  create(): void {
    this.drawGrid();
    this.boardGraphics = this.add.graphics();
    this.createOverlay();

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

    this.input.on('pointerdown', this.handlePointerDown, this);
    this.input.on('pointermove', this.handlePointerMove, this);
    this.input.on('pointerup', this.handlePointerUp, this);

    EventBus.on(GAME_EVENTS.RESET_GAME, this.resetGame, this);
    EventBus.on(GAME_EVENTS.INPUT_ACTION, this.handleVirtualInput, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.off(GAME_EVENTS.RESET_GAME, this.resetGame, this);
      EventBus.off(GAME_EVENTS.INPUT_ACTION, this.handleVirtualInput, this);
      this.input.off('pointerdown', this.handlePointerDown, this);
      this.input.off('pointermove', this.handlePointerMove, this);
      this.input.off('pointerup', this.handlePointerUp, this);
    });

    this.resetGame();
  }

  update(_time: number, delta: number): void {
    this.handleInput();

    if (this.isGameOver) {
      if (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
        this.resetGame();
      }
      return;
    }

    this.moveTimer += delta;
    if (this.moveTimer >= this.moveInterval) {
      this.moveTimer -= this.moveInterval;
      this.stepSnake();
      this.renderBoard();
    }
  }

  private queueDirection(next: Direction): void {
    const lastPlanned =
      this.directionQueue.length > 0
        ? this.directionQueue[this.directionQueue.length - 1]
        : this.direction;

    if (this.directionQueue.length >= 2) return;
    if (next === lastPlanned) return;
    if (
      (lastPlanned === 'LEFT' && next === 'RIGHT') ||
      (lastPlanned === 'RIGHT' && next === 'LEFT') ||
      (lastPlanned === 'UP' && next === 'DOWN') ||
      (lastPlanned === 'DOWN' && next === 'UP')
    ) {
      return;
    }
    this.directionQueue.push(next);
  }

  private handleVirtualInput(action: InputAction): void {
    if (
      action === 'UP' ||
      action === 'DOWN' ||
      action === 'LEFT' ||
      action === 'RIGHT'
    ) {
      this.queueDirection(action);
    }
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.isGameOver) {
      this.resetGame();
      return;
    }
    this.swipeStart = { x: pointer.x, y: pointer.y };
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.swipeStart || !pointer.isDown || this.isGameOver) return;

    const dx = pointer.x - this.swipeStart.x;
    const dy = pointer.y - this.swipeStart.y;
    const threshold = 24;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      this.queueDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      this.queueDirection(dy > 0 ? 'DOWN' : 'UP');
    }

    this.swipeStart = { x: pointer.x, y: pointer.y };
  }

  private handlePointerUp(): void {
    this.swipeStart = null;
  }

  private handleInput(): void {
    if (!this.cursors || !this.wasd) return;

    if (
      Phaser.Input.Keyboard.JustDown(this.cursors.left) ||
      Phaser.Input.Keyboard.JustDown(this.wasd.A)
    ) {
      this.queueDirection('LEFT');
    } else if (
      Phaser.Input.Keyboard.JustDown(this.cursors.right) ||
      Phaser.Input.Keyboard.JustDown(this.wasd.D)
    ) {
      this.queueDirection('RIGHT');
    } else if (
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.wasd.W)
    ) {
      this.queueDirection('UP');
    } else if (
      Phaser.Input.Keyboard.JustDown(this.cursors.down) ||
      Phaser.Input.Keyboard.JustDown(this.wasd.S)
    ) {
      this.queueDirection('DOWN');
    }
  }

  private stepSnake(): void {
    if (this.directionQueue.length > 0) {
      this.direction = this.directionQueue.shift()!;
    }

    const head = this.snake[0];
    const nextHead: GridPoint = { x: head.x, y: head.y };

    if (this.direction === 'LEFT') nextHead.x -= 1;
    if (this.direction === 'RIGHT') nextHead.x += 1;
    if (this.direction === 'UP') nextHead.y -= 1;
    if (this.direction === 'DOWN') nextHead.y += 1;

    if (
      nextHead.x < 0 ||
      nextHead.x >= this.cols ||
      nextHead.y < 0 ||
      nextHead.y >= this.rows
    ) {
      this.triggerGameOver();
      return;
    }

    const willEat = nextHead.x === this.food.x && nextHead.y === this.food.y;
    const bodyToCheck = willEat ? this.snake : this.snake.slice(0, -1);
    const hitSelf = bodyToCheck.some(
      (seg) => seg.x === nextHead.x && seg.y === nextHead.y
    );

    if (hitSelf) {
      this.triggerGameOver();
      return;
    }

    this.snake.unshift(nextHead);

    if (willEat) {
      this.score += 10;
      this.moveInterval = Math.max(65, 115 - Math.floor(this.score / 30) * 4);
      EventBus.emit(GAME_EVENTS.SCORE_UPDATED, this.score);
      this.spawnFood();
    } else {
      this.snake.pop();
    }
  }

  private spawnFood(): void {
    const occupied = new Set(this.snake.map((s) => `${s.x},${s.y}`));
    const freeCells: GridPoint[] = [];

    for (let x = 0; x < this.cols; x++) {
      for (let y = 0; y < this.rows; y++) {
        if (!occupied.has(`${x},${y}`)) {
          freeCells.push({ x, y });
        }
      }
    }

    if (freeCells.length === 0) {
      this.triggerGameOver();
      return;
    }

    this.food = freeCells[Phaser.Math.Between(0, freeCells.length - 1)];
  }

  private renderBoard(): void {
    this.boardGraphics.clear();

    // Draw food
    const fx = this.food.x * this.cellSize + this.cellSize / 2;
    const fy = this.food.y * this.cellSize + this.cellSize / 2;
    this.boardGraphics.fillStyle(0xf59e0b, 1);
    this.boardGraphics.fillCircle(fx, fy, 8);
    this.boardGraphics.fillStyle(0xfef3c7, 0.9);
    this.boardGraphics.fillCircle(fx - 2.5, fy - 2.5, 2.5);

    // Draw snake body
    for (let i = this.snake.length - 1; i >= 0; i--) {
      const seg = this.snake[i];
      const px = seg.x * this.cellSize + 1;
      const py = seg.y * this.cellSize + 1;
      const size = this.cellSize - 2;

      if (i === 0) {
        this.boardGraphics.fillStyle(0x34d399, 1);
        this.boardGraphics.fillRoundedRect(px, py, size, size, 5);
      } else {
        this.boardGraphics.fillStyle(i % 2 === 0 ? 0x10b981 : 0x059669, 1);
        this.boardGraphics.fillRoundedRect(px, py, size, size, 4);
      }
    }
  }

  private drawGrid(): void {
    const { width, height } = this.scale;
    const grid = this.add.graphics();
    grid.lineStyle(1, 0x1e293b, 0.7);
    for (let x = 0; x <= width; x += this.cellSize) {
      grid.moveTo(x, 0);
      grid.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += this.cellSize) {
      grid.moveTo(0, y);
      grid.lineTo(width, y);
    }
    grid.strokePath();
  }

  private createOverlay(): void {
    const { width, height } = this.scale;
    const bg = this.add.rectangle(
      width / 2,
      height / 2,
      width,
      height,
      0x020617,
      0.72
    );
    const title = this.add
      .text(width / 2, height / 2 - 42, 'GAME OVER', {
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f87171',
      })
      .setOrigin(0.5);

    this.overlayScoreText = this.add
      .text(width / 2, height / 2 + 8, 'Điểm: 0', {
        fontSize: '22px',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    const hint = this.add
      .text(width / 2, height / 2 + 52, 'Chạm màn hình, Space hoặc "Chơi lại"', {
        fontSize: '16px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    this.overlayContainer = this.add.container(0, 0, [
      bg,
      title,
      this.overlayScoreText,
      hint,
    ]);
    this.overlayContainer.setDepth(10);
    this.overlayContainer.setVisible(false);
  }

  private triggerGameOver(): void {
    this.isGameOver = true;
    this.overlayScoreText.setText(`Điểm của bạn: ${this.score}`);
    this.overlayContainer.setVisible(true);
    EventBus.emit(GAME_EVENTS.GAME_OVER, {
      gameId: 'snake',
      score: this.score,
    });
  }

  private resetGame(): void {
    this.snake = [
      { x: 20, y: 15 },
      { x: 19, y: 15 },
      { x: 18, y: 15 },
    ];
    this.direction = 'RIGHT';
    this.directionQueue = [];
    this.score = 0;
    this.moveTimer = 0;
    this.moveInterval = 115;
    this.isGameOver = false;
    this.overlayContainer.setVisible(false);

    this.spawnFood();
    this.renderBoard();
    EventBus.emit(GAME_EVENTS.SCORE_UPDATED, this.score);
  }
}
