// init hook — runs when the plugin loads.
// Reads config.json, loads (or creates) learner state, and exposes it
// to other hooks/tools via a module-level singleton.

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

// Module-level state — shared across hooks and tools in the same process.
let _config: PolyglotConfig | null = null;
let _state: LearnerState | null = null;
let _pluginDir: string = PLUGIN_DIR;

export function getConfig(): PolyglotConfig {
  if (!_config) {
    throw new Error("Polyglot: config not loaded. init hook may not have run.");
  }
  return _config;
}

export function getState(): LearnerState {
  if (!_state) {
    throw new Error("Polyglot: state not loaded. init hook may not have run.");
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

  // Load config.
  try {
    const raw = readFileSync(CONFIG_PATH, "utf-8");
    _config = JSON.parse(raw) as PolyglotConfig;
  } catch {
    _config = {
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
  }

  // Load or create learner state.
  try {
    if (existsSync(STATE_PATH)) {
      const raw = readFileSync(STATE_PATH, "utf-8");
      _state = migrateState(JSON.parse(raw));
    } else {
      _state = createDefaultState(_config);
      saveState(_state);
    }
  } catch (err) {
    console.error("[polyglot] Failed to load state, creating fresh:", err);
    _state = createDefaultState(_config);
    saveState(_state);
  }
}
