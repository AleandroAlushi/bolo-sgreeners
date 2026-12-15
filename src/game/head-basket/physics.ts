/**
 * Fisica del pallone con planck.js (Box2D): rimbalzi veri su parquet, tabellone e ferro, effetto
 * all'indietro sui tiri, e contatti con teste e mani dei giocatori (stoppate, tocchi, colpi di testa).
 * I giocatori invece si muovono con regole loro (più "da videogioco"): qui ci sono solo le loro
 * sagome, che seguono la posa a ogni passo.
 */
import { Body, Box, Circle, Edge, World, type Contact, type Fixture } from "planck";
import { BALL_GRAVITY, BALL_R, BOARD_H, BOARD_TOP, FLOOR, PPM, RIM_W, RIM_Y, W } from "./config";
import { hoop, type Side } from "./court";

export type Part = "head" | "front" | "back" | "body";
const PARTS: Part[] = ["head", "front", "back", "body"];

type Tag =
  | { kind: "ball" }
  | { kind: "rim"; side: Side }
  | { kind: "board"; side: Side }
  | { kind: "floor" }
  | { kind: "wall" }
  | { kind: "shield"; side: Side }
  | { kind: "player"; side: Side; part: Part };

export interface Touch {
  kind: "rim" | "board" | "floor" | "wall" | "shield" | "player";
  side?: Side;
  part?: Part;
  /** velocità del pallone al contatto (px/s) */
  speed: number;
}

const m = (px: number) => px / PPM;
const px = (mt: number) => mt * PPM;

/** quanto rimbalza il pallone su ogni cosa */
const BOUNCE: Record<Tag["kind"], number> = { ball: 0.7, rim: 0.62, board: 0.85, floor: 0.74, wall: 0.6, shield: 0.4, player: 0.3 };

interface Collider {
  body: Body;
  fixture: Fixture;
  r: number;
}

export class BallPhysics {
  world: World;
  ball: Body;
  held = false;
  touches: Touch[] = [];
  /** per ogni giocatore: per quanto il pallone gli passa attraverso (appena tirato, tiri "imprendibili") */
  ghost: [number, number] = [0, 0];
  /** per ogni giocatore: solo le mani toccano il pallone (un tiro in volo si stoppa con le mani) */
  handsOnly: [boolean, boolean] = [false, false];
  private rimFront: Body[] = [];
  private shields: Body[] = [];
  private colliders: Record<Part, Collider>[] = [];
  private rimWidth: [number, number] = [RIM_W, RIM_W];

