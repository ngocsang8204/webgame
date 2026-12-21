import * as Phaser from 'phaser';
import { EventBus, GAME_EVENTS, type InputAction } from '../EventBus';

interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  visual: Phaser.GameObjects.Rectangle;
}

export class DinoScene extends Phaser.Scene {
  private readonly groundY = 480;
  private readonly dinoX = 110;
  private readonly standWidth = 38;
  private readonly standHeight = 52;
  private readonly duckWidth = 52;
  private readonly duckHeight = 28;
  private readonly jumpVelocity = -650;
  private readonly gravity = 1900;

  private dino!: Phaser.GameObjects.Rectangle;
  private dinoEye!: Phaser.GameObjects.Rectangle;
  private dinoY = this.groundY;
  private dinoVelocity = 0;
  private isGrounded = true;
  private isDucking = false;
  private isVirtualDucking = false;

  private obstacles: Obstacle[] = [];
  private spawnCooldown = 1100;
  private runSpeed = 350;
  private score = 0;
  private scoreAccumulator = 0;
  private isGameOver = false;
  private gameOverAt = 0;

  private overlayContainer!: Phaser.GameObjects.Container;
  private overlayScoreText!: Phaser.GameObjects.Text;
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private upKey?: Phaser.Input.Keyboard.Key;
  private wKey?: Phaser.Input.Keyboard.Key;
  private downKey?: Phaser.Input.Keyboard.Key;
  private sKey?: Phaser.Input.Keyboard.Key;

  constructor() {
    super('DinoScene');
  }

