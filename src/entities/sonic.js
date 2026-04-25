import k from "../kaplayCtx";

export function makeSonic(pos) {
  const sonic = k.add([
    k.sprite("sonic", { anim: "idle" }),
    k.scale(4),
    k.area(),
    k.anchor("center"),
    k.pos(pos),
    k.body({ jumpForce: 1700 }),
    {
      ringCollectUI: null,
      isRunning: false,
      lastAnim: null,
      setAnim(name) {
        if (this.lastAnim !== name) {
          this.play(name);
          this.lastAnim = name;
        }
      },
      setControls() {
        // Use onButtonDown and onButtonRelease for "run"
        k.onButtonDown("run", () => {
          this.isRunning = true;
          if (this.isGrounded()) {
            this.setAnim("run");
          }
        });

        k.onButtonRelease("run", () => {
          this.isRunning = false;
          if (this.isGrounded()) {
            this.setAnim("idle");
          }
        });

        k.onButtonPress("jump", () => {
          if (this.isGrounded()) {
            this.setAnim("jump");
            this.jump();
            k.play("jump", { volume: 0.5 });
          }
        });
      },
      setEvents() {
        this.onGround(() => {
          if (this.isRunning) {
            this.setAnim("run");
          } else {
            this.setAnim("idle");
          }
        });
      },
    },
  ]);

  sonic.ringCollectUI = sonic.add([
    k.text("", { font: "mania", size: 24 }),
    k.color(255, 255, 0),
    k.anchor("center"),
    k.pos(30, -10),
  ]);

  return sonic;
}
