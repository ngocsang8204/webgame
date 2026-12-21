import * as Phaser from 'phaser';
import { EventBus, GAME_EVENTS, type InputAction } from '../EventBus';

interface PipePair {
  x: number;
  gapY: number;
  gapHeight: number;
  passed: boolean;
  topRect: Phaser.GameObjects.Rectangle;
  bottomRect: Phaser.GameObjects.Rectangle;
}

export class FlappyScene extends Phaser.Scene {
  private readonly birdX = 180;
  private readonly birdRadius = 15;
  private readonly pipeWidth = 64;
  private readonly groundHeight = 44;
  private readonly gravity = 1250;
  private readonly flapVelocity = -400;
  private readonly pipeSpeed = 230;

  private bird!: Phaser.GameObjects.Container;
  private birdY = 280;
  private birdVelocity = 0;

  private pipes: PipePair[] = [];
  private spawnTimer = 0;
  private score = 0;
  private state: 'waiting' | 'playing' | 'gameover' = 'waiting';
  private gameOverAt = 0;

  private startText!: Phaser.GameObjects.Text;
  private overlayContainer!: Phaser.GameObjects.Container;
  private overlayScoreText!: Phaser.GameObjects.Text;
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private upKey?: Phaser.Input.Keyboard.Key;

  constructor() {
    super('FlappyScene');
  }