  create(): void {
    const { width, height } = this.scale;

    // Desert night sky & ground
    this.add.rectangle(width / 2, height / 2, width, height, 0x0f172a);
    this.add.rectangle(width / 2, this.groundY + 2, width, 4, 0x64748b);
    this.add.rectangle(
      width / 2,
      (this.groundY + height) / 2,
      width,
      height - this.groundY,
      0x1e293b,
      0.5
    );

    this.dino = this.add
      .rectangle(
        this.dinoX,
        this.groundY - this.standHeight / 2,
        this.standWidth,
        this.standHeight,
        0x38bdf8
      )
      .setStrokeStyle(2, 0xe0f2fe)
      .setDepth(5);

    this.dinoEye = this.add
      .rectangle(this.dinoX + 10, this.groundY - 40, 6, 6, 0x0f172a)
      .setDepth(6);

    this.createOverlay();

    if (this.input.keyboard) {
      this.spaceKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.SPACE
      );
      this.upKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.UP
      );
      this.wKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.downKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.DOWN
      );
      this.sKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
    }

    this.input.on('pointerdown', this.handleJumpInput, this);

    EventBus.on(GAME_EVENTS.RESET_GAME, this.resetGame, this);
    EventBus.on(GAME_EVENTS.INPUT_ACTION, this.handleVirtualInput, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.off(GAME_EVENTS.RESET_GAME, this.resetGame, this);
      EventBus.off(GAME_EVENTS.INPUT_ACTION, this.handleVirtualInput, this);
      this.input.off('pointerdown', this.handleJumpInput, this);
    });

    this.resetGame();
  }

  update(time: number, delta: number): void {
    const dt = delta / 1000;

    const jumpPressed =
      (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) ||
      (this.upKey && Phaser.Input.Keyboard.JustDown(this.upKey)) ||
      (this.wKey && Phaser.Input.Keyboard.JustDown(this.wKey));

    if (this.isGameOver) {
      if (jumpPressed && time - this.gameOverAt > 350) {
        this.resetGame();
      }
      return;
    }

    if (jumpPressed) {
      this.handleJumpInput();
    }

    this.isDucking = Boolean(
      this.downKey?.isDown || this.sKey?.isDown || this.isVirtualDucking
    );

    // Dino vertical physics
    if (!this.isGrounded) {
      const effectiveGravity = this.isDucking
        ? this.gravity * 2.2
        : this.gravity;
      this.dinoVelocity += effectiveGravity * dt;
      this.dinoY += this.dinoVelocity * dt;

      if (this.dinoY >= this.groundY) {
        this.dinoY = this.groundY;
        this.dinoVelocity = 0;
        this.isGrounded = true;
      }
    }

    const currentWidth =
      this.isDucking && this.isGrounded ? this.duckWidth : this.standWidth;
    const currentHeight =
      this.isDucking && this.isGrounded ? this.duckHeight : this.standHeight;

    this.dino.setSize(currentWidth, currentHeight);
    this.dino.setPosition(this.dinoX, this.dinoY - currentHeight / 2);
    this.dinoEye.setPosition(
      this.dinoX + currentWidth / 2 - 9,
      this.dinoY - currentHeight + 12
    );

    // Progressive speed & score
    this.runSpeed = Math.min(720, 350 + this.score * 0.5);
    this.scoreAccumulator += delta;
    if (this.scoreAccumulator >= 90) {
      this.scoreAccumulator -= 90;
      this.score += 1;
      EventBus.emit(GAME_EVENTS.SCORE_UPDATED, this.score);
    }

    // Spawn obstacles
    this.spawnCooldown -= delta;
    if (this.spawnCooldown <= 0) {
      this.spawnObstacle();
      const minDelay = Math.max(620, 1200 - this.score * 0.8);
      this.spawnCooldown = Phaser.Math.Between(minDelay, minDelay + 550);
    }

    // Move obstacles & check collision
    const dinoLeft = this.dinoX - currentWidth / 2 + 4;
    const dinoRight = this.dinoX + currentWidth / 2 - 4;
    const dinoTop = this.dinoY - currentHeight + 4;
    const dinoBottom = this.dinoY - 3;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.x -= this.runSpeed * dt;
      obs.visual.x = obs.x;

      const obsLeft = obs.x - obs.width / 2 + 3;
      const obsRight = obs.x + obs.width / 2 - 3;
      const obsTop = obs.y - obs.height / 2 + 3;
      const obsBottom = obs.y + obs.height / 2 - 3;

      const overlaps =
        dinoRight > obsLeft &&
        dinoLeft < obsRight &&
        dinoBottom > obsTop &&
        dinoTop < obsBottom;

      if (overlaps) {
        this.triggerGameOver(time);
        return;
      }

      if (obs.x < -80) {
        obs.visual.destroy();
        this.obstacles.splice(i, 1);
      }
    }
  }

  private handleVirtualInput(action: InputAction): void {
    if (action === 'JUMP' || action === 'UP') {
      this.handleJumpInput();
    } else if (action === 'DUCK_START' || action === 'DOWN') {
      this.isVirtualDucking = true;
    } else if (action === 'DUCK_END') {
      this.isVirtualDucking = false;
    }
  }

  private handleJumpInput(): void {
    if (this.isGameOver) {
      if (this.time.now - this.gameOverAt > 350) {
        this.resetGame();
      }
      return;
    }

    if (this.isGrounded) {
      this.isGrounded = false;
      this.dinoVelocity = this.jumpVelocity;
    }
  }

  private spawnObstacle(): void {
    const spawnX = this.scale.width + 50;
    const spawnBird = this.score >= 120 && Phaser.Math.Between(0, 3) === 0;

    if (spawnBird) {
      // Flying obstacle at head height (duckable) or low height (jumpable)
      const birdWidth = 42;
      const birdHeight = 24;
      const highBird = Phaser.Math.Between(0, 1) === 0;
      const birdY = highBird ? this.groundY - 46 : this.groundY - 22;

      const visual = this.add
        .rectangle(spawnX, birdY, birdWidth, birdHeight, 0xf43f5e)
        .setStrokeStyle(2, 0xfecdd3)
        .setDepth(4);

      this.obstacles.push({
        x: spawnX,
        y: birdY,
        width: birdWidth,
        height: birdHeight,
        visual,
      });
      return;
    }

    // Cactus obstacle
    const cactusWidth = Phaser.Math.Between(22, 46);
    const cactusHeight = Phaser.Math.Between(36, 62);
    const cactusY = this.groundY - cactusHeight / 2;

    const visual = this.add
      .rectangle(spawnX, cactusY, cactusWidth, cactusHeight, 0x22c55e)
      .setStrokeStyle(2, 0xbbf7d0)
      .setDepth(4);

    this.obstacles.push({
      x: spawnX,
      y: cactusY,
      width: cactusWidth,
      height: cactusHeight,
      visual,
    });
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
    this.isGameOver = true;
    this.gameOverAt = now;
    this.overlayScoreText.setText(`Điểm của bạn: ${this.score}`);
    this.overlayContainer.setVisible(true);
    EventBus.emit(GAME_EVENTS.GAME_OVER, {
      gameId: 'dino',
      score: this.score,
    });
  }

  private resetGame(): void {
    for (const obs of this.obstacles) {
      obs.visual.destroy();
    }
    this.obstacles = [];

    this.dinoY = this.groundY;
    this.dinoVelocity = 0;
    this.isGrounded = true;
    this.isDucking = false;
    this.isVirtualDucking = false;
    this.runSpeed = 350;
    this.spawnCooldown = 1000;
    this.score = 0;
    this.scoreAccumulator = 0;
    this.isGameOver = false;
    this.overlayContainer.setVisible(false);

    EventBus.emit(GAME_EVENTS.SCORE_UPDATED, this.score);
  }
}
