import type { GameAudio } from "../audio/GameAudio";
import type { GameEventLoop } from "../events/types";
import { requireElement } from "./GameHud";

const storageKey = "space-invader.presentation";
const volumePercent = 100;
const defaultVolume = 0.45;

type Preferences = { muted: boolean; crt?: boolean; volume: number };

/** Read validated presentation settings, falling back to local defaults. */
function readPreferences(): Preferences {
  const defaults = { muted: false, volume: defaultVolume };
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(storageKey) ?? "null",
    );
    if (!stored || typeof stored !== "object") return defaults;
    const { muted, crt, volume } = stored as Partial<Preferences>;
    return {
      muted: typeof muted === "boolean" ? muted : defaults.muted,
      crt: typeof crt === "boolean" ? crt : undefined,
      volume:
        typeof volume === "number" && volume >= 0 && volume <= 1
          ? volume
          : defaults.volume,
    };
  } catch {
    return defaults;
  }
}

class PresentationControls {
  private readonly preferences: Preferences;
  private readonly crt = requireElement("#crt-toggle");
  private readonly mute = requireElement("#mute-toggle");
  private readonly listeners = new AbortController();

  /** Initialize controls with the browser's saved settings or system defaults. */
  constructor(
    private readonly audio: GameAudio,
    private reducedMotion: boolean,
  ) {
    this.preferences = readPreferences();
  }

  /** Attach keyboard and pointer handlers and return their cleanup function. */
  bind(loop: GameEventLoop) {
    const options = { signal: this.listeners.signal };
    this.bindVolume(options);
    this.bindFullscreen(options);
    this.mute.addEventListener(
      "click",
      (event) => {
        this.toggleMute();
        releasePointerFocus(event, this.mute);
      },
      options,
    );
    window.addEventListener(
      "keydown",
      (event) => this.handleShortcut(event),
      options,
    );
    this.crt.addEventListener(
      "click",
      (event) => {
        this.preferences.crt = !this.crtEnabled;
        this.save();
        releasePointerFocus(event, this.crt);
      },
      options,
    );
    this.apply();
    const disconnectMotion = loop.on(
      "motion-preference-changed",
      ({ reducedMotion }) => {
        this.reducedMotion = reducedMotion;
        this.applyCrt();
      },
    );
    return () => {
      disconnectMotion();
      this.listeners.abort();
      document.body.classList.remove("crt-enabled");
    };
  }

  /** Connect the percentage slider to the audio adapter’s normalized volume. */
  private bindVolume(options: AddEventListenerOptions) {
    const volume = document.querySelector<HTMLInputElement>("#volume");
    if (!volume) throw new Error("Missing volume input");
    volume.value = String(this.preferences.volume * volumePercent);
    volume.addEventListener(
      "input",
      () => {
        this.preferences.volume = volume.valueAsNumber / volumePercent;
        this.save();
      },
      options,
    );
  }

  /** Show the fullscreen control when supported and track the browser's state. */
  private bindFullscreen(options: AddEventListenerOptions) {
    const button = requireElement("#fullscreen-toggle");
    const target = document.body;
    if (!document.fullscreenEnabled || !target.requestFullscreen) return;

    /** Reflect fullscreen changes, including an exit initiated by the browser. */
    function updatePressed(): void {
      button.setAttribute(
        "aria-pressed",
        String(document.fullscreenElement === target),
      );
    }

    button.addEventListener(
      "click",
      (event) => {
        void toggleFullscreen(target);
        releasePointerFocus(event, button);
      },
      options,
    );
    document.addEventListener("fullscreenchange", updatePressed, options);
    updatePressed();
    button.hidden = false;
  }

  /** Reflect the current settings in both the browser and the controls. */
  private apply() {
    const { muted, volume } = this.preferences;
    this.applyCrt();
    this.mute.setAttribute("aria-pressed", String(muted));
    this.audio.setMuted(muted);
    this.audio.setVolume(volume);
  }

  /** Follow system reduced motion until the player explicitly toggles CRT. */
  private get crtEnabled(): boolean {
    return this.preferences.crt ?? !this.reducedMotion;
  }

  /** Apply the effective CRT setting to the screen and its toggle. */
  private applyCrt(): void {
    const crt = this.crtEnabled;
    document.body.classList.toggle("crt-enabled", crt);
    this.crt.setAttribute("aria-pressed", String(crt));
  }

  /** Keep presentation settings active even if browser storage is unavailable. */
  private save() {
    this.apply();
    try {
      localStorage.setItem(storageKey, JSON.stringify(this.preferences));
    } catch {
      // A blocked storage write still leaves the preferences applied to this scene.
    }
  }

  /** Flip sound output without changing the selected volume. */
  private toggleMute() {
    void this.audio.unlock();
    this.preferences.muted = !this.preferences.muted;
    this.save();
  }

  /** Ignore M when the player is editing a form control. */
  private handleShortcut(event: KeyboardEvent) {
    if (
      event.code !== "KeyM" ||
      event.repeat ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey
    )
      return;
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("input, textarea, select, [contenteditable]")
    )
      return;
    this.toggleMute();
  }
}

/** Apply saved presentation preferences and manage the control listeners. */
export function bindPresentationControls(
  loop: GameEventLoop,
  audio: GameAudio,
  reducedMotion: boolean,
) {
  return new PresentationControls(audio, reducedMotion).bind(loop);
}

/** Return pointer users to gameplay while keeping keyboard focus on the control. */
function releasePointerFocus(event: MouseEvent, control: HTMLElement) {
  // Native clicks generated by keyboard activation have a zero click count.
  if (event.detail > 0) control.blur();
}

/** Request fullscreen from the activating click and keep windowed play available on denial. */
async function toggleFullscreen(target: HTMLElement): Promise<void> {
  try {
    if (document.fullscreenElement === target) {
      await document.exitFullscreen();
    } else {
      await target.requestFullscreen();
    }
  } catch {
    // The pressed state follows successful browser changes only.
  }
}
