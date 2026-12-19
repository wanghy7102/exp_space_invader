import { combineUnsubscribes, type Unsubscribe } from "../events/EventLoop";
import type {
  BunkerImpactCandidate,
  GameEventLoop,
  ImpactCandidate,
} from "../events/types";
import type { RandomSource } from "../utils/random";

/** Select the single bunker cell reached earliest along the shot's vertical path. */
function pickEarliestBunker(
  candidates: readonly ImpactCandidate[],
): BunkerImpactCandidate | undefined {
  let best: BunkerImpactCandidate | undefined;
  for (const candidate of candidates) {
    if (candidate.kind !== "bunker") continue;
    const isEarlier =
      !best ||
      (candidate.goingDown
        ? candidate.impactY < best.impactY
        : candidate.impactY > best.impactY);
    if (isEarlier) best = candidate;
  }
  return best;
}

/** Collect impact candidates emitted during a sweep and emit one winner per shot. */
export class ImpactResolver {
  readonly #loop: GameEventLoop;
  readonly #unsubscribe: Unsubscribe;
  readonly #pending = new Map<number, ImpactCandidate[]>();

  /** Register impact-resolution handlers onto the shared event loop. */
  constructor(loop: GameEventLoop) {
    this.#loop = loop;
    this.#unsubscribe = combineUnsubscribes([
      loop.on("run-started", () => this.#pending.clear()),
      loop.on("wave-started", () => this.#pending.clear()),
      loop.on("impact-candidate", (candidate) => this.record(candidate)),
      loop.on("phase:resolve-player-shots", ({ tick, random }) =>
        this.resolvePlayerShots(tick, random),
      ),
      loop.on("phase:resolve-enemy-shots", ({ tick }) =>
        this.resolveEnemyShots(tick),
      ),
    ]);
  }

  /** Remove all impact-resolver handlers from the event loop. */
  dispose(): void {
    this.#unsubscribe();
  }

  /** Buffer one candidate impact under the identifier of its moving shot. */
  private record(candidate: ImpactCandidate): void {
    let list = this.#pending.get(candidate.shotId);
    if (!list) {
      list = [];
      this.#pending.set(candidate.shotId, list);
    }
    list.push(candidate);
  }

  /** Snapshot and clear pending candidates before emitting strike events. */
  private takePending(): [number, ImpactCandidate[]][] {
    const entries = Array.from(this.#pending.entries());
    this.#pending.clear();
    return entries;
  }

  /** Resolve player shots: earliest bunker cell first, then enemy, then bonus craft. */
  private resolvePlayerShots(tick: number, random: RandomSource): void {
    for (const [shotId, candidates] of this.takePending()) {
      const bunker = pickEarliestBunker(candidates);
      if (bunker) {
        this.#loop.emit({
          type: "bunker-cell-struck",
          bunkerId: bunker.bunkerId,
          cell: bunker.cell,
        });
        this.#loop.emit({ type: "shot-consumed", shotId });
        continue;
      }
      const enemy = candidates.find((candidate) => candidate.kind === "enemy");
      if (enemy) {
        this.#loop.emit({
          type: "enemy-struck",
          enemyId: enemy.enemyId,
          tick,
        });
        this.#loop.emit({ type: "shot-consumed", shotId });
        continue;
      }
      if (candidates.some((candidate) => candidate.kind === "bonus")) {
        this.#loop.emit({ type: "bonus-struck", tick, random });
        this.#loop.emit({ type: "shot-consumed", shotId });
      }
    }
  }

  /** Resolve enemy shots: earliest bunker cell first, then player ship. */
  private resolveEnemyShots(tick: number): void {
    for (const [shotId, candidates] of this.takePending()) {
      const bunker = pickEarliestBunker(candidates);
      if (bunker) {
        this.#loop.emit({
          type: "bunker-cell-struck",
          bunkerId: bunker.bunkerId,
          cell: bunker.cell,
        });
        this.#loop.emit({ type: "shot-consumed", shotId });
        continue;
      }
      if (candidates.some((candidate) => candidate.kind === "player")) {
        this.#loop.emit({ type: "player-struck", tick });
        this.#loop.emit({ type: "shot-consumed", shotId });
      }
    }
  }
}