  constructor() {
    this.world = new World({ gravity: { x: 0, y: m(BALL_GRAVITY) } });
    const w = this.world;

    // pallone
    this.ball = w.createBody({ type: "dynamic", position: { x: m(W / 2), y: m(200) }, bullet: true, angularDamping: 0.25, linearDamping: 0.04 });
    this.ball.createFixture(new Circle(m(BALL_R)), { density: 0.6, friction: 0.55, restitution: BOUNCE.ball, userData: { kind: "ball" } satisfies Tag });

    // parquet, pareti e soffitto (alto, fuori dallo schermo: i tiri lunghi possono uscire un attimo)
    const ground = w.createBody({ type: "static" });
    ground.createFixture(new Edge({ x: m(-200), y: m(FLOOR) }, { x: m(W + 200), y: m(FLOOR) }), { friction: 0.7, userData: { kind: "floor" } satisfies Tag });
    ground.createFixture(new Edge({ x: 0, y: m(-400) }, { x: 0, y: m(FLOOR) }), { friction: 0.2, userData: { kind: "wall" } satisfies Tag });
    ground.createFixture(new Edge({ x: m(W), y: m(-400) }, { x: m(W), y: m(FLOOR) }), { friction: 0.2, userData: { kind: "wall" } satisfies Tag });
    ground.createFixture(new Edge({ x: 0, y: m(-400) }, { x: m(W), y: m(-400) }), { userData: { kind: "wall" } satisfies Tag });

    for (const side of [0, 1] as Side[]) {
      const h = hoop(side);
      // tabellone: una lastra sottile dietro il ferro
      const board = w.createBody({ type: "static", position: { x: m(h.boardX - h.dir * 5), y: m(BOARD_TOP + BOARD_H / 2) } });
      board.createFixture(new Box(m(5), m(BOARD_H / 2)), { friction: 0.3, userData: { kind: "board", side } satisfies Tag });
      // ferro: due punti (attaccato al tabellone e verso il campo); quello davanti si sposta col King
      const back = w.createBody({ type: "static", position: { x: m(h.back), y: m(RIM_Y) } });
      back.createFixture(new Circle(m(4)), { friction: 0.25, userData: { kind: "rim", side } satisfies Tag });
      // il sostegno tra tabellone e ferro: il pallone non passa nello spazio dietro
      back.createFixture(new Box(m(6), m(2.5), { x: m(-h.dir * 6), y: 0 }), { friction: 0.25, userData: { kind: "rim", side } satisfies Tag });
      const front = w.createBody({ type: "static", position: { x: m(h.front), y: m(RIM_Y) } });
      front.createFixture(new Circle(m(4)), { friction: 0.25, userData: { kind: "rim", side } satisfies Tag });
      this.rimFront[side] = front;
      // "Miracolo divino": un muro invisibile sopra il canestro, acceso solo durante la mossa
      const shield = w.createBody({ type: "static", position: { x: m(h.center + h.dir * 10), y: m(RIM_Y - 60) } });
      shield.createFixture(new Box(m(RIM_W / 2 + 30), m(50)), { restitution: 0.4, userData: { kind: "shield", side } satisfies Tag });
      shield.setActive(false);
      this.shields[side] = shield;

      // sagome del giocatore: testa, due mani e busto (cinematiche: le muove la posa)
      const parts = {} as Record<Part, Collider>;
      for (const part of PARTS) {
        const body = w.createBody({ type: "kinematic", position: { x: m(side ? W - 300 : 300), y: m(FLOOR - 100) } });
        const r = part === "head" ? 56 : part === "body" ? 24 : 12;
        const fixture = body.createFixture(new Circle(m(r)), { friction: 0.4, userData: { kind: "player", side, part } satisfies Tag });
        parts[part] = { body, fixture, r };
      }
      this.colliders[side] = parts;
    }

    w.on("begin-contact", (c) => this.onBegin(c));
    w.on("pre-solve", (c) => this.onPreSolve(c));
  }

  private tags(c: Contact): [Tag, Tag] | null {
    const a = c.getFixtureA().getUserData() as Tag | undefined;
    const b = c.getFixtureB().getUserData() as Tag | undefined;
    if (!a || !b) return null;
    if (a.kind === "ball") return [a, b];
    if (b.kind === "ball") return [b, a];
    return null;
  }

  private onBegin(c: Contact) {
    const t = this.tags(c);
    if (!t) return;
    const other = t[1];
    const v = this.ball.getLinearVelocity();
    const speed = px(Math.hypot(v.x, v.y));
    if (other.kind === "player") {
      if (this.ghost[other.side] > 0) return;
      if (this.handsOnly[other.side] && other.part !== "front" && other.part !== "back") return;
      this.touches.push({ kind: "player", side: other.side, part: other.part, speed });
    } else if (other.kind === "rim" || other.kind === "board" || other.kind === "shield") {
      this.touches.push({ kind: other.kind, side: other.side, speed });
    } else if (other.kind !== "ball") {
      this.touches.push({ kind: other.kind, speed });
    }
  }

  private onPreSolve(c: Contact) {
    const t = this.tags(c);
    if (!t) return;
    const other = t[1];
    if (other.kind === "player" && (this.ghost[other.side] > 0 || (this.handsOnly[other.side] && other.part !== "front" && other.part !== "back"))) {
      c.setEnabled(false);
      return;
    }
    c.setRestitution(BOUNCE[other.kind]);
  }

