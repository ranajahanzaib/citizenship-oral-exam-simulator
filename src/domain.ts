import { z } from "zod";
import bank from "../data/normalized/questions.json";
export const QuestionSchema = z.object({
  id: z.string(),
  version: z.enum(["2008", "2025"]),
  number: z.number(),
  question: z.string(),
  answers: z.array(z.string()),
  category: z.string(),
  subcategory: z.string(),
  special: z.boolean(),
  required: z.number(),
  dynamic: z.boolean(),
});
export type Question = z.infer<typeof QuestionSchema>;
export const questions = QuestionSchema.array().parse(bank);
export type Version = "2008" | "2025";
export function eligibility(date: string, age: number, years: number) {
  return {
    version: date ? ((date < "2025-10-20" ? "2008" : "2025") as Version) : null,
    special: age >= 65 && years >= 20,
  };
}
export function config(version: Version, special: boolean) {
  return version === "2025" && !special
    ? { max: 20, pass: 12, fail: 9 }
    : { max: 10, pass: 6, fail: 5 };
}
export function shuffle<T>(input: T[], seed: number) {
  const a = [...input];
  let s = seed >>> 0;
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((s / 4294967296) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const numbers: Record<string, string> = {
  twenty: "20",
  thirty: "30",
  four: "4",
  six: "6",
  eight: "8",
  nine: "9",
  ten: "10",
  twelve: "12",
  thirteen: "13",
  eighteen: "18",
  fifteen: "15",
  fifty: "50",
  one: "1",
  two: "2",
  three: "3",
  hundred: "100",
};
export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(
      /\b(twenty|thirty)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g,
      (_, a: string, b: string) =>
        String(
          (a === "twenty" ? 20 : 30) +
            [
              "",
              "one",
              "two",
              "three",
              "four",
              "five",
              "six",
              "seven",
              "eight",
              "nine",
            ].indexOf(b),
        ),
    )
    .replace(/\b\w+\b/g, (w) => numbers[w] ?? w)
    .replace(/\s+/g, " ")
    .trim();
}
export type Assessment = {
  status: "correct" | "incorrect" | "review" | "unavailable";
  original: string;
  normalized: string;
  matched: string | null;
  rule: string;
  reason: string;
  revision: string;
};
function variants(a: string) {
  const out = [a, a.replace(/\([^)]*\)/g, "")];
  const expanded = a.replace(/\(([^)]*)\)/g, "$1");
  out.push(expanded);
  return [...new Set(out.map(normalize).filter(Boolean))];
}
export type RegistryEntry = {
  id: string;
  answers: string[];
  source: string;
  verified: string;
  effective: string;
  jurisdiction: string;
  revision: string;
};
export function assess(
  q: Question,
  response: string,
  registry?: RegistryEntry,
): Assessment {
  const n = normalize(response);
  const base = {
    original: response,
    normalized: n,
    matched: null,
    rule: "normalized-exact-v1",
    revision:
      q.dynamic && registry
        ? registry.revision
        : "uscis-" + q.version + "-archived",
  };
  if (
    q.dynamic &&
    (!registry ||
      registry.id !== q.id ||
      !Number.isFinite(Date.parse(registry.verified)) ||
      !Number.isFinite(Date.parse(registry.effective)) ||
      Date.now() - Date.parse(registry.verified) > 30 * 86400000 ||
      Date.parse(registry.effective) > Date.now())
  )
    return {
      ...base,
      status: "unavailable",
      reason: "Verify the current answer with USCIS.",
    };
  if (!n) return { ...base, status: "review", reason: "No response recorded." };
  const match = (v: string) =>
    (q.dynamic && registry ? registry.answers : q.answers).find((a) =>
      variants(a).includes(v),
    );
  if (q.required > 1) {
    // Match complete official phrases, including phrases containing commas or “and”.
    const separators = [...response.matchAll(/[,;\n]+|\s+and\s+/gi)];
    const boundaries = [0, ...separators.map((m) => m.index! + m[0].length)];
    const ends = [...separators.map((m) => m.index!), response.length];
    function parse(index: number, used: string[]): string[] | null {
      if (index === boundaries.length)
        return used.length >= q.required ? used : null;
      for (let j = ends.length - 1; j >= index; j--) {
        const hit = match(
          normalize(response.slice(boundaries[index], ends[j])),
        );
        if (!hit || used.includes(hit)) continue;
        const result = parse(j + 1, [...used, hit]);
        if (result) return result;
      }
      return null;
    }
    const hits = parse(0, []);
    if (hits)
      return {
        ...base,
        status: "correct",
        matched: hits.join("; "),
        reason: "Distinct official answers matched.",
      };
  } else {
    const hit = match(n);
    if (hit)
      return {
        ...base,
        status: "correct",
        matched: hit,
        reason: "Official answer matched.",
      };
  }
  if (/^(not|never|no)\b/.test(n))
    return {
      ...base,
      status: "incorrect",
      reason: "Response explicitly negates the answer.",
    };
  return {
    ...base,
    status: "review",
    reason:
      "Response did not match an official phrase. Review the wording before scoring.",
  };
}
export type Phase =
  | "not-started"
  | "presenting"
  | "awaiting"
  | "processing"
  | "review"
  | "finalized"
  | "passed"
  | "failed"
  | "abandoned";
