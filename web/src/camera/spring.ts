/** Follows a target like something on a soft spring, so a target that jumps never makes it jump. */
export class Spring {
  now: number[];
  speed: number[];

  constructor(start: number[]) {
    this.now = [...start];
    this.speed = start.map(() => 0);
  }

  /** `time` is roughly how many seconds it lags behind. Says how fast the quickest number is going. */
  step(to: number[], time: number, seconds: number): number {
    // a well known short cut for a spring that never swings past its target ("critically damped")
    const stiffness = 2 / time;
    const x = stiffness * seconds;
    const fade = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    let fastest = 0;
    for (let i = 0; i < to.length; i++) {
      const distance = this.now[i] - to[i];
      const pull = (this.speed[i] + stiffness * distance) * seconds;
      this.speed[i] = (this.speed[i] - stiffness * pull) * fade;
      this.now[i] = to[i] + (distance + pull) * fade;
      fastest = Math.max(fastest, Math.abs(this.speed[i]));
    }
    return fastest;
  }
}
