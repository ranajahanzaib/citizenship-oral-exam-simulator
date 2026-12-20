import {
  ArrowRight,
  Bookmark,
  BookOpen,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Download,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Menu,
  Mic,
  Moon,
  PanelLeftClose,
  Pause,
  Play,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Square,
  Sun,
  Target,
  Upload,
  UserRoundCheck,
  Volume2,
} from "lucide-react";
import { motion } from "motion/react";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import seedRegistry from "../data/normalized/registry.json";
import { Button } from "./components/ui/button";
import {
  assess,
  config,
  eligibility,
  finalize,
  questions,
  schedule,
  startSession,
  studyStreak,
  type Assessment,
  type Question,
  type RegistryEntry,
  type Session,
  type Version,
} from "./domain";
import { translate } from "./i18n";
import { recognition, speak as synthesize } from "./speech";
import { db, type Mastery } from "./store";
import "./style.css";

const ProgressChart = React.lazy(() => import("./ProgressChart"));
const nav = [
  ["Overview", LayoutDashboard],
  ["Exam Room", Mic],
  ["Question Bank", BookOpen],
  ["Practice Studio", Layers],
  ["Review Queue", ClipboardList],
  ["Performance", ChartNoAxesCombined],
  ["Exam Eligibility", UserRoundCheck],
  ["Answer Updates", RefreshCw],
  ["Settings", Settings],
] as const;
type Page = (typeof nav)[number][0];
const categories = [
  "AMERICAN GOVERNMENT",
  "AMERICAN HISTORY",
  "INTEGRATED CIVICS",
  "SYMBOLS AND HOLIDAYS",
];
const labels: Record<string, string> = {
  "AMERICAN GOVERNMENT": "American Government",
  "AMERICAN HISTORY": "American History",
  "INTEGRATED CIVICS": "Integrated Civics",
  "SYMBOLS AND HOLIDAYS": "Symbols and Holidays",
};
function download(name: string, content: string, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Architecture() {
  return (
    <svg
      className="architecture"
      viewBox="0 0 360 190"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="1.3">
        <path d="M18 163H342M30 156H330M42 149H318L300 139H60ZM55 134H305L277 120H83ZM86 116H274V66H86ZM75 66H285L180 20ZM92 60H268L180 27ZM112 57H248M128 51H232M145 45H215" />
        {[98, 123, 148, 173, 198, 223, 248, 269].map((x) => (
          <g key={x}>
            <path d={`M${x} 72v42m-4-42h8m-8 42h8m-6-39v36m4-36v36`} />
          </g>
        ))}
        <path d="M10 171H350M3 179H357M48 139v-29m-8 29v-20m272 20v-29m8 29v-20" />
      </g>
    </svg>
  );
}
function App() {
  const [page, setPage] = useState<Page>("Overview"),
    [collapsed, setCollapsed] = useState(false),
    [mobile, setMobile] = useState(false);
  const [version, setVersion] = useState<Version>("2025"),
    [special, setSpecial] = useState(false),
    [theme, setTheme] = useState("dark"),
    [locale, setLocale] = useState("en"),
    [size, setSize] = useState("normal");
  const [sessions, setSessions] = useState<Session[]>([]),
    [mastery, setMastery] = useState<Mastery[]>([]),
    [bookmarks, setBookmarks] = useState<string[]>([]),
    [loaded, setLoaded] = useState(false);
  const [session, setSession] = useState<Session | null>(null),
    [pending, setPending] = useState<Assessment | null>(null),
    [transcript, setTranscript] = useState(""),
    [listening, setListening] = useState(false),
    [notice, setNotice] = useState(""),
    [hide, setHide] = useState(false);
  const [search, setSearch] = useState(""),
    [category, setCategory] = useState(""),
    [filter, setFilter] = useState("all"),
    [detail, setDetail] = useState<Question | null>(null);
  const [date, setDate] = useState(""),
    [age, setAge] = useState(""),
    [years, setYears] = useState(""),
    [state, setState] = useState(""),
    [district, setDistrict] = useState(""),
    [mode, setMode] = useState<Session["mode"]>("oral"),
    [practice, setPractice] = useState("random");
  const [rate, setRate] = useState(1),
    [voice, setVoice] = useState(""),
    [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]),
    [speechOn, setSpeechOn] = useState(true);
  const [registry, setRegistry] = useState<RegistryEntry[]>(seedRegistry),
    [regId, setRegId] = useState(""),
    [regAnswer, setRegAnswer] = useState(""),
    [regSource, setRegSource] = useState(""),
    [regDate, setRegDate] = useState(""),
    [regJur, setRegJur] = useState("");
  const [range, setRange] = useState("all");
  const [teacherIds, setTeacherIds] = useState<string[]>([]),
    [, setTick] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const playback = React.useRef(0);
  function speak(text: string, rate = 1, voice = "") {
    const token = ++playback.current;
    setSpeaking("speechSynthesis" in window);
    setPaused(false);
    synthesize(text, rate, voice, () => {
      if (playback.current === token) {
        setSpeaking(false);
        setPaused(false);
      }
    });
  }
  function cancelPlayback() {
    playback.current++;
    setSpeaking(false);
    setPaused(false);
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }
  const committing = React.useRef(false);
  const rec = React.useRef<ReturnType<typeof recognition>>(null);
  useEffect(() => {
    (async () => {
      const prefs = await db.settings.toArray();
      const p = Object.fromEntries(prefs.map((x) => [x.key, x.value]));
      if (p.version) setVersion(p.version as Version);
      if (p.special) setSpecial(true);
      if (p.theme) setTheme(String(p.theme));
      if (p.bookmarks) setBookmarks(p.bookmarks as string[]);
      if (p.locale) setLocale(String(p.locale));
      if (p.size) setSize(String(p.size));
      if (p.eligibility) {
        const profile = p.eligibility as {
          date: string;
          age: string;
          years: string;
          state: string;
          district: string;
        };
        setDate(profile.date);
        setAge(profile.age);
        setYears(profile.years);
        setState(profile.state);
        setDistrict(profile.district);
      }
      if (p.registry)
        setRegistry([
          ...seedRegistry.filter(
            (seed) =>
              !(p.registry as RegistryEntry[]).some(
                (saved) =>
                  saved.id === seed.id && saved.revision === seed.revision,
              ),
          ),
          ...(p.registry as RegistryEntry[]),
        ]);
      setSessions(await db.sessions.toArray());
      setMastery(await db.mastery.toArray());
      const active = await db.sessions
        .filter((s) => !["passed", "failed", "abandoned"].includes(s.phase))
        .last();
      if (active) setSession(active);
      setLoaded(true);
    })().catch(() => {
      setNotice("Local storage could not be opened.");
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) {
      void db.settings.bulkPut(
        Object.entries({
          version,
          special,
          theme,
          bookmarks,
          locale,
          size,
          registry,
        }).map(([key, value]) => ({ key, value })),
      );
    }
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.size = size;
    document.documentElement.lang = locale;
  }, [version, special, theme, bookmarks, locale, size, registry, loaded]);
  useEffect(() => {
    if (!import.meta.env.PROD || !loaded) return;
    const controller = new AbortController();
    void fetch("/api/registry", { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data.schema !== 1 || !Array.isArray(data.registry)) return;
        const entries = (data.registry as RegistryEntry[]).filter(
          (r) =>
            questions.some((q) => q.id === r.id && q.dynamic) &&
            Array.isArray(r.answers) &&
            r.answers.every((a) => typeof a === "string") &&
            typeof r.source === "string" &&
            r.source.startsWith("https://www.uscis.gov/") &&
            Number.isFinite(Date.parse(r.verified)) &&
            Number.isFinite(Date.parse(r.effective)),
        );
        setRegistry((previous) => [
          ...previous,
          ...entries.filter(
            (entry) =>
              !previous.some(
                (old) => old.id === entry.id && old.revision === entry.revision,
              ),
          ),
        ]);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [loaded]);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () => setVoices(speechSynthesis.getVoices());
    update();
    speechSynthesis.addEventListener("voiceschanged", update);
    return () => speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const tr = (text: string) => translate(text, locale);
  function stop() {
    rec.current?.abort();
    rec.current = null;
    setListening(false);
    cancelPlayback();
  }
  function go(p: Page) {
    stop();
    setPage(p);
    setMobile(false);
    setDetail(null);
    setNotice("");
  }
  async function save(s: Session) {
    setSession(s);
    await db.sessions.put(s);
    setSessions(await db.sessions.toArray());
  }
  async function begin(m: Session["mode"], ids?: string[]) {
    stop();
    if (session && !["passed", "failed", "abandoned"].includes(session.phase)) {
      await db.sessions.put({
        ...session,
        phase: "abandoned",
        ended: Date.now(),
      });
    }
    let s = startSession(version, special, m);
    if (ids && !ids.length) {
      setNotice("No questions available for this selection.");
      return;
    }
    if (ids?.length)
      s = {
        ...s,
        custom: true,
        ids: ids.slice(0, config(version, special).max),
      };
    s.snapshots = Object.fromEntries(registry.map((r) => [r.id, r]));
    setPending(null);
    setTranscript("");
    setHide(false);
    setPage("Exam Room");
    await save({ ...s, phase: "awaiting" });
    if (m !== "text" && speechOn)
      speak(questions.find((q) => q.id === s.ids[0])!.question, rate, voice);
  }
  const q = session
    ? questions.find((x) => x.id === session.ids[session.responses.length])
    : undefined;
  function listen() {
    if (listening) {
      rec.current?.stop();
      setListening(false);
      return;
    }
    cancelPlayback();
    const r = recognition();
    if (!r) {
      setNotice(
        "Speech recognition is unavailable in this browser. Type your answer instead.",
      );
      return;
    }
    rec.current = r;
    r.lang = locale === "es" ? "es-US" : "en-US";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      let s = "";
      for (let i = 0; i < e.results.length; i++)
        s += e.results[i][0].transcript + " ";
      setTranscript(s.trim());
    };
    r.onerror = (e) => {
      setNotice(
        "Microphone unavailable (" + e.error + "). You can type your response.",
      );
      setListening(false);
    };
    r.onend = () => setListening(false);
    try {
      setNotice("");
      setListening(true);
      r.start();
    } catch {
      setNotice("Microphone could not start. Type your response instead.");
    }
  }
  async function submit() {
    if (!q || !session || !transcript.trim()) return;
    stop();
    const a = assess(q, transcript, session.snapshots?.[q.id]);
    if (a.status === "review" || a.status === "unavailable") {
      setPending(a);
      await save({ ...session, phase: "review", pending: a });
      return;
    }
    await commit(a, a.status === "correct", false);
  }
  async function commit(a: Assessment, correct: boolean, manual: boolean) {
    if (!q || !session) return;
    const next = finalize(session, q.id, a, correct, manual);
    if (next.responses.length === session.responses.length) return;
    if (committing.current) return;
    committing.current = true;
    try {
      await db.transaction("rw", db.mastery, db.sessions, async () => {
        const old = await db.mastery.get(q.id);
        const sch = schedule(old?.attempts ?? 0, old?.streak ?? 0, correct);
        await db.mastery.put({
          id: q.id,
          ...sch,
          correct: (old?.correct ?? 0) + Number(correct),
        });
        await db.sessions.put(next);
      });
      setMastery(await db.mastery.toArray());
      setSessions(await db.sessions.toArray());
      setSession(next);
      setPending(null);
      setTranscript("");
    } catch {
      setNotice("Could not save your answer. Please try again.");
    } finally {
      committing.current = false;
    }
  }
  async function advance() {
    if (!session) return;
    const next = { ...session, phase: "awaiting" as const };
    await save(next);
    if (next.mode !== "text" && speechOn) {
      const n = questions.find((x) => x.id === next.ids[next.responses.length]);
      if (n) speak(n.question, rate, voice);
    }
  }
  const current = questions.filter(
    (x) => x.version === version && (!special || x.special),
  );
  const done = sessions
    .filter((x) => !x.custom && (x.phase === "passed" || x.phase === "failed"))
    .sort((a, b) => b.started - a.started);
  const ms = mastery.filter((x) => current.some((q) => q.id === x.id));
  const mastered = ms.filter((x) => x.streak >= 3).length;
  const streak = studyStreak(
    sessions.flatMap((s) => s.responses.map((r) => r.at)),
  );
  const due = ms.filter((x) => x.due <= Date.now()).length;
  const attempts = ms.reduce((a, b) => a + b.attempts, 0),
    correct = ms.reduce((a, b) => a + b.correct, 0);
  const readiness = Math.round(
    100 *
      (0.4 * (current.length ? ms.length / current.length : 0) +
        0.4 * (attempts ? correct / attempts : 0) +
        0.2 *
          (done.length
            ? done.filter((x) => x.phase === "passed").length / done.length
            : 0)),
  );
  const cutoff = range === "all" ? 0 : Date.now() - Number(range) * 86400000;
  const analyticsSessions = sessions.filter(
    (s) => s.version === version && s.started >= cutoff,
  );
  const analyticsDone = done.filter(
    (s) => s.version === version && s.started >= cutoff,
  );
  const analyticsResponses = analyticsSessions.flatMap((s) =>
    s.responses.map((r, i) => ({
      ...r,
      mode: s.mode,
      seconds: Math.max(
        0,
        (r.at - (i ? s.responses[i - 1].at : s.started)) / 1000,
      ),
    })),
  );
  const toggleBookmark = (id: string) =>
    setBookmarks((b) =>
      b.includes(id) ? b.filter((x) => x !== id) : [...b, id],
    );
  function pool(kind: string) {
    return current
      .filter((x) =>
        kind === "weak"
          ? ms.some((m) => m.id === x.id && m.streak < 2)
          : kind === "incorrect"
            ? ms.some((m) => m.id === x.id && m.correct < m.attempts)
            : kind === "unseen"
              ? !ms.some((m) => m.id === x.id)
              : kind === "bookmarked"
                ? bookmarks.includes(x.id)
                : kind === "office"
                  ? x.dynamic
                  : kind === "special"
                    ? x.special
                    : kind === "due"
                      ? ms.some((m) => m.id === x.id && m.due <= Date.now())
                      : categories.includes(kind)
                        ? x.category === kind
                        : true,
      )
      .map((x) => x.id)
      .sort(() => Math.random() - 0.5);
  }
  const filtered = questions.filter(
    (x) =>
      x.version === version &&
      (!category || x.category === category) &&
      (filter === "all" ||
        (filter === "special" && x.special) ||
        (filter === "bookmarked" && bookmarks.includes(x.id)) ||
        (filter === "dynamic" && x.dynamic) ||
        (filter === "mastered" &&
          ms.some((m) => m.id === x.id && m.streak >= 3))) &&
      (!search ||
        (x.question + " " + x.answers.join(" "))
          .toLowerCase()
          .includes(search.toLowerCase())),
  );
  const terminal =
    session && ["passed", "failed", "abandoned"].includes(session.phase);
  function startAction() {
    if (session && !terminal) {
      go("Exam Room");
    } else {
      go("Exam Room");
    }
  }
  const titleSub: Record<Page, string> = {
    Overview: "Your citizenship preparation at a glance.",
    "Exam Room": "Practice an oral civics interview at your own pace.",
    "Question Bank": "Explore official civics questions and accepted answers.",
    "Practice Studio": "Build a focused study session.",
    "Review Queue": "Revisit questions when they are due.",
    Performance: "Understand your recorded learning progress.",
    "Exam Eligibility": "Find the examination version that may apply to you.",
    "Answer Updates": "Check answers that can change over time.",
    Settings: "Personalize your study workspace.",
  };
  return (
    <div
      className={
        "app " +
        (collapsed ? "collapsed " : "") +
        (page === "Exam Room" && session && !terminal ? "exam-active" : "")
      }
    >
      <aside className={"sidebar " + (mobile ? "mobile-open" : "")}>
        <div className="brand">
          <div className="brandmark">
            <ShieldCheck size={24} />
          </div>
          <div className="brandtext">
            <strong>CivicsRoom</strong>
            <small>{tr("STUDY WORKSPACE")}</small>
          </div>
          <button
            className="icon collapse"
            aria-label="Toggle sidebar"
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeftClose size={18} />
          </button>
        </div>
        <div className="navlabel">{tr("WORKSPACE")}</div>
        <nav>
          {nav.map(([name, Icon], i) => (
            <React.Fragment key={name}>
              {i === 6 && (
                <div className="navlabel second">{tr("PREFERENCES")}</div>
              )}
              <button
                title={name}
                className={"navitem " + (page === name ? "active" : "")}
                onClick={() => go(name)}
              >
                <Icon size={19} />
                <span>{tr(name)}</span>
                {name === "Review Queue" && due > 0 && <b>{due}</b>}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <div className="sidefoot">
          <div className="localdot" />{" "}
          <span>
            {tr("Local study profile")}
            <small>{tr("Saved on this device")}</small>
          </span>
        </div>
      </aside>
      {mobile && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <main>
        <header className="topbar">
          <button
            className="icon mobilemenu"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumb">
            {tr("Workspace")} <span>/</span> <strong>{tr(page)}</strong>
          </div>
          <div className="topright">
            <span className="fresh">
              <i /> Official study bank
            </span>
            <label className="versionselect">
              <span>{tr("Test version")}</span>
              <select
                aria-label="Test version"
                value={version}
                onChange={(e) => setVersion(e.target.value as Version)}
              >
                <option>2025</option>
                <option>2008</option>
              </select>
              <ChevronDown size={15} />
            </label>
            <button
              className="icon"
              aria-label="Toggle color theme"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
          </div>
        </header>
        <div className="content">
          <div className="pageheading">
            <div>
              <div className="eyebrow">
                <span className="eyeline" /> {tr("CIVICS PREPARATION")}
              </div>
              <h1>{tr(page)}</h1>
              <p>{tr(titleSub[page])}</p>
            </div>
            {page === "Overview" && (
              <div className="datebadge">
                <Clock size={15} />{" "}
                {new Date().toLocaleDateString(locale, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </div>
            )}
          </div>
          {notice && (
            <div role="status" className="notice">
              {notice} <button onClick={() => setNotice("")}>Dismiss</button>
            </div>
          )}
          {page === "Overview" && (
            <>
              <section className="hero">
                <div className="hero-copy">
                  <div className="pill">
                    <ShieldCheck size={14} /> {tr("EXAM PREPARATION")}
                  </div>
                  <h2>{tr("Build interview confidence.")}</h2>
                  <p>
                    {tr(
                      "Rehearse with official civics questions in a realistic oral exam environment.",
                    )}
                  </p>
                  <Button className="primary" onClick={startAction}>
                    <Play size={17} fill="currentColor" />{" "}
                    {tr("Start Mock Exam")} <ArrowRight size={17} />
                  </Button>
                </div>
                <Architecture />
              </section>
              <div className="sectionhead">
                <div>
                  <div className="eyebrow">{tr("YOUR LEARNING")}</div>
                  <h2>{tr("Readiness overview")}</h2>
                </div>
                <button
                  className="textbutton"
                  onClick={() => go("Performance")}
                >
                  View performance <ArrowRight size={16} />
                </button>
              </div>
              <div className="metrics">
                <section className="panel readiness">
                  <div
                    className="ring"
                    style={{
                      background: `conic-gradient(var(--accent) ${readiness}%, var(--track) 0)`,
                    }}
                  >
                    <div>
                      <strong>{readiness}%</strong>
                      <small>{tr("estimate")}</small>
                    </div>
                  </div>
                  <div>
                    <h3>{tr("Readiness score")}</h3>
                    <p>{tr("Based on coverage, accuracy and mock results.")}</p>
                  </div>
                </section>
                <section className="panel metric">
                  <div className="metricicon green">
                    <Target size={20} />
                  </div>
                  <strong>
                    {mastered}
                    <small> / {current.length}</small>
                  </strong>
                  <span>{tr("Questions mastered")}</span>
                </section>
                <section className="panel metric">
                  <div className="metricicon amber">
                    <ClipboardList size={20} />
                  </div>
                  <strong>{due}</strong>
                  <span>{tr("Due for review")}</span>
                </section>
                <section className="panel metric">
                  <div className="metricicon blue">
                    <GraduationCap size={20} />
                  </div>
                  <strong>{done.length}</strong>
                  <span>{tr("Mock exams completed")}</span>
                </section>
              </div>
              <div className="lowergrid">
                <section className="panel categorypanel">
                  <div className="panelhead">
                    <div>
                      <div className="eyebrow">{tr("STUDY COVERAGE")}</div>
                      <h2>{tr("Category mastery")}</h2>
                    </div>
                    <BookOpen size={20} />
                  </div>
                  {categories
                    .filter((c) => current.some((q) => q.category === c))
                    .map((c) => {
                      const pool = current.filter((q) => q.category === c);
                      const n = pool.filter((q) =>
                        ms.some((m) => m.id === q.id && m.streak >= 3),
                      ).length;
                      return (
                        <div className="barrow" key={c}>
                          <div>
                            <span>{labels[c]}</span>
                            <small>
                              {n} / {pool.length}
                            </small>
                          </div>
                          <div className="track">
                            <i
                              style={{ width: (100 * n) / pool.length + "%" }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </section>
                <section className="panel recent">
                  <div className="panelhead">
                    <div>
                      <div className="eyebrow">{tr("EXAM HISTORY")}</div>
                      <h2>{tr("Recent activity")}</h2>
                    </div>
                    <Clock size={20} />
                  </div>
                  <p className="study-streak">
                    {streak} {streak === 1 ? "day" : "days"} study streak
                  </p>
                  {done.length ? (
                    done.slice(0, 4).map((s) => (
                      <div className="history" key={s.id}>
                        <span>{s.version} mock exam</span>
                        <b>{s.phase}</b>
                      </div>
                    ))
                  ) : (
                    <div className="empty">
                      <div className="emptyicon">
                        <ClipboardList size={23} />
                      </div>
                      <strong>{tr("No exams yet")}</strong>
                      <p>{tr("Your completed mock exams will appear here.")}</p>
                      <button className="textbutton" onClick={startAction}>
                        {tr("Enter Exam Room")} <ArrowRight size={16} />
                      </button>
                    </div>
                  )}
                </section>
              </div>
              <div className="tipline">
                <ShieldCheck size={17} />{" "}
                {tr("Independent educational tool. Unaffiliated with USCIS.")}
              </div>
            </>
          )}
          {page === "Exam Room" && (
            <section className="panel workspace">
              {!session || (terminal && session.phase === "abandoned") ? (
                <>
                  <h2>{tr("Choose your examination")}</h2>
                  <p>
                    Practice with the {version} official question bank. Your
                    answers stay on this device.
                  </p>
                  <div className="choices">
                    {(["oral", "assisted", "text"] as const).map((m) => (
                      <button
                        key={m}
                        className={mode === m ? "selected" : ""}
                        onClick={() => setMode(m)}
                      >
                        <strong>
                          {m === "oral"
                            ? "Realistic oral exam"
                            : m === "assisted"
                              ? "Assisted practice"
                              : "Text examination"}
                        </strong>
                        <small>
                          {m === "oral"
                            ? "Listen and respond aloud"
                            : m === "assisted"
                              ? "Immediate learning feedback"
                              : "Type your responses"}
                        </small>
                      </button>
                    ))}
                  </div>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={special}
                      onChange={(e) => setSpecial(e.target.checked)}
                    />{" "}
                    Use 65/20 special consideration questions
                  </label>
                  <button className="primary" onClick={() => void begin(mode)}>
                    <Play size={17} /> {tr("Begin examination")}
                  </button>
                </>
              ) : terminal ? (
                <>
                  <div className="pill">
                    <Check size={15} />{" "}
                    {session.custom
                      ? "Practice complete"
                      : "Simulation complete"}
                  </div>
                  <h2>
                    {session.custom
                      ? "Practice completed"
                      : "Examination " + session.phase}
                  </h2>
                  <p>
                    {session.responses.filter((r) => r.correct).length} correct
                    · {session.responses.filter((r) => !r.correct).length}{" "}
                    incorrect · {session.responses.length} of{" "}
                    {config(session.version, session.special).max} maximum
                    questions
                  </p>
                  <p>
                    Duration{" "}
                    {Math.round(
                      ((session.ended ?? Date.now()) - session.started) / 1000,
                    )}{" "}
                    seconds. This is a simulated result.
                  </p>
                  <p>
                    {session.custom
                      ? "All selected questions completed."
                      : session.phase === "passed"
                        ? "Stopped at the passing threshold."
                        : "Stopped at the incorrect-answer threshold."}
                  </p>
                  <div
                    className="exam-timeline"
                    aria-label="Examination progress timeline"
                  >
                    {session.responses.map((r, i) => (
                      <span
                        key={r.id}
                        className={
                          r.correct ? "timeline-correct" : "timeline-incorrect"
                        }
                        title={
                          "Question " +
                          (i + 1) +
                          ": " +
                          (r.correct ? "Correct" : "Incorrect")
                        }
                      >
                        {i + 1}
                      </span>
                    ))}
                  </div>
                  {session.responses.map((r) => (
                    <div className="answerrow" key={r.id}>
                      <strong>
                        {questions.find((x) => x.id === r.id)?.question}
                      </strong>
                      <p>
                        {r.assessment.original} ·{" "}
                        {r.correct ? "Correct" : "Incorrect"}{" "}
                        {r.manual ? "· Reviewed" : ""}
                      </p>
                      <small>
                        Official answers:{" "}
                        {session.snapshots?.[r.id]?.answers.join(" · ") ??
                          questions
                            .find((x) => x.id === r.id)
                            ?.answers.join(" · ")}
                      </small>
                    </div>
                  ))}
                  <div className="actions">
                    <button
                      onClick={() =>
                        download(
                          "civics-study-report.json",
                          JSON.stringify(session, null, 2),
                        )
                      }
                    >
                      <Download size={16} /> Export report
                    </button>
                    <button
                      onClick={() =>
                        download(
                          "anonymous-study-report.json",
                          JSON.stringify(
                            {
                              version: session.version,
                              custom: !!session.custom,
                              result: session.phase,
                              responses: session.responses.map((r) => ({
                                questionId: r.id,
                                correct: r.correct,
                                reviewed: r.manual,
                              })),
                            },
                            null,
                            2,
                          ),
                        )
                      }
                    >
                      Export anonymized report
                    </button>
                    <button onClick={() => window.print()}>Print</button>
                    <button
                      className="primary"
                      onClick={() => setSession(null)}
                    >
                      New examination
                    </button>
                  </div>
                </>
              ) : (
                q && (
                  <>
                    <div className="exammeta">
                      <span>
                        Question {session.responses.length + 1} of up to{" "}
                        {config(session.version, session.special).max}
                      </span>
                      <span>
                        <Clock size={16} />{" "}
                        {Math.floor((Date.now() - session.started) / 60000)}:
                        {String(
                          Math.floor((Date.now() - session.started) / 1000) %
                            60,
                        ).padStart(2, "0")}
                      </span>
                    </div>
                    <div className="track">
                      <i
                        style={{
                          width:
                            (session.responses.length /
                              config(session.version, session.special).max) *
                              100 +
                            "%",
                        }}
                      />
                    </div>
                    {session.phase === "finalized" ? (
                      <>
                        <h2>Answer saved</h2>
                        {session.mode === "assisted" && (
                          <p>
                            Official answers:{" "}
                            {questions
                              .find(
                                (x) => x.id === session.responses.at(-1)?.id,
                              )
                              ?.answers.join(" · ")}
                          </p>
                        )}
                        <button
                          className="primary"
                          onClick={() => void advance()}
                        >
                          Next question <ArrowRight size={16} />
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="actions">
                          <button
                            onClick={() => speak(q.question, rate, voice)}
                          >
                            <Volume2 size={17} /> {tr("Repeat question")}
                          </button>
                          {speaking && (
                            <button
                              onClick={() => {
                                if (paused) speechSynthesis.resume();
                                else speechSynthesis.pause();
                                setPaused(!paused);
                              }}
                            >
                              <Pause size={16} />{" "}
                              {paused ? "Resume playback" : "Pause playback"}
                            </button>
                          )}
                          {session.mode === "oral" && (
                            <label className="check">
                              <input
                                type="checkbox"
                                checked={hide}
                                onChange={(e) => setHide(e.target.checked)}
                              />{" "}
                              Hide written question
                            </label>
                          )}
                        </div>
                        <p role="status" className="muted">
                          {speaking
                            ? paused
                              ? "Playback paused"
                              : "Examiner speaking"
                            : listening
                              ? "Listening"
                              : "Ready for response"}
                        </p>
                        <h2>{hide ? "Listen to the question" : q.question}</h2>
                        {session.mode !== "text" && (
                          <>
                            <motion.div
                              className={"wave " + (listening ? "live" : "")}
                              aria-label={
                                listening ? "Listening" : "Microphone idle"
                              }
                            >
                              {Array.from({ length: 23 }, (_, i) => (
                                <i
                                  key={i}
                                  style={{
                                    height:
                                      8 + Math.abs(Math.sin(i * 1.7)) * 27,
                                    animationDelay: i * 35 + "ms",
                                  }}
                                />
                              ))}
                            </motion.div>
                            <button onClick={listen}>
                              {listening ? (
                                <Square size={16} />
                              ) : (
                                <Mic size={16} />
                              )}{" "}
                              {listening
                                ? "Stop listening"
                                : "Enable microphone"}
                            </button>
                            <p className="muted">
                              Your browser may send speech to its recognition
                              provider. No recording is saved.
                            </p>
                          </>
                        )}
                        <label className="field">
                          {tr("Your response")}
                          <textarea
                            value={transcript}
                            onChange={(e) => setTranscript(e.target.value)}
                            placeholder="Type or confirm your spoken response"
                          />
                        </label>
                        {session.phase === "review" && (
                          <div className="notice">
                            <strong>Review this response</strong>
                            <p>
                              {pending?.reason ??
                                session.pending?.reason ??
                                "Review the saved response before continuing."}
                            </p>
                            <p>Official guidance: {q.answers.join(" · ")}</p>
                            <div className="actions">
                              <button
                                onClick={() => {
                                  setPending(null);
                                  void save({ ...session, phase: "awaiting" });
                                }}
                              >
                                Edit response
                              </button>
                              <button
                                onClick={() => {
                                  const a =
                                    pending ??
                                    session.pending ??
                                    assess(
                                      q,
                                      transcript,
                                      session.snapshots?.[q.id],
                                    );
                                  void commit(a, true, true);
                                }}
                              >
                                Mark correct
                              </button>
                              <button
                                onClick={() => {
                                  const a =
                                    pending ??
                                    session.pending ??
                                    assess(
                                      q,
                                      transcript,
                                      session.snapshots?.[q.id],
                                    );
                                  void commit(a, false, true);
                                }}
                              >
                                Mark incorrect
                              </button>
                            </div>
                          </div>
                        )}
                        {session.phase !== "review" && (
                          <button
                            className="primary"
                            disabled={!transcript.trim()}
                            onClick={() => void submit()}
                          >
                            Submit response <ArrowRight size={16} />
                          </button>
                        )}
                      </>
                    )}
                    <button
                      className="textbutton danger"
                      onClick={() => {
                        stop();
                        void save({
                          ...session,
                          phase: "abandoned",
                          ended: Date.now(),
                        });
                      }}
                    >
                      Exit examination
                    </button>
                  </>
                )
              )}
            </section>
          )}
          {page === "Question Bank" && (
            <>
              <div className="toolbar">
                <label className="search">
                  <Search size={18} />
                  <input
                    placeholder="Search questions or answers"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">{tr("All categories")}</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {labels[c]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter questions"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">{tr("All questions")}</option>
                  <option value="special">65/20</option>
                  <option value="bookmarked">{tr("Bookmarked")}</option>
                  <option value="dynamic">{tr("Changing answers")}</option>
                  <option value="mastered">{tr("Mastered")}</option>
                </select>
              </div>
              <p className="muted">{filtered.length} questions</p>
              <div className="questionlist">
                {filtered.map((x) => (
                  <div className="panel qrow" key={x.id}>
                    <button className="qopen" onClick={() => setDetail(x)}>
                      <small>
                        Q{x.number} · {labels[x.category] ?? x.category}
                      </small>
                      <strong>{x.question}</strong>
                    </button>
                    <button
                      className="icon"
                      aria-label={"Bookmark question " + x.number}
                      onClick={() => toggleBookmark(x.id)}
                    >
                      <Bookmark
                        size={18}
                        fill={
                          bookmarks.includes(x.id) ? "currentColor" : "none"
                        }
                      />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          {detail && (
            <div className="overlay" onClick={() => setDetail(null)}>
              <section
                role="dialog"
                aria-modal="true"
                aria-label="Question details"
                className="panel dialog"
                onClick={(e) => e.stopPropagation()}
              >
                <small>
                  Official question {detail.number} · {detail.version}
                </small>
                <h2>{detail.question}</h2>
                <button onClick={() => speak(detail.question, rate, voice)}>
                  <Volume2 size={16} /> {tr("Listen")}
                </button>
                <h3>{tr("Official accepted answers")}</h3>
                <ul>
                  {detail.answers.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
                {detail.dynamic && (
                  <p className="notice">
                    Current answers require verification with USCIS.
                  </p>
                )}
                <p>
                  Required answers: {detail.required} ·{" "}
                  {mastery.find((m) => m.id === detail.id)?.attempts ?? 0}{" "}
                  attempts
                </p>
                <a
                  href={
                    detail.version === "2025"
                      ? "https://www.uscis.gov/sites/default/files/document/questions-and-answers/2025-Civics-Test-128-Questions-and-Answers.pdf"
                      : "https://www.uscis.gov/civics-questions-and-answers-2008-version"
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr("View USCIS source ↗")}
                </a>
                <div className="actions">
                  <button onClick={() => toggleBookmark(detail.id)}>
                    <Bookmark size={16} />{" "}
                    {bookmarks.includes(detail.id)
                      ? "Remove bookmark"
                      : "Bookmark"}
                  </button>
                  <button onClick={() => setDetail(null)}>Close</button>
                </div>
              </section>
            </div>
          )}
          {page === "Practice Studio" && (
            <section className="panel workspace">
              <h2>{tr("Build a practice session")}</h2>
              <p>Recall answers before checking the official wording.</p>
              <label className="field">
                {tr("Study focus")}
                <select
                  value={practice}
                  onChange={(e) => setPractice(e.target.value)}
                >
                  {[
                    ["random", "Random questions"],
                    ["weak", "Weakest questions"],
                    ["incorrect", "Previously incorrect"],
                    ["unseen", "Unseen questions"],
                    ["bookmarked", "Bookmarks"],
                    ["office", "Officeholder questions"],
                    ["special", "65/20 focused"],
                    ...categories.map((c) => [c, labels[c]]),
                  ].map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <p>{pool(practice).length} matching questions</p>
              <button
                className="primary"
                disabled={!pool(practice).length}
                onClick={() => void begin("assisted", pool(practice))}
              >
                Start practice <ArrowRight size={16} />
              </button>
              <h3>{tr("Classroom practice")}</h3>
              <p>
                Select questions for an examiner-led session. No student
                identity is required.
              </p>
              <div className="teacherlist">
                {current
                  .filter((x) => !x.dynamic)
                  .map((x) => (
                    <label className="check" key={x.id}>
                      <input
                        type="checkbox"
                        checked={teacherIds.includes(x.id)}
                        onChange={() =>
                          setTeacherIds((a) =>
                            a.includes(x.id)
                              ? a.filter((id) => id !== x.id)
                              : [...a, x.id],
                          )
                        }
                      />
                      {x.number}. {x.question}
                    </label>
                  ))}
              </div>
              <div className="actions">
                <button
                  disabled={!teacherIds.length}
                  onClick={() => void begin("text", teacherIds)}
                >
                  Start classroom session
                </button>
                <button
                  disabled={!teacherIds.length}
                  onClick={() =>
                    download(
                      "question-sheet.txt",
                      teacherIds
                        .map(
                          (id) => questions.find((q) => q.id === id)?.question,
                        )
                        .join("\n\n"),
                      "text/plain",
                    )
                  }
                >
                  Export question sheet
                </button>
              </div>
            </section>
          )}
          {page === "Review Queue" && (
            <section className="panel workspace">
              <h2>{tr("Scheduled reviews")}</h2>
              <p>{due} questions are due for review.</p>
              <button
                className="primary"
                disabled={!due}
                onClick={() => void begin("assisted", pool("due"))}
              >
                Review due questions
              </button>
              {ms
                .filter((m) => m.due <= Date.now())
                .map((m) => (
                  <div className="answerrow" key={m.id}>
                    {questions.find((q) => q.id === m.id)?.question}
                  </div>
                ))}
            </section>
          )}
          {page === "Performance" && (
            <section className="panel workspace">
              <h2>{tr("Learning record")}</h2>
              <p>
                Readiness estimate {readiness}% · {attempts} attempts ·{" "}
                {correct} correct
              </p>
              <p className="muted">
                Estimate weights coverage 40%, answer accuracy 40%, and mock
                pass rate 20%. It is not a prediction of your interview outcome.
              </p>
              <label className="field">
                Date range
                <select
                  value={range}
                  onChange={(e) => setRange(e.target.value)}
                >
                  <option value="all">All time</option>
                  <option value="7">Last 7 days</option>
                  <option value="30">Last 30 days</option>
                  <option value="90">Last 90 days</option>
                </select>
              </label>
              <p className="muted">
                Showing {version} records in the selected range.
              </p>
              <h3>{tr("Accuracy trend")}</h3>
              <React.Suspense fallback={<p>Loading chart…</p>}>
                <ProgressChart sessions={analyticsDone} />
              </React.Suspense>
              <h3>{tr("Examination history")}</h3>
              {analyticsDone.length ? (
                analyticsDone.map((s) => (
                  <div className="history" key={s.id}>
                    <span>
                      {new Date(s.started).toLocaleDateString(locale)} ·{" "}
                      {s.version} · {s.mode}
                    </span>
                    <b>
                      {s.phase} · {s.responses.filter((r) => r.correct).length}/
                      {s.responses.length}
                    </b>
                  </div>
                ))
              ) : (
                <p>No completed examinations yet.</p>
              )}
              <h3>Response performance</h3>
              {(["oral", "text", "assisted"] as const).map((m) => {
                const records = analyticsResponses.filter((r) => r.mode === m);
                return (
                  <p key={m}>
                    {m}:{" "}
                    {records.length
                      ? Math.round(
                          (records.filter((r) => r.correct).length /
                            records.length) *
                            100,
                        ) + "% correct"
                      : "No responses"}{" "}
                    · {records.length} attempts
                  </p>
                );
              })}
              <h3>Time between responses</h3>
              <p className="muted">Includes reading and review time.</p>
              {[
                [0, 15],
                [15, 30],
                [30, 60],
                [60, Infinity],
              ].map(([min, max]) => (
                <div className="barrow" key={min}>
                  <div>
                    {min}–{max === Infinity ? "60+" : max} seconds{" "}
                    <small>
                      {
                        analyticsResponses.filter(
                          (r) => r.seconds >= min && r.seconds < max,
                        ).length
                      }
                    </small>
                  </div>
                  <div className="track">
                    <i
                      style={{
                        width:
                          (analyticsResponses.length
                            ? (analyticsResponses.filter(
                                (r) => r.seconds >= min && r.seconds < max,
                              ).length /
                                analyticsResponses.length) *
                              100
                            : 0) + "%",
                      }}
                    />
                  </div>
                </div>
              ))}
              <h3>{tr("Category accuracy")}</h3>
              {categories.map((c) => {
                const records = analyticsResponses.filter(
                  (m) => questions.find((q) => q.id === m.id)?.category === c,
                );
                const a = records.length,
                  b = records.filter((r) => r.correct).length;
                return (
                  <div className="barrow" key={c}>
                    <div>
                      {labels[c]}{" "}
                      <small>
                        {a ? Math.round((b / a) * 100) + "%" : "No attempts"}
                      </small>
                    </div>
                    <div className="track">
                      <i style={{ width: (a ? (b / a) * 100 : 0) + "%" }} />
                    </div>
                  </div>
                );
              })}
              <h3>Frequently missed questions</h3>
              {Array.from(
                new Set(
                  analyticsResponses.filter((r) => !r.correct).map((r) => r.id),
                ),
              )
                .map((id) => ({
                  id,
                  count: analyticsResponses.filter(
                    (r) => r.id === id && !r.correct,
                  ).length,
                }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 10)
                .map((r) => (
                  <div className="answerrow" key={r.id}>
                    {questions.find((q) => q.id === r.id)?.question} · {r.count}{" "}
                    missed
                  </div>
                ))}
            </section>
          )}
          {page === "Exam Eligibility" && (
            <section className="panel workspace">
              <h2>{tr("Find your test version")}</h2>
              <p>
                Use your information at the time of filing. Leave unknown fields
                blank.
              </p>
              <label className="field">
                {tr("N-400 filing date")}
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <div className="formgrid">
                <label className="field">
                  {tr("Age at filing")}
                  <input
                    type="number"
                    min="0"
                    max="120"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                  />
                </label>
                <label className="field">
                  {tr("Years as permanent resident")}
                  <input
                    type="number"
                    min="0"
                    max="120"
                    value={years}
                    onChange={(e) => setYears(e.target.value)}
                  />
                </label>
              </div>
              <label className="field">
                {tr("State of residence")}
                <input
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Optional"
                />
              </label>
              <label className="field">
                Congressional district
                <input
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Optional"
                />
              </label>
              <label className="field">
                {tr("Study language")}
                <select
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                >
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                </select>
              </label>
              <div className="notice">
                {date ? (
                  <>
                    Your filing date indicates the{" "}
                    {eligibility(date, +age, +years).version} test.{" "}
                    {age && years && eligibility(date, +age, +years).special
                      ? "You may qualify for 65/20 special consideration."
                      : "65/20 generally requires age 65 and 20 years of permanent residence at filing."}
                  </>
                ) : (
                  "Select a filing date to see a suggested version."
                )}
              </div>
              <button
                className="primary"
                disabled={!date}
                onClick={() => {
                  const e = eligibility(date, +age, +years);
                  void db.settings.put({
                    key: "eligibility",
                    value: { date, age, years, state, district },
                  });
                  setVersion(e.version!);
                  setSpecial(!!age && !!years && e.special);
                  go("Overview");
                }}
              >
                {tr("Use suggested settings")}
              </button>
              {date && (
                <p>
                  Standard test:{" "}
                  {eligibility(date, +age, +years).version === "2025"
                    ? "12 correct out of up to 20"
                    : "6 correct out of up to 10"}
                  . Special consideration uses 6 correct out of up to 10.
                </p>
              )}
              <p className="muted">
                This is educational guidance. Language exemptions have separate
                requirements. Consult USCIS for your circumstances.
              </p>
              <a href="https://www.uscis.gov/policymanual/HTML/PolicyManual-Volume12-PartE-Chapter2.html">
                USCIS policy manual ↗
              </a>
            </section>
          )}
          {page === "Answer Updates" && (
            <section className="panel workspace">
              <h2>{tr("Changing answers")}</h2>
              <p>
                Verify answers against current official sources. Unverified
                answers require manual review. Saved revisions are kept on this
                device.
              </p>
              <a
                className="primary"
                href="https://www.uscis.gov/citizenship/testupdates"
                target="_blank"
                rel="noreferrer"
              >
                {tr("Open USCIS updates ↗")}
              </a>
              <h3>{tr("Record a verified answer")}</h3>
              <label className="field">
                {tr("Question")}
                <select
                  value={regId}
                  onChange={(e) => setRegId(e.target.value)}
                >
                  <option value="">Choose a question</option>
                  {questions
                    .filter((q) => q.version === version && q.dynamic)
                    .map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.number}. {q.question}
                      </option>
                    ))}
                </select>
              </label>
              <label className="field">
                {tr("Accepted answers, one per line")}
                <textarea
                  value={regAnswer}
                  onChange={(e) => setRegAnswer(e.target.value)}
                />
              </label>
              <label className="field">
                {tr("Official source URL")}
                <input
                  type="url"
                  value={regSource}
                  onChange={(e) => setRegSource(e.target.value)}
                  placeholder="https://www.uscis.gov/…"
                />
              </label>
              <label className="field">
                {tr("Effective date")}
                <input
                  type="date"
                  value={regDate}
                  onChange={(e) => setRegDate(e.target.value)}
                />
              </label>
              <label className="field">
                {tr("Jurisdiction")}
                <input
                  value={regJur}
                  onChange={(e) => setRegJur(e.target.value)}
                  placeholder="United States or state and district"
                />
              </label>
              <button
                className="primary"
                disabled={
                  !regId ||
                  !regAnswer.trim() ||
                  !regDate ||
                  !regJur.trim() ||
                  !/^https:\/\/(www\.)?(uscis\.gov|[a-z0-9.-]+\.gov)\//i.test(
                    regSource,
                  ) ||
                  regDate > new Date().toISOString().slice(0, 10)
                }
                onClick={() => {
                  const entry: RegistryEntry = {
                    id: regId,
                    answers: regAnswer
                      .split("\n")
                      .map((x) => x.trim())
                      .filter(Boolean),
                    source: regSource,
                    verified: new Date().toISOString(),
                    effective: regDate,
                    jurisdiction: regJur,
                    revision: String(Date.now()),
                  };
                  setRegistry((r) => [...r, entry]);
                  setRegAnswer("");
                  setNotice(
                    "Verified revision saved. Confirm the source and jurisdiction before using it.",
                  );
                }}
              >
                Save reviewed revision
              </button>
              <h3>{tr("Revision history")}</h3>
              {registry.length ? (
                registry
                  .slice()
                  .reverse()
                  .map((r) => (
                    <div className="answerrow" key={r.id + ":" + r.revision}>
                      <strong>
                        {questions.find((q) => q.id === r.id)?.question}
                      </strong>
                      <p>
                        {r.answers.join(" · ")} · {r.jurisdiction}
                      </p>
                      <small>
                        Verified{" "}
                        {new Date(r.verified).toLocaleDateString(locale)} ·{" "}
                        <a href={r.source} target="_blank" rel="noreferrer">
                          Source ↗
                        </a>
                      </small>
                    </div>
                  ))
              ) : (
                <p>No locally verified revisions.</p>
              )}
            </section>
          )}
          {page === "Settings" && (
            <section className="panel workspace">
              <h2>{tr("Appearance and speech")}</h2>
              <label className="field">
                {tr("Theme")}
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="dark">{tr("Dark")}</option>
                  <option value="light">{tr("Light")}</option>
                </select>
              </label>
              <label className="field">
                {tr("Text size")}
                <select value={size} onChange={(e) => setSize(e.target.value)}>
                  <option value="normal">{tr("Standard")}</option>
                  <option value="large">{tr("Large")}</option>
                </select>
              </label>
              <label className="field">
                {tr("Interface language")}
                <select
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                >
                  <option value="en">English</option>
                  <option value="es">Español</option>
                </select>
              </label>
              <label className="field">
                {tr("Voice")}
                <select
                  value={voice}
                  onChange={(e) => setVoice(e.target.value)}
                >
                  <option value="">{tr("Device default")}</option>
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {tr("Speaking rate")}
                <input
                  type="range"
                  min=".6"
                  max="1.5"
                  step=".1"
                  value={rate}
                  onChange={(e) => setRate(+e.target.value)}
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={speechOn}
                  onChange={(e) => setSpeechOn(e.target.checked)}
                />{" "}
                Read questions automatically
              </label>
              <h3>{tr("Local data")}</h3>
              <div className="actions">
                <button
                  onClick={async () =>
                    download(
                      "civicsroom-backup.json",
                      JSON.stringify(
                        {
                          schema: 1,
                          sessions: await db.sessions.toArray(),
                          mastery: await db.mastery.toArray(),
                          settings: await db.settings.toArray(),
                        },
                        null,
                        2,
                      ),
                    )
                  }
                >
                  <Download size={16} /> {tr("Export backup")}
                </button>
                <label className="upload">
                  <Upload size={16} /> {tr("Import backup")}
                  <input
                    type="file"
                    accept=".json"
                    onChange={async (e) => {
                      try {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const b = JSON.parse(await f.text());
                        if (
                          b.schema !== 1 ||
                          !Array.isArray(b.sessions) ||
                          !Array.isArray(b.mastery) ||
                          !Array.isArray(b.settings) ||
                          !b.sessions.every(
                            (s: Session) =>
                              typeof s.id === "string" &&
                              Array.isArray(s.ids) &&
                              Array.isArray(s.responses),
                          ) ||
                          !b.mastery.every(
                            (m: Mastery) =>
                              typeof m.id === "string" &&
                              Number.isFinite(m.attempts),
                          )
                        )
                          throw Error();
                        await db.transaction(
                          "rw",
                          db.sessions,
                          db.mastery,
                          db.settings,
                          async () => {
                            await db.sessions.bulkPut(b.sessions);
                            await db.mastery.bulkPut(b.mastery);
                            await db.settings.bulkPut(b.settings);
                          },
                        );
                        location.reload();
                      } catch {
                        setNotice("Invalid backup file.");
                      }
                    }}
                  />
                </label>
                <button
                  className="danger"
                  onClick={async () => {
                    if (confirm("Delete all local learning data?")) {
                      await db.delete();
                      location.reload();
                    }
                  }}
                >
                  Delete local data
                </button>
              </div>
            </section>
          )}
        </div>
      </main>
      <nav className="bottomnav">
        {nav.slice(0, 4).map(([name, Icon]) => (
          <button
            key={name}
            className={page === name ? "active" : ""}
            onClick={() => go(name)}
          >
            <Icon size={20} />
            <span>{tr(name)}</span>
          </button>
        ))}
        <button onClick={() => setMobile(!mobile)}>
          <Menu size={20} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  window.addEventListener(
    "load",
    () => void navigator.serviceWorker.register("/sw.js"),
  );
