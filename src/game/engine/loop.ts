/**
 * Ascension Engine — fixed-timestep game loop.
 * Decoupled from React: the loop mutates engine state and notifies
 * subscribers; components subscribe via useSyncExternalStore.
 */

export type TickHandler = (delta: number, elapsed: number) => void;

const FIXED_STEP = 1 / 60;
const MAX_FRAME = 0.25; // clamp huge frames (tab switch) to avoid spiral of death

export class GameLoop {
  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private elapsed = 0;
  private handlers = new Set<TickHandler>();
  private running = false;

  subscribe(handler: TickHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  reset(): void {
    this.elapsed = 0;
    this.accumulator = 0;
  }

  get isRunning(): boolean {
    return this.running;
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    const frameTime = Math.min((now - this.lastTime) / 1000, MAX_FRAME);
    this.lastTime = now;
    this.accumulator += frameTime;

    while (this.accumulator >= FIXED_STEP) {
      this.elapsed += FIXED_STEP;
      for (const handler of this.handlers) handler(FIXED_STEP, this.elapsed);
      this.accumulator -= FIXED_STEP;
    }

    this.rafId = requestAnimationFrame(this.frame);
  };
}
