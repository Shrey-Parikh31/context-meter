export type Meter = { percent: number | null; usd: number | null }
export type Limit = { kind: string; percentUsed: number; resetsAt?: string }
// `at` is when Claude reported them, so the newest reading wins between open chats
export type Limits = { at: number; windows: Limit[] }

declare module 'claude-code' {
  interface PluginState {
    'context-meter': { meter: Meter | null; warned: number; limits: Limits | null; now: number }
  }
}
