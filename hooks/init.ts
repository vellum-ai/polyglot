// init hook — runs when the plugin loads.
// Reads config.json, loads (or creates) learner state, and caches it in a
// module-level singleton. The getters lazy-load from disk on first access, so
// tools and hooks work even when they execute in a module instance where the
// init default export never ran (the plugin runtime does not guarantee that
// hooks and tools share one long-lived process).

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import type { LearnerState, PolyglotConfig } from "../src/types.ts";
import { createDefaultState, migrateState } from "../src/state.ts";

// Plugin directory is the parent of the hooks/ directory.
const PLUGIN_DIR = dirname(dirname(new URL(import.meta.url).pathname));
const DATA_DIR = join(PLUGIN_DIR, "data");
const STATE_PATH = join(DATA_DIR, "learner-state.json");
const CONFIG_PATH = join(PLUGIN_DIR, "config.json");

export interface InitContext {
  workspaceDir: string;
  pluginDir: string;
}

const DEFAULT_CONFIG: PolyglotConfig = {
  languages: [
    {
      code: "es",
      name: "Spanish",
      level: "A1",
      mode: "practice",
      ambientDensity: "low",
      correctionStyle: "gentle",
    },
  ],
  autoEnableAmbient: true,
  ambientContextThresholdDays: 14,
  dailyGoalMinutes: 15,
  maxAmbientDensity: "medium",
};

// Module-level cache. Populated by the getters (lazy) or the init hook (warm-up).
let _config: PolyglotConfig | null = null;
let _state: LearnerState | null = null;
let _pluginDir: string = PLUGIN_DIR;

/** Read config.json from disk, falling back to the shipped default. */
function loadConfig(): PolyglotConfig {
  try {
    return JSON.parse(readFileSync(CONFIG_PATH, "utf-8")) as PolyglotConfig;
  } catch {
    return DEFAULT_CONFIG;
  }
}

/** Read learner state from disk, creating and persisting a default if absent. */
function loadState(config: PolyglotConfig): LearnerState {
  try {
    if (existsSync(STATE_PATH)) {
      return migrateState(JSON.parse(readFileSync(STATE_PATH, "utf-8")));
    }
  } catch (err) {
    console.error("[polyglot] Failed to load state, creating fresh:", err);
  }
  const fresh = createDefaultState(config);
  saveState(fresh);
  return fresh;
}

export function getConfig(): PolyglotConfig {
  if (!_config) {
    _config = loadConfig();
  }
  return _config;
}

export function getState(): LearnerState {
  if (!_state) {
    _state = loadState(getConfig());
  }
  return _state;
}

export function getPluginDir(): string {
  return _pluginDir;
}

export function getStatePath(): string {
  return STATE_PATH;
}

/** Persist learner state to disk. Called by the stop hook and after
 *  tool operations that modify state. */
export function saveState(state: LearnerState): void {
  try {
    if (!existsSync(DATA_DIR)) {
      mkdirSync(DATA_DIR, { recursive: true });
    }
    writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), "utf-8");
    _state = state;
  } catch (err) {
    console.error("[polyglot] Failed to save learner state:", err);
  }
}

export default async function init(ctx: InitContext): Promise<void> {
  _pluginDir = ctx.pluginDir || PLUGIN_DIR;

  // Warm the cache. The getters would lazy-load these on first access anyway;
  // doing it here just avoids the first-call disk read.
  _config = loadConfig();
  _state = loadState(_config);
}
