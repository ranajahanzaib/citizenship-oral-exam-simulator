import { describe, expect, it } from "vitest";
import {
  assess,
  config,
  eligibility,
  finalize,
  questions,
  schedule,
  shuffle,
  startSession,
  studyStreak,
} from "../src/domain";

describe("official banks", () => {
  it.each([
    ["2008", 100],
    ["2025", 128],
  ] as const)("%s counts", (version, n) => {
    const q = questions.filter((x) => x.version === version);
    expect(q).toHaveLength(n);
    expect(q.filter((x) => x.special)).toHaveLength(20);
    expect(new Set(q.map((x) => x.id)).size).toBe(n);
    expect(q.every((x) => x.answers.length > 0)).toBe(true);
  });
  it("matches each static single-answer official entry", () => {
    for (const q of questions.filter((x) => !x.dynamic && x.required === 1))
      expect(assess(q, q.answers[0]).status, q.id).toBe("correct");
  });
  it("does not accept negation or extra words", () => {
    const q = questions.find((x) => x.id === "2025-2")!;
    expect(assess(q, "not the Constitution").status).toBe("incorrect");
  });
  it("does not score unverified dynamic answers", () => {
    const q = questions.find((x) => x.dynamic)!;
    expect(assess(q, "someone").status).toBe("unavailable");
  });
  it("requires distinct answers", () => {
    const q = questions.find((x) => x.id === "2025-10")!;
    expect(assess(q, q.answers[0] + ", " + q.answers[0]).status).toBe("review");
    expect(assess(q, q.answers[0] + ", " + q.answers[1]).status).toBe(
      "correct",
    );
  });
});
describe("exam engine", () => {
  it("handles filing and 65/20 boundaries", () => {
    expect(eligibility("2025-10-19", 65, 20)).toEqual({
      version: "2008",
      special: true,
    });
    expect(eligibility("2025-10-20", 64, 20)).toEqual({
      version: "2025",
      special: false,
    });
    expect(eligibility("", 65, 19).special).toBe(false);
  });
  it("shuffles reproducibly without duplicates", () => {
    expect(shuffle(questions, 42)).toEqual(shuffle(questions, 42));
    expect(new Set(shuffle(questions, 42)).size).toBe(228);
  });
  it.each([
    ["2025", false],
    ["2008", false],
    ["2025", true],
    ["2008", true],
  ] as const)("terminates at thresholds %s %s", (v, special) => {
    for (const correct of [true, false]) {
      let s = startSession(v, special, "text", 42);
      const c = config(v, special);
      for (let i = 0; i < (correct ? c.pass : c.fail); i++) {
        s = { ...s, phase: "awaiting" };
        const id = s.ids[i];
        s = finalize(
          s,
          id,
          assess(questions.find((q) => q.id === id)!, "x"),
          correct,
          true,
        );
      }
      expect(s.phase).toBe(correct ? "passed" : "failed");
      const end = s;
      expect(
        finalize(s, s.ids[0], assess(questions[0], "x"), true, true),
      ).toEqual(end);
    }
  });
  it("rejects duplicate submissions", () => {
    let s = startSession("2025", false, "text", 4);
    s = { ...s, phase: "awaiting" };
    const id = s.ids[0],
      a = assess(questions[0], "x");
    s = finalize(s, id, a, true, true);
    expect(
      finalize({ ...s, phase: "awaiting" }, id, a, true, true).responses,
    ).toHaveLength(1);
  });
  it("schedules reviews", () => {
    expect(schedule(2, 2, true, 0).due).toBe(7 * 86400000);
    expect(schedule(2, 2, false, 0).streak).toBe(0);
  });
});
describe("assessment regression", () => {
  it("checks every bank entry and distinct multi-answer groups", () => {
    for (const q of questions) {
      const response = q.answers.slice(0, q.required).join("; ");
      const result = assess(q, response);
      expect(result.status, q.id).toBe(q.dynamic ? "unavailable" : "correct");
    }
  });
  it("uses only fresh matching officeholder revisions", () => {
    const q = questions.find((x) => x.id === "2025-38")!;
    const entry = {
      id: q.id,
      answers: ["Example Person"],
      source: "https://www.uscis.gov/citizenship/testupdates",
      jurisdiction: "United States",
      verified: new Date().toISOString(),
      effective: "2020-01-01",
      revision: "test",
    };
    expect(assess(q, "Example Person", entry).status).toBe("correct");
    expect(
      assess(q, "Example Person", { ...entry, verified: "2000-01-01" }).status,
    ).toBe("unavailable");
    expect(assess(q, "Example Person", { ...entry, id: "other" }).status).toBe(
      "unavailable",
    );
  });
});

describe("study streak", () => {
  it("counts distinct consecutive local days and allows yesterday", () => {
    const now = new Date(2026, 11, 19, 12).getTime();
    const yesterday = new Date(2026, 11, 18, 12).getTime();
    const earlier = new Date(2026, 11, 17, 12).getTime();
    expect(studyStreak([yesterday, yesterday, earlier], now)).toBe(2);
    expect(studyStreak([earlier], now)).toBe(0);
    expect(studyStreak([], now)).toBe(0);
  });
});
