export type Meter = { percent: number | null; tokens: number | null; window: number; usd: number | null }

declare module 'claude-code' {
  interface PluginState {
    'context-meter': { meter: Meter | null; warned: number }
  }
}
