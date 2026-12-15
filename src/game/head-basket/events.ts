/**
 * Cose che succedono in partita e che vanno solo viste o sentite: suoni, scritte, scintille,
 * tremolio, rallentatore. La partita le mette in coda; il disegno e l'audio le consumano.
 * Nella sfida online l'host le manda anche all'amico, così le vede tutti e due.
 */
export type SoundName =
  | "whistle"
  | "jump"
  | "shot"
  | "swish"
  | "rim"
  | "board"
  | "bounce"
  | "dunk"
  | "block"
  | "steal"
  | "catch"
  | "special"
  | "score"
  | "buzzer"
  | "cross"
  | "hit"
  | "zap"
  | "cat"
  | "wave"
  | "bark"
  | "holy"
  | "boom"
  | "click";

export type GameEvent =
  | { k: "sound"; name: SoundName; vol?: number }
  | { k: "banner"; text: string; dur: number; color?: string }
  | { k: "burst"; x: number; y: number; color: string; n: number; speed: number }
  | { k: "smoke"; x: number; y: number; red?: boolean }
  | { k: "shake"; amount: number }
  | { k: "slowmo"; dur: number }
  | { k: "net"; side: 0 | 1; power: number }
  | { k: "flash"; color: string };

export class EventQueue {
  list: GameEvent[] = [];
  push(e: GameEvent) {
    this.list.push(e);
  }
  sound(name: SoundName, vol?: number) {
    this.push({ k: "sound", name, vol });
  }
  banner(text: string, dur = 1.2, color?: string) {
    this.push({ k: "banner", text, dur, color });
  }
  burst(x: number, y: number, color: string, n = 18, speed = 320) {
    this.push({ k: "burst", x: Math.round(x), y: Math.round(y), color, n, speed });
  }
  shake(amount: number) {
    this.push({ k: "shake", amount });
  }
  drain(): GameEvent[] {
    const out = this.list;
    this.list = [];
    return out;
  }
}
