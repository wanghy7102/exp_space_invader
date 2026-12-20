import type { RandomSource } from "../utils/random";
import type { EventLoop } from "./EventLoop";

export type EnemyType = "commander" | "fighter" | "scout";
export type Point = { x: number; y: number };
export type EnemySnapshot = Point & { type: EnemyType };
export type PlayerInput = { direction: number; fire: boolean };
export type Mode = "ready" | "playing" | "paused" | "lost";
export type SpriteName = EnemyType | "player" | "bonus";
export type ShotOwner = "player" | "enemy";
export type SparkView = { x: number; y: number; alpha: number; color: number };

export type BunkerImpactCandidate = {
  type: "impact-candidate";
  shotId: number;
  kind: "bunker";
  bunkerId: number;
  cell: Readonly<Point>;
  impactY: number;
  goingDown: boolean;
};

export type EnemyImpactCandidate = {
  type: "impact-candidate";
  shotId: number;
  kind: "enemy";
  enemyId: number;
};

export type BonusImpactCandidate = {
  type: "impact-candidate";
  shotId: number;
  kind: "bonus";
};

export type PlayerImpactCandidate = {
  type: "impact-candidate";
  shotId: number;
  kind: "player";
};

export type ImpactCandidate =
  | BunkerImpactCandidate
  | EnemyImpactCandidate
  | BonusImpactCandidate
  | PlayerImpactCandidate;

export type GameEventMap = {
  // Lifecycle & session
  "session-boot": { type: "session-boot" };
  "run-started": { type: "run-started"; wave: number; tick: number };
  "wave-started": {
    type: "wave-started";
    wave: number;
    tick: number;
    enemies?: readonly EnemySnapshot[];
  };
  "mode-changed": { type: "mode-changed"; mode: Mode };

  // Tick entry & ordered phase events
  advance: { type: "advance"; input: PlayerInput; random: RandomSource };
  "phase:move": { type: "phase:move"; tick: number; input: PlayerInput };
  "phase:player-fire": {
    type: "phase:player-fire";
    tick: number;
    input: PlayerInput;
  };
  "phase:bonus-advance": {
    type: "phase:bonus-advance";
    tick: number;
    random: RandomSource;
  };
  "phase:player-shots": {
    type: "phase:player-shots";
    tick: number;
    random: RandomSource;
  };
  "phase:resolve-player-shots": {
    type: "phase:resolve-player-shots";
    tick: number;
    random: RandomSource;
  };
  "phase:enemy-shots": { type: "phase:enemy-shots"; tick: number };
  "phase:resolve-enemy-shots": {
    type: "phase:resolve-enemy-shots";
    tick: number;
  };
  "phase:cleanup-shots": { type: "phase:cleanup-shots"; tick: number };
  "phase:finalize": {
    type: "phase:finalize";
    tick: number;
    random: RandomSource;
  };

  // Gameplay & domain reactions
  "formation-moved": {
    type: "formation-moved";
    enemies: readonly EnemySnapshot[];
  };
  "formation-step": { type: "formation-step"; tick: number };
  "defense-breached": { type: "defense-breached"; tick: number };
  "player-fire-requested": {
    type: "player-fire-requested";
    x: number;
    y: number;
  };
  "player-fired": { type: "player-fired"; x: number; y: number };
  "enemy-fire-phase": {
    type: "enemy-fire-phase";
    tick: number;
    random: RandomSource;
  };
  "enemy-shot-fired": { type: "enemy-shot-fired"; x: number; y: number };
  "projectile-spawned": {
    type: "projectile-spawned";
    owner: ShotOwner;
    x: number;
    y: number;
  };
  "shot-swept": {
    type: "shot-swept";
    shotId: number;
    owner: ShotOwner;
    x: number;
    fromY: number;
    toY: number;
    tick: number;
  };
  "impact-candidate": ImpactCandidate;
  "shot-consumed": { type: "shot-consumed"; shotId: number };
  "bunker-cell-struck": {
    type: "bunker-cell-struck";
    bunkerId: number;
    cell: Readonly<Point>;
  };
  "bunker-hit": { type: "bunker-hit"; x: number; y: number };
  "enemy-struck": { type: "enemy-struck"; enemyId: number; tick: number };
  "enemy-destroyed": {
    type: "enemy-destroyed";
    enemyType: EnemyType;
    x: number;
    y: number;
    remaining: number;
    tick: number;
  };
  "enemy-count-changed": { type: "enemy-count-changed"; count: number };
  "bonus-spawned": {
    type: "bonus-spawned";
    x: number;
    y: number;
    direction: -1 | 1;
  };
  "bonus-exited": { type: "bonus-exited" };
  "bonus-struck": { type: "bonus-struck"; tick: number; random: RandomSource };
  "bonus-destroyed": {
    type: "bonus-destroyed";
    x: number;
    y: number;
    points: number;
    tick: number;
  };
  "points-awarded": { type: "points-awarded"; points: number; tick: number };
  "score-changed": { type: "score-changed"; total: number };
  "best-score-changed": { type: "best-score-changed"; best: number };
  "extra-life": { type: "extra-life"; tick: number };
  "player-struck": { type: "player-struck"; tick: number };
  "ship-hit": { type: "ship-hit"; x: number; y: number };
  "lives-changed": { type: "lives-changed"; lives: number };
  "player-out-of-lives": { type: "player-out-of-lives"; tick: number };
  "game-over": { type: "game-over"; tick: number };

  // Rendering & transient effects
  "effects-age": {
    type: "effects-age";
    ticks: number;
    reducedMotion: boolean;
  };
  "render-requested": { type: "render-requested"; reducedMotion: boolean };
  "motion-preference-changed": {
    type: "motion-preference-changed";
    reducedMotion: boolean;
  };
  "render:begin": {
    type: "render:begin";
    tick: number;
    reducedMotion: boolean;
  };
  "render:entities": {
    type: "render:entities";
    tick: number;
  };
  "render:end": { type: "render:end" };
  "player-render-state": {
    type: "player-render-state";
    x: number;
    y: number;
    defeated: boolean;
    protected: boolean;
  };
  "draw-sprite": {
    type: "draw-sprite";
    layer: "enemy" | "bonus";
    name: SpriteName;
    x: number;
    y: number;
  };
  "draw-bunker-cells": {
    type: "draw-bunker-cells";
    cells: readonly Readonly<Point>[];
  };
  "draw-projectile": {
    type: "draw-projectile";
    x: number;
    y: number;
    owner: ShotOwner;
  };
  "draw-particles": {
    type: "draw-particles";
    sparks: readonly SparkView[];
  };
};

export type GameEventLoop = EventLoop<GameEventMap>;
export type GameEvent = GameEventMap[keyof GameEventMap];
