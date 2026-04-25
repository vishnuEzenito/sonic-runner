import k from "../kaplayCtx";
import { makeSonic } from "../entities/sonic";
import { makeMotobug } from "../entities/motobug";
import { makeRing } from "../entities/ring";

export default function game() {
  const citySfx = k.play("city", { volume: 0.2, loop: true });
  k.setGravity(3100);

  const bgPieceWidth = 1920;
  const bgPieces = [
    k.add([k.sprite("chemical-bg"), k.pos(0, 0), k.scale(2), k.opacity(0.8)]),
    k.add([k.sprite("chemical-bg"), k.pos(bgPieceWidth, 0), k.scale(2), k.opacity(0.8)]),
  ];

  const platforms = [
    k.add([k.sprite("platforms"), k.pos(0, 450), k.scale(4)]),
    k.add([k.sprite("platforms"), k.pos(384, 450), k.scale(4)]),
  ];

  // Sonic setup with new position limits
  const SONIC_MIN_X = 900;
  const SONIC_MAX_X = 1500;
  const MAX_RUN_DURATION = 1.5;
  const PULLBACK_SPEED = 100;
  const MOTOBUG_ACCELERATION = 0.5;
  const MOTOBUG_CHASE_DELAY = 2;

  // Update constants for better pull-back behavior
  const MOTOBUG_MIN_DISTANCE = 1000;
  const MOTOBUG_MAX_DISTANCE = 1000;
  const MOTOBUG_PULLBACK_SPEED = 500; // increased from 300
  const MOTOBUG_DRAG_FACTOR = 0.95;   // increased for smoother drag
  const BG_PULLBACK_MULTIPLIER = 1.5;  // new constant for background effect
  const CHASE_SCORE_THRESHOLD = 10; // New constant for chase score threshold

  let lastRunTime = 0;
  let currentMotobugSpeed = 0;
  let targetMotobugSpeed = 0;

  let runningDuration = 0;
  let isPullingBack = false;

  const sonic = makeSonic(k.vec2(SONIC_MIN_X, 745));
  sonic.setControls();
  sonic.setEvents();

  const controlsText = k.add([
    k.text("Space to Run & J to Jump!", { font: "mania", size: 64 }),
    k.anchor("center"),
    k.pos(k.center()),
  ]);

  const dismissControlsAction = k.onButtonPress("jump", () => {
    k.destroy(controlsText);
    dismissControlsAction.cancel();
  });

  const scoreText = k.add([
    k.text("SCORE : 0", { font: "mania", size: 72 }),
    k.pos(20, 20),
  ]);

  let score = 0;
  let scoreMultiplier = 0;

  sonic.onCollide("ring", (ring) => {
    k.play("ring", { volume: 0.5 });
    k.destroy(ring);
    score++;
    scoreText.text = `SCORE : ${score}`;
    sonic.ringCollectUI.text = "+1";

    // Check if score threshold reached
    if (score === CHASE_SCORE_THRESHOLD) {
      canStartChase = true;
      // Start motobug chase after delay
      k.wait(k.rand(2, 4), () => {
        motobugActive = true;
      });
    }

    k.wait(1, () => { sonic.ringCollectUI.text = ""; });
  });

  sonic.onCollide("enemy", (enemy) => {
    if (!sonic.isGrounded()) {
      k.play("destroy", { volume: 0.5 });
      k.play("hyper-ring", { volume: 0.5 });
      k.destroy(enemy);
      sonic.play("jump");
      sonic.jump();
      scoreMultiplier++;
      score += 10 * scoreMultiplier;
      scoreText.text = `SCORE : ${score}`;
      sonic.ringCollectUI.text = scoreMultiplier > 1 ? `x${scoreMultiplier}` : `+${10 * scoreMultiplier}`;
      k.wait(1, () => { sonic.ringCollectUI.text = ""; });
      return;
    }
    k.play("hurt", { volume: 0.5 });
    k.setData("current-score", score);
    k.go("gameover", citySfx);
  });

  // Motobug setup
  let gameSpeed = 300;
  let motobugBaseSpeed = 150;
  let motobug = makeMotobug(k.vec2(sonic.pos.x - 1000, 773));
  let motobugActive = false;
  let canStartChase = false;  // New flag for score threshold

  const warningText = k.add([
    k.text("!", { font: "mania", size: 48 }),
    k.color(252, 222, 222),
    k.pos(50, 50),
    k.opacity(0)
  ]);

  // Spawn Rings
  const spawnRing = () => {
    const ring = makeRing(k.vec2(1950, 745));
    ring.onUpdate(() => { ring.move(-gameSpeed, 0); });
    ring.onExitScreen(() => { if (ring.pos.x < 0) k.destroy(ring); });
    k.wait(k.rand(0.5, 3), spawnRing);
  };
  spawnRing();

  // Activate motobug after delay
  k.wait(k.rand(5, 10), () => { motobugActive = true; });

  k.add([
    k.rect(1920, 300),
    k.opacity(0),
    k.area(),
    k.pos(0, 832),
    k.body({ isStatic: true }),
    "platform",
  ]);

  // === MAIN GAME LOOP ===
  k.onUpdate(() => {
    const dt = k.dt();

    // Track running duration and trigger pull-back
    if (sonic.isRunning) {
      runningDuration += dt;
      if (runningDuration > MAX_RUN_DURATION) {
        isPullingBack = true;
      }
      lastRunTime = k.time();
    } else {
      runningDuration = 0;
      isPullingBack = false;
    }

    // Sonic's movement
    if (sonic.isRunning) {
      gameSpeed = Math.min(gameSpeed + 150, 1600);
      if (isPullingBack) {
        const pullbackForce = (sonic.pos.x - SONIC_MIN_X) * 2;
        const pullbackAmount = PULLBACK_SPEED * dt * (pullbackForce / 500);
        sonic.pos.x = Math.max(SONIC_MIN_X, sonic.pos.x - pullbackAmount);
        gameSpeed = Math.max(800, gameSpeed);
      } else {
        sonic.pos.x = Math.min(sonic.pos.x + gameSpeed * dt * 0.3, SONIC_MAX_X);
      }
    } else {
      gameSpeed = Math.max(gameSpeed - 100, 0);
      const pullbackForce = (sonic.pos.x - SONIC_MIN_X) * 2;
      sonic.pos.x = Math.max(
        SONIC_MIN_X,
        sonic.pos.x - PULLBACK_SPEED * dt * (pullbackForce / 500)
      );
    }

    // Motobug AI with improved pull-back behavior
    if (motobugActive && canStartChase) {
      let distanceToSonic = sonic.pos.x - motobug.pos.x;
      
      if (isPullingBack) {
        // Match motobug's pull-back speed to Sonic's movement
        const targetX = sonic.pos.x - MOTOBUG_MIN_DISTANCE;
        const moveDirection = targetX - motobug.pos.x;
        const pullbackSpeed = MOTOBUG_PULLBACK_SPEED * dt;
        
        // Smooth movement towards target position
        motobug.pos.x += moveDirection * MOTOBUG_DRAG_FACTOR * dt;
        
        // Increase background scroll speed during pull-back
        gameSpeed *= BG_PULLBACK_MULTIPLIER;
      } else {
        if (sonic.isRunning && k.time() - lastRunTime > MOTOBUG_CHASE_DELAY) {
          targetMotobugSpeed = gameSpeed * 0.9;
        } else {
          targetMotobugSpeed = 300;
        }
        currentMotobugSpeed += (targetMotobugSpeed - currentMotobugSpeed) * MOTOBUG_ACCELERATION * dt;
        if (distanceToSonic > 1000) motobug.move(currentMotobugSpeed * 1.3, 0);
        else if (distanceToSonic < 900) motobug.move(currentMotobugSpeed * 0.6, 0);
        else motobug.move(currentMotobugSpeed, 0);
      }
      warningText.opacity = distanceToSonic < MOTOBUG_MIN_DISTANCE + 50 ? 1 : 0;
      if (warningText.opacity === 1) warningText.pos = sonic.pos.sub(50, 100);
      if (distanceToSonic < 50) {
        k.play("hurt", { volume: 0.5 });
        k.setData("current-score", score);
        k.go("gameover", citySfx);
      }
    }

    // Background scrolling
    bgPieces[0].pos.x -= gameSpeed * dt;
    bgPieces[1].pos.x = bgPieces[0].pos.x + bgPieceWidth * 2;
    if (bgPieces[1].pos.x < 0) {
      bgPieces[0].pos.x = bgPieces[1].pos.x + bgPieceWidth * 2;
      bgPieces.push(bgPieces.shift());
    }
    bgPieces.forEach(bg => bg.pos.y = -sonic.pos.y / 10 - 50);

    // Platform scrolling
    const platformWidth = (platforms[1] && platforms[1].width) ? platforms[1].width * 4 : 1536;
    platforms[0].pos.x -= gameSpeed * dt;
    platforms[1].pos.x = platforms[0].pos.x + platformWidth;
    if (platforms[1].pos.x < 0) {
      platforms[0].pos.x = platforms[1].pos.x + platformWidth;
      platforms.push(platforms.shift());
    }
  });
}
