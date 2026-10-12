/**
 * Ascension Engine — performance-first background simulation (Spec §6).
 * Off-screen NPC cycles, trade routes, faction drift, succession checks and
 * macroeconomic shifts run on an asynchronous delta-ticker that yields to
 * the UI thread between work chunks.
 */

export type SimTask = (deltaDays: number) => void;

export interface NewsEvent {
  id: string;
  day: number;
  headline: string;
  regionId: string | null;
}

const DAY_MS = 1000; // real ms per in-game day tick (tunable)

class SimulationTicker {
  private tasks: SimTask[] = [];
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private currentDay = 0;
  private newsListeners = new Set<(event: NewsEvent) => void>();

  registerTask(task: SimTask): () => void {
    this.tasks.push(task);
    return () => {
      this.tasks = this.tasks.filter((t) => t !== task);
    };
  }

  start(): void {
    if (this.intervalId !== null) return;
    this.intervalId = setInterval(() => void this.tick(), DAY_MS);
  }

  stop(): void {
    if (this.intervalId !== null) clearInterval(this.intervalId);
    this.intervalId = null;
  }

  get day(): number {
    return this.currentDay;
  }

  onNews(listener: (event: NewsEvent) => void): () => void {
    this.newsListeners.add(listener);
    return () => this.newsListeners.delete(listener);
  }

  emitNews(headline: string, regionId: string | null = null): void {
    const event: NewsEvent = {
      id: crypto.randomUUID(),
      day: this.currentDay,
      headline,
      regionId,
    };
    for (const listener of this.newsListeners) listener(event);
  }

  /** Run each task in its own macrotask slice so the UI never blocks. */
  private async tick(): Promise<void> {
    this.currentDay += 1;
    for (const task of this.tasks) {
      await new Promise<void>((resolve) => {
        setTimeout(() => {
          try {
            task(1);
          } finally {
            resolve();
          }
        }, 0);
      });
    }
  }
}

export const simTicker = new SimulationTicker();
