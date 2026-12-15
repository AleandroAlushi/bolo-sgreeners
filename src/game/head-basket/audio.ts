/**
 * Suoni del gioco, creati al momento con il Web Audio (niente file da scaricare): fischietto,
 * rimbalzi, ferro, retina, schiacciate, pubblico.
 */
import type { SoundName } from "./events";

export class GameAudio {
  private ac: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  muted = false;

  private ctx() {
    if (this.muted) return null;
    try {
      this.ac ??= new AudioContext();
      if (this.ac.state === "suspended") void this.ac.resume();
      return this.ac;
    } catch {
      return null;
    }
  }

  /** da chiamare dopo un tocco: i browser accendono l'audio solo dopo un gesto */
  unlock() {
    this.ctx();
  }

  private tone(f: number, d = 0.08, type: OscillatorType = "square", vol = 0.05, slide = 0, delay = 0) {
    const ac = this.ctx();
    if (!ac) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + d + 0.02);
  }

  /** rumore filtrato: retina, pubblico, fruscii */
  private noise(d: number, vol: number, freq: number, q = 1, type: BiquadFilterType = "bandpass", delay = 0) {
    const ac = this.ctx();
    if (!ac) return;
    if (!this.noiseBuf) {
      this.noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, d / 4));
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    src.connect(f).connect(g).connect(ac.destination);
    src.start(t);
    src.stop(t + d + 0.05);
  }

  play(name: SoundName, vol = 1) {
    if (this.muted) return;
    const v = Math.max(0.15, Math.min(1, vol));
    switch (name) {
      case "whistle":
        this.tone(2100, 0.16, "square", 0.03);
        this.tone(2100, 0.32, "square", 0.03, 0, 0.2);
        break;
      case "buzzer":
        this.tone(180, 0.7, "sawtooth", 0.06);
        this.tone(186, 0.7, "square", 0.03);
        break;
      case "jump":
        this.tone(300, 0.07, "sine", 0.03, 200);
        break;
      case "shot":
        this.noise(0.12, 0.05, 1800, 0.8);
        break;
      case "swish":
        this.noise(0.35, 0.12, 4200, 0.6, "highpass");
        this.crowd(0.9);
        break;
      case "score":
        this.noise(0.25, 0.08, 3000, 0.6);
        this.crowd(0.7);
        break;
      case "rim":
        this.tone(520 + Math.random() * 60, 0.16, "triangle", 0.07 * v, -80);
        this.tone(1340, 0.08, "sine", 0.03 * v);
        break;
      case "board":
        this.tone(140, 0.12, "square", 0.06 * v, -40);
        this.noise(0.08, 0.06 * v, 800, 1);
        break;
      case "bounce":
        this.tone(95, 0.09, "sine", 0.12 * v, -30);
        break;
      case "dunk":
        this.tone(70, 0.35, "sawtooth", 0.12, -30);
        this.noise(0.5, 0.12, 2600, 0.5);
        this.crowd(1.3);
        break;
      case "block":
        this.tone(110, 0.22, "sawtooth", 0.1, -50);
        this.noise(0.15, 0.08, 600, 1);
        this.crowd(0.8);
        break;
      case "steal":
        this.tone(620, 0.1, "square", 0.05, 200);
        break;
      case "catch":
        this.noise(0.05, 0.05, 900, 2);
        break;
      case "special":
        this.tone(300, 0.45, "sawtooth", 0.06, 900);
        this.tone(450, 0.45, "square", 0.03, 1200, 0.05);
        break;
      case "cross":
        this.noise(0.12, 0.08, 3500, 3);
        this.tone(90, 0.05, "sine", 0.08, -20);
        break;
      case "hit":
        this.tone(80, 0.25, "sawtooth", 0.1, -30);
        this.noise(0.2, 0.08, 500, 1);
        break;
      case "zap":
        this.tone(1700, 0.5, "sawtooth", 0.05, -900);
        break;
      case "cat":
        this.tone(700, 0.3, "sine", 0.07, 400);
        this.tone(900, 0.25, "sine", 0.05, -300, 0.25);
        break;
      case "wave":
        this.noise(0.9, 0.1, 400, 0.4, "lowpass");
        break;
      case "bark":
        this.tone(900, 0.12, "square", 0.05, -500);
        this.tone(900, 0.12, "square", 0.05, -500, 0.16);
        break;
      case "holy":
        [523, 784, 1046].forEach((f, i) => this.tone(f, 0.5, "sine", 0.05, 0, i * 0.09));
        break;
      case "boom":
        this.tone(90, 0.6, "square", 0.06, 60);
        break;
      case "click":
        this.tone(520, 0.05, "sine", 0.05);
        break;
    }
  }

  /** il pubblico esulta */
  private crowd(power: number) {
    this.noise(0.9 * power, 0.05 * power, 900, 0.5);
    this.noise(1.1 * power, 0.04 * power, 1700, 0.7, "bandpass", 0.05);
  }
}