  /** un passo di simulazione; i contatti finiscono in `touches` */
  step(dt: number) {
    for (const s of [0, 1] as Side[]) if (this.ghost[s] > 0) this.ghost[s] -= dt;
    if (this.held) return;
    this.world.step(dt, 10, 4);
    // velocità massima: niente palloni "sparati" da contatti sfortunati
    const v = this.ball.getLinearVelocity();
    const sp = Math.hypot(v.x, v.y);
    const max = m(2600);
    if (sp > max) this.ball.setLinearVelocity({ x: (v.x / sp) * max, y: (v.y / sp) * max });
  }

  get pos() {
    const p = this.ball.getPosition();
    return { x: px(p.x), y: px(p.y) };
  }
  get vel() {
    const v = this.ball.getLinearVelocity();
    return { x: px(v.x), y: px(v.y) };
  }
  get angle() {
    return this.ball.getAngle();
  }
  get spin() {
    return this.ball.getAngularVelocity();
  }

  /** pallone in mano: niente fisica, lo posiziona chi lo tiene */
  hold(x: number, y: number) {
    if (!this.held) {
      this.held = true;
      this.ball.setActive(false);
    }
    this.ball.setTransform({ x: m(x), y: m(y) }, this.ball.getAngle());
  }

  /** pallone libero con una velocità (px/s) e un effetto (rad/s) */
  release(x: number, y: number, vx: number, vy: number, spin = 0) {
    if (this.held) {
      this.held = false;
      this.ball.setActive(true);
    }
    this.ball.setTransform({ x: m(x), y: m(y) }, this.ball.getAngle());
    this.ball.setLinearVelocity({ x: m(vx), y: m(vy) });
    this.ball.setAngularVelocity(spin);
    this.ball.setAwake(true);
  }

  /** spinta al pallone libero (onde, gatti, stoppate "di mano") */
  kick(vx: number, vy: number) {
    if (this.held) return;
    this.ball.setLinearVelocity({ x: m(vx), y: m(vy) });
    this.ball.setAwake(true);
  }

  /** il pallone gira mentre è in mano (palleggio) */
  setAngle(a: number) {
    this.ball.setTransform(this.ball.getPosition(), a);
  }

  /** sposta la sagoma di un giocatore dove dice la posa (con la velocità giusta per i contatti) */
  moveCollider(side: Side, part: Part, x: number, y: number, r: number, dt: number, teleport = false) {
    const c = this.colliders[side][part];
    if (Math.abs(r - c.r) > 1.5) {
      c.body.destroyFixture(c.fixture);
      c.fixture = c.body.createFixture(new Circle(m(r)), { friction: 0.4, userData: { kind: "player", side, part } satisfies Tag });
      c.r = r;
    }
    const p = c.body.getPosition();
    const dx = m(x) - p.x;
    const dy = m(y) - p.y;
    if (teleport || Math.hypot(dx, dy) > m(120)) {
      c.body.setTransform({ x: m(x), y: m(y) }, 0);
      c.body.setLinearVelocity({ x: 0, y: 0 });
    } else {
      c.body.setLinearVelocity({ x: dx / dt, y: dy / dt });
    }
  }

  setShield(side: Side, on: boolean) {
    if (this.shields[side].isActive() !== on) this.shields[side].setActive(on);
  }

  /** larghezza del ferro (il King lo restringe) */
  setRimWidth(side: Side, width: number) {
    if (this.rimWidth[side] === width) return;
    this.rimWidth[side] = width;
    const h = hoop(side, width);
    this.rimFront[side].setTransform({ x: m(h.front), y: m(RIM_Y) }, 0);
  }

  rimWidthOf(side: Side) {
    return this.rimWidth[side];
  }

  drainTouches(): Touch[] {
    const out = this.touches;
    this.touches = [];
    return out;
  }
}
