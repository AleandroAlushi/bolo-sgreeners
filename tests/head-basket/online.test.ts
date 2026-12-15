import { describe, expect, it } from "vitest";
import { characterById } from "@/game/head-basket/characters";
import { LocalOutbox, RemoteInput } from "@/game/head-basket/online";
import { Cpu } from "@/game/head-basket/sim/ai";
import { Match } from "@/game/head-basket/sim/match";
import { encodeState, exportState, importState, validTeam } from "@/game/head-basket/sim/snapshot";
import { NO_INPUT } from "@/game/head-basket/sim/types";

const teams = () => [["matteo-mazzanti", "andrea-maccaferri", "simone-venturi"].map(characterById), ["francesco-carini", "tommaso-pedretti"].map(characterById)] as [ReturnType<typeof characterById>[], ReturnType<typeof characterById>[]];

describe("sfida online", () => {
  it("la fotografia della partita ricrea la stessa situazione dall'altra parte", () => {
    const host = new Match({ teams: teams(), powers: ["bomba", "gelo"], seed: 42 });
    const cpus = [new Cpu(0, 2, 1), new Cpu(1, 2, 2)];
    for (let i = 0; i < 60 * 40; i++) host.step([cpus[0].input(host), cpus[1].input(host)]);
    const guest = new Match({ teams: teams(), powers: ["bomba", "gelo"], seed: 42 });
    // passa da JSON come in rete
    const wire = JSON.parse(JSON.stringify(encodeState(exportState(host, true))));
    importState(guest, wire);
    expect(guest.teams.map((t) => t.score)).toEqual(host.teams.map((t) => t.score));
    expect(guest.teams.map((t) => t.active)).toEqual(host.teams.map((t) => t.active));
    expect(guest.owner).toBe(host.owner);
    expect(guest.state).toBe(host.state);
    expect(guest.time).toBeCloseTo(host.time, 1);
    for (const s of [0, 1] as const) {
      expect(guest.players[s].char.id).toBe(host.players[s].char.id);
      expect(guest.players[s].x).toBeCloseTo(host.players[s].x, 1);
      expect(guest.players[s].anim).toBe(host.players[s].anim);
      expect(guest.teams[s].players.map((p) => p.stats)).toEqual(host.teams[s].players.map((p) => p.stats));
    }
    expect(guest.ball.x).toBeCloseTo(host.ball.x, 1);
  });

  it("nessun tasto dell'amico va perso, e ognuno vale una volta", () => {
    const out = new LocalOutbox();
    const remote = new RemoteInput();
    out.add({ ...NO_INPUT, right: true, jumpPressed: true });
    out.add({ ...NO_INPUT, right: true, handPressed: true });
    out.add({ ...NO_INPUT, right: true, handPressed: true, subTo: 2 });
    const pkt = out.flush(1000)!;
    expect(pkt).not.toBeNull();
    remote.apply(JSON.parse(JSON.stringify(pkt)));
    const steps = [remote.next(), remote.next(), remote.next()];
    expect(steps.every((s) => s.right)).toBe(true);
    expect(steps.filter((s) => s.jumpPressed)).toHaveLength(1);
    expect(steps.filter((s) => s.handPressed)).toHaveLength(2);
    expect(steps[0].subTo).toBe(2);
    expect(steps[1].subTo).toBe(-1);
    // niente di nuovo: nessun pacchetto prima di 200 ms, poi uno per dire "ci sono"
    expect(out.flush(1100)).toBeNull();
    expect(out.flush(1250)).not.toBeNull();
  });

  it("dalla rete si accettano solo personaggi veri", () => {
    expect(validTeam(["matteo-mazzanti", "nessuno", "andrea-maccaferri"])).toEqual(["matteo-mazzanti", "andrea-maccaferri"]);
    expect(validTeam(["matteo-mazzanti"])).toBeNull();
    expect(validTeam("ciao")).toBeNull();
  });
});
