/** Suoni fatti sul momento con il telefono (nessun file da scaricare): retina, ferro, tabellone, parquet. */
const KEY = "sg-tiro-muto";

export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(KEY) === "1";
    } catch {
      /* navigazione privata */
    }
  }
  /** i telefoni fanno partire l'audio solo dopo un tocco */
  wake() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: "interactive" });
        this.out = this.ctx.createGain();
        this.out.gain.value = 0.8;
        const press = this.ctx.createDynamicsCompressor();
        this.out.connect(press).connect(this.ctx.destination);
        const n = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.noise = n;
      }
      if (this.ctx.state !== "running") void this.ctx.resume();
    } catch {
      /* senza audio si gioca lo stesso */
    }
  }
  mute(on: boolean) {
    this.muted = on;
    try {
      localStorage.setItem(KEY, on ? "1" : "0");
    } catch {
      /* vale per questa visita */
    }
    if (on) void this.ctx?.suspend();
    else this.wake();
  }
  close() {
    void this.ctx?.close();
    this.ctx = null;
  }

  private hiss(from: number, to: number, q: number, len: number, vol: number, at = 0, attack = 0.004) {
    const { ctx, out, noise } = this;
    if (!ctx || !out || !noise || this.muted) return;
    const t = ctx.currentTime + at;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.4, len + 0.05);
  }
  private tone(freq: number, to: number, len: number, vol: number, type: OscillatorType = "sine", at = 0) {
    const { ctx, out } = this;
    if (!ctx || !out || this.muted) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  /** il pallone che lascia le dita */
  release() {
    this.hiss(900, 2400, 1.2, 0.09, 0.09);
  }
  net(perfect: boolean) {
    this.hiss(2600, 5200, 0.8, 0.13, perfect ? 0.62 : 0.4);
    this.hiss(5200, 1500, 0.7, perfect ? 0.34 : 0.22, perfect ? 0.42 : 0.24, 0.05, 0.02);
    // lo schiocco dello spago che torna su
    if (perfect) {
      this.tone(210, 90, 0.09, 0.3, "triangle", 0.04);
      this.hiss(3400, 6800, 1.4, 0.08, 0.35, 0.17);
    }
  }
  /** ferro: parziali non armoniche, come un tubo battuto */
  rim(speed: number) {
    const v = Math.min(1, speed / 5);
    [418, 1047, 1893, 2710].forEach((f, i) => this.tone(f * (1 + (Math.random() - 0.5) * 0.02), f * 0.985, 0.42 / (1 + i * 0.55), (0.2 * v) / (1 + i * 0.6)));
    this.tone(120, 62, 0.11, 0.42 * v);
  }
  board(speed: number) {
    const v = Math.min(1, speed / 6);
    this.tone(176, 92, 0.16, 0.5 * v, "triangle");
    this.hiss(700, 300, 0.9, 0.09, 0.35 * v);
  }
  floor(speed: number) {
    const v = Math.min(1, speed / 7);
    this.tone(112, 54, 0.13, 0.55 * v);
    this.hiss(420, 200, 0.8, 0.05, 0.22 * v);
  }
  /** suola che stride quando ci si carica */
  shoe() {
    this.hiss(2100, 2900, 14, 0.05, 0.05);
  }
  /** paste che entrano nella borsa */
  coin(at = 0) {
    this.tone(1180, 1175, 0.09, 0.12, "triangle", at);
    this.tone(1760, 1750, 0.16, 0.1, "triangle", at + 0.055);
  }
  /** la sirena di fine partita, corta */
  horn() {
    for (const f of [233, 294, 349]) this.tone(f, f * 0.995, 0.75, 0.13, "sawtooth");
  }
  /** ultimi secondi */
  tick() {
    this.tone(880, 870, 0.05, 0.1, "square");
  }
  /** la gente che esulta: un soffio largo che sale e scende */
  crowd(size: number) {
    if (!size) return;
    const v = 0.05 + size * 0.045;
    this.hiss(700, 1250, 0.5, 1.1, v, 0, 0.16);
    this.hiss(1500, 900, 0.7, 0.9, v * 0.6, 0.08, 0.2);
  }
  /** la fiammata che si accende */
  fire() {
    this.hiss(180, 1500, 0.6, 0.7, 0.5, 0, 0.18);
    this.hiss(1500, 260, 0.6, 0.9, 0.24, 0.35, 0.1);
  }
}

/**
 * Un colpetto sotto il dito. Android ha un comando apposta. iPhone no: lì prova con un interruttore
 * nascosto, che su alcune versioni di iOS vibra quando scatta; se non lo fa non succede niente.
 */
export class Haptic {
  private label: HTMLLabelElement | null = null;
  constructor() {
    if ("vibrate" in navigator) return;
    const l = document.createElement("label");
    l.setAttribute("aria-hidden", "true");
    l.style.cssText = "position:fixed;left:-99px;top:0;opacity:0;pointer-events:none";
    const i = document.createElement("input");
    i.type = "checkbox";
    i.tabIndex = -1;
    i.setAttribute("switch", "");
    l.append(i);
    document.body.append(l);
    this.label = l;
  }
  tap(pattern: number | number[]) {
    if (this.label) this.label.click();
    else navigator.vibrate?.(pattern);
  }
  close() {
    this.label?.remove();
  }
}