  create(): void {
    const { width, height } = this.scale;

    // Sky & decorative stars
    this.add.rectangle(width / 2, height / 2, width, height, 0x0c192c);
    const stars = this.add.graphics();
    stars.fillStyle(0xe2e8f0, 0.35);
    for (let i = 0; i < 36; i++) {
      stars.fillCircle(
        Phaser.Math.Between(10, width - 10),
        Phaser.Math.Between(10, height - this.groundHeight - 20),
        Phaser.Math.Between(1, 2)
      );
    }

    // Ground strip
    this.add
      .rectangle(
        width / 2,
        height - this.groundHeight / 2,
        width,
        this.groundHeight,
        0x1e293b
      )
      .setDepth(5);
    this.add
      .rectangle(width / 2, height - this.groundHeight, width, 4, 0x22c55e)
      .setDepth(5);

    this.createBird();
    this.createOverlays();

    if (this.input.keyboard) {
      this.spaceKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.SPACE
      );
      this.upKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.UP
      );
    }

    this.input.on('pointerdown', this.handleFlapInput, this);

    EventBus.on(GAME_EVENTS.RESET_GAME, this.resetGame, this);
    EventBus.on(GAME_EVENTS.INPUT_ACTION, this.handleVirtualInput, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.off(GAME_EVENTS.RESET_GAME, this.resetGame, this);
      EventBus.off(GAME_EVENTS.INPUT_ACTION, this.handleVirtualInput, this);
      this.input.off('pointerdown', this.handleFlapInput, this);
    });

    this.resetGame();
  }

  update(time: number, delta: number): void {
    const dt = delta / 1000;

    if (
      (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) ||
      (this.upKey && Phaser.Input.Keyboard.JustDown(this.upKey))
    ) {
      this.handleFlapInput();
    }

    if (this.state === 'waiting') {
      this.bird.y = this.birdY + Math.sin(time * 0.005) * 8;
      return;
    }

    if (this.state === 'gameover') {
      return;
    }

    // Update bird physics
    this.birdVelocity += this.gravity * dt;
    this.birdY += this.birdVelocity * dt;
    this.bird.y = this.birdY;
    this.bird.angle = Phaser.Math.Clamp(this.birdVelocity * 0.08, -28, 70);

    // Check ceiling / ground
    const groundY = this.scale.height - this.groundHeight;
    if (
      this.birdY - this.birdRadius <= 0 ||
      this.birdY + this.birdRadius >= groundY
    ) {
      this.triggerGameOver(time);
      return;
    }

    // Spawn pipes
    this.spawnTimer += delta;
    if (this.spawnTimer >= 1500) {
      this.spawnTimer = 0;
      this.spawnPipePair();
    }

    // Move pipes and check collision
    for (let i = this.pipes.length - 1; i >= 0; i--) {
      const pipe = this.pipes[i];
      pipe.x -= this.pipeSpeed * dt;
      pipe.topRect.x = pipe.x;
      pipe.bottomRect.x = pipe.x;

      if (!pipe.passed && pipe.x + this.pipeWidth / 2 < this.birdX) {
        pipe.passed = true;
        this.score += 1;
        EventBus.emit(GAME_EVENTS.SCORE_UPDATED, this.score);
      }

      if (this.checkPipeCollision(pipe)) {
        this.triggerGameOver(time);
        return;
      }

      if (pipe.x < -this.pipeWidth) {
        pipe.topRect.destroy();
        pipe.bottomRect.destroy();
        this.pipes.splice(i, 1);
      }
    }
  }

  private handleVirtualInput(action: InputAction): void {
    if (action === 'FLAP' || action === 'JUMP' || action === 'UP') {
      this.handleFlapInput();
    }
  }

  private handleFlapInput(): void {
    if (this.state === 'waiting') {
      this.state = 'playing';
      this.startText.setVisible(false);
      this.birdVelocity = this.flapVelocity;
      return;
    }

    if (this.state === 'playing') {
      this.birdVelocity = this.flapVelocity;
      return;
    }

    if (this.state === 'gameover' && this.time.now - this.gameOverAt > 350) {
      this.resetGame();
    }
  }

  private createBird(): void {
    const body = this.add.circle(0, 0, this.birdRadius, 0xfbbf24);
    const wing = this.add.ellipse(-4, 3, 14, 9, 0xfef3c7);
    const eye = this.add.circle(6, -4, 4, 0xffffff);
    const pupil = this.add.circle(7.5, -4, 2, 0x0f172a);
    const beak = this.add.triangle(15, 2, 0, -4, 0, 4, 9, 0, 0xf97316);

    this.bird = this.add.container(this.birdX, this.birdY, [
      body,
      wing,
      eye,
      pupil,
      beak,
    ]);
    this.bird.setDepth(6);
  }

  private spawnPipePair(): void {
    const { width, height } = this.scale;
    const groundY = height - this.groundHeight;
    const gapHeight = 152;
    const gapY = Phaser.Math.Between(140, groundY - 140);
    const spawnX = width + this.pipeWidth;

    const topHeight = gapY - gapHeight / 2;
    const bottomTop = gapY + gapHeight / 2;
    const bottomHeight = groundY - bottomTop;

    const topRect = this.add
      .rectangle(spawnX, topHeight / 2, this.pipeWidth, topHeight, 0x22c55e)
      .setStrokeStyle(2, 0x15803d)
      .setDepth(3);

    const bottomRect = this.add
      .rectangle(
        spawnX,
        bottomTop + bottomHeight / 2,
        this.pipeWidth,
        bottomHeight,
        0x22c55e
      )
      .setStrokeStyle(2, 0x15803d)
      .setDepth(3);

    this.pipes.push({
      x: spawnX,
      gapY,
      gapHeight,
      passed: false,
      topRect,
      bottomRect,
    });
  }

  private checkPipeCollision(pipe: PipePair): boolean {
    const halfPipe = this.pipeWidth / 2;
    const withinX =
      this.birdX + this.birdRadius - 3 > pipe.x - halfPipe &&
      this.birdX - this.birdRadius + 3 < pipe.x + halfPipe;

    if (!withinX) return false;

    const gapTop = pipe.gapY - pipe.gapHeight / 2;
    const gapBottom = pipe.gapY + pipe.gapHeight / 2;

    return (
      this.birdY - this.birdRadius + 3 < gapTop ||
      this.birdY + this.birdRadius - 3 > gapBottom
    );
  }

  private createOverlays(): void {
    const { width, height } = this.scale;

    this.startText = this.add
      .text(width / 2, height / 2 - 90, 'Nhấn Space hoặc Click để bay!', {
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5)
      .setDepth(8);

    const bg = this.add.rectangle(
      width / 2,
      height / 2,
      width,
      height,
      0x020617,
      0.7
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
      .text(width / 2, height / 2 + 52, 'Nhấn Space / Click hoặc "Chơi lại"', {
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

  private triggerGameOver(now: number): void {
    this.state = 'gameover';
    this.gameOverAt = now;
    this.overlayScoreText.setText(`Điểm của bạn: ${this.score}`);
    this.overlayContainer.setVisible(true);
    EventBus.emit(GAME_EVENTS.GAME_OVER, {
      gameId: 'flappy',
      score: this.score,
    });
  }

  private resetGame(): void {
    for (const pipe of this.pipes) {
      pipe.topRect.destroy();
      pipe.bottomRect.destroy();
    }
    this.pipes = [];

    this.birdY = 280;
    this.birdVelocity = 0;
    this.bird.setPosition(this.birdX, this.birdY);
    this.bird.setAngle(0);

    this.spawnTimer = 600;
    this.score = 0;
    this.state = 'waiting';
    this.startText.setVisible(true);
    this.overlayContainer.setVisible(false);

    EventBus.emit(GAME_EVENTS.SCORE_UPDATED, this.score);
  }
}