export type ResponseRecord = {
  id: string;
  assessment: Assessment;
  correct: boolean;
  manual: boolean;
  at: number;
};
export type Session = {
  id: string;
  version: Version;
  special: boolean;
  mode: "oral" | "assisted" | "text";
  ids: string[];
  responses: ResponseRecord[];
  phase: Phase;
  started: number;
  ended?: number;
  custom?: boolean;
  pending?: Assessment;
  snapshots?: Record<string, RegistryEntry>;
};
export function startSession(
  version: Version,
  special: boolean,
  mode: Session["mode"],
  seed = Date.now(),
): Session {
  const c = config(version, special);
  const pool = questions.filter(
    (q) => q.version === version && (!special || q.special),
  );
  return {
    id: String(seed),
    version,
    special,
    mode,
    ids: shuffle(pool, seed)
      .slice(0, c.max)
      .map((q) => q.id),
    responses: [],
    phase: "presenting",
    started: Date.now(),
  };
}
export function finalize(
  s: Session,
  id: string,
  a: Assessment,
  correct: boolean,
  manual = false,
): Session {
  if (
    !["awaiting", "review"].includes(s.phase) ||
    s.ids[s.responses.length] !== id ||
    s.responses.some((r) => r.id === id)
  )
    return s;
  if (!manual && (a.status === "review" || a.status === "unavailable"))
    return { ...s, phase: "review" };
  const responses = [
    ...s.responses,
    { id, assessment: a, correct, manual, at: Date.now() },
  ];
  const c = config(s.version, s.special);
  const good = responses.filter((r) => r.correct).length;
  const phase =
    s.custom && responses.length >= s.ids.length
      ? "passed"
      : s.custom
        ? "finalized"
        : good >= c.pass
          ? "passed"
          : responses.length - good >= c.fail
            ? "failed"
            : "finalized";
  return {
    ...s,
    responses,
    phase,
    ...(["passed", "failed"].includes(phase) ? { ended: Date.now() } : {}),
  };
}
export function schedule(
  attempts: number,
  streak: number,
  correct: boolean,
  now = Date.now(),
) {
  const next = correct ? Math.min(streak + 1, 6) : 0;
  return {
    attempts: attempts + 1,
    streak: next,
    last: now,
    due: now + (correct ? [1, 3, 7, 14, 30, 60][next - 1] : 0) * 86400000,
  };
}

/** Consecutive local calendar days with recorded answers, ending today or yesterday. */
export function studyStreak(timestamps: number[], now = Date.now()): number {
  const day = (date: Date) =>
    `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const studied = new Set(timestamps.map((t) => day(new Date(t))));
  const cursor = new Date(now);
  if (!studied.has(day(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (studied.has(day(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}
