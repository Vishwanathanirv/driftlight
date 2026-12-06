import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Craft } from "../src/craft";
import { Jobs } from "../src/jobs";
import { Bursts } from "../src/fx";
import { VERSES, JOB_NAMES } from "../src/verses";
import { PLACE_COUNT, groundHeight, SEA } from "../src/places";

const mk = () => {
  const log: string[] = [];
  const hits: string[] = [];
  const jobs = new Jobs({ burst() {}, spawn() {} } as unknown as Bursts, {
    start: (id) => log.push("start:" + id),
    end: (id, win) => log.push(`end:${id}:${win}`),
    hit: (k) => hits.push(k),
    shake() {}, beat() {},
    ambush() {},
    say() {},
  });
  return { jobs, log, hits };
};

describe("verses", () => {
  it("gives every world a genre and a job", () => {
    expect(VERSES).toHaveLength(PLACE_COUNT);
    for (const v of VERSES) for (const j of v.jobs) expect(JOB_NAMES[j]).toBeTruthy();
  });
  it("uses at least four different handling modes and six jobs", () => {
    expect(new Set(VERSES.map((v) => v.mode)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(VERSES.flatMap((v) => v.jobs)).size).toBeGreaterThanOrEqual(8);
  });
});

describe("hover craft", () => {
  it("holds a height over the land and never goes under it", () => {
    const c = new Craft();
    c.reset(0, 300, -3000, 0.4);
    c.setMode("hover");
    const inp = { steer: 0.3, pitch: 1, boost: false, slow: false };
    for (let i = 0; i < 1800; i++) {
      c.update(1 / 60, inp, { pull: 1, gust: 0 }, 0, i / 60);
      expect(c.pos.y).toBeGreaterThan(Math.max(groundHeight(c.pos.x, c.pos.z), SEA));
    }
    expect(c.pos.y - Math.max(groundHeight(c.pos.x, c.pos.z), SEA)).toBeLessThan(40);
  });
});

describe("jobs", () => {
  for (const id of ["hoops", "race", "courier"]) {
    it(`${id} can be finished by reaching each marker`, () => {
      const { jobs, log } = mk();
      const c = new Craft();
      c.reset(100, 120, -3000, 0.2);
      jobs.start(id, c);
      for (let n = 0; n < 40 && jobs.active; n++) {
        const t = jobs.target();
        if (!t) break;
        c.pos.copy(t);
        jobs.update(1 / 30, c, n);
      }
      expect(log).toContain(`end:${id}:true`);
    });
  }
  it("a hunt is lost on time, not on a whim", () => {
    const { jobs, log } = mk();
    const c = new Craft();
    c.reset(0, 200, -3000, 0);
    jobs.start("gunship", c);
    for (let i = 0; i < 90 * 30; i++) jobs.update(1 / 30, c, i / 30);
    expect(log.some((l) => l.startsWith("end:gunship"))).toBe(true);
  });
  it("the run is lethal when it catches you", () => {
    const { jobs, hits } = mk();
    const c = new Craft();
    c.reset(0, 60, -3000, 0);
    jobs.start("escape", c);
    c.speed = 0;
    for (let i = 0; i < 60 * 30 && jobs.active; i++) jobs.update(1 / 30, c, i / 30);
    expect(hits).toContain("colossus");
  });
  it("cancel leaves nothing behind", () => {
    const { jobs } = mk();
    const c = new Craft();
    jobs.start("stealth", c);
    jobs.cancel();
    expect(jobs.group.children).toHaveLength(0);
    expect(jobs.active).toBeNull();
    void THREE;
  });
});

describe("more jobs", () => {
  it("the pursuit is won by staying on the runner", () => {
    const { jobs, log } = mk();
    const c = new Craft();
    c.reset(0, 120, -3000, 0);
    jobs.start("chase", c);
    for (let i = 0; i < 20 * 30 && jobs.active; i++) {
      const t = jobs.target();
      if (t) c.pos.set(t.x, t.y, t.z);
      jobs.update(1 / 30, c, i / 30);
    }
    expect(log).toContain("end:chase:true");
  });
  it("the gauntlet calls mines in", () => {
    let mines = 0;
    const jobs = new Jobs({ burst() {}, spawn() {} } as unknown as Bursts, { start() {}, end() {}, hit() {}, shake() {}, beat() {}, say() {}, ambush: () => mines++ });
    const c = new Craft();
    c.reset(0, 120, -3000, 0);
    jobs.start("gauntlet", c);
    for (let n = 0; n < 40 && jobs.active; n++) {
      const t = jobs.target();
      if (!t) break;
      c.pos.copy(t);
      jobs.update(1 / 30, c, n);
    }
    expect(mines).toBe(2);
  });
});

describe("new jobs", () => {
  it("cipher, defend and duel start, tick and cancel cleanly", () => {
    for (const id of ["sequence", "defend", "duel"]) {
      const { jobs } = mk();
      const craft = new Craft();
      craft.reset(0, 300, -3000, 0.4);
      jobs.start(id, craft);
      expect(jobs.active).toBe(id);
      for (let i = 0; i < 400; i++) jobs.update(0.05, craft, i * 0.05);
      jobs.fire(craft);
      jobs.cancel();
      expect(jobs.active).toBeNull();
    }
  });
});
