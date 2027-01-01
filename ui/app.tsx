import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  BookOpen,
  History,
  Download,
  Plus,
  Search,
  ArrowRight,
  Check,
  Hospital,
  Stethoscope,
  ChevronRight,
  ChevronLeft,
  X,
  FileText,
  Clock3,
  CheckCircle2,
  ArrowUpDown,
  FolderOpen,
  Database,
  ArrowUpRight,
} from "lucide-react";
import {
  list,
  save,
  search,
  offline,
  required,
  Claim,
  Intake,
  Stage,
} from "./data";
import { ids, passages } from "./search";
const money = (n: number) => "₹" + n.toLocaleString("en-IN");
const date = (s: string, full = false) =>
  new Date(
    s.endsWith("Z") || s.includes("+") ? s : s.replace(" ", "T") + "Z",
  ).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    ...(full ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
const names = {
  queued: "Queued",
  in_review: "In review",
  incomplete: "Missing docs",
  reviewed: "Reviewed",
};
const verbs = {
  queued: "Ready for review",
  in_review: "Review started",
  incomplete: "Documents missing",
  reviewed: "Review completed",
};
const label = (c: Claim) =>
  c.category === "visit" ? "Clinic visit" : "Hospital stay";
const types = {
  invoice: "Invoice",
  prescription: "Prescription",
  discharge_summary: "Discharge summary",
};
function Badge({ s }) {
  return <span className={"badge " + s}>{names[s]}</span>;
}
function download(rows: Claim[]) {
  const text = [
    "Reference,Type,Amount (INR),Status,Received (UTC)",
    ...rows.map((c) =>
      [
        c.reference,
        label(c),
        c.rupees,
        names[c.stage],
        c.history[0].recorded,
      ].join(","),
    ),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = "BenefitsLab-claims.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Handbook() {
  const [q, Q] = state(""),
    [result, R] = state(null);
  return (
    <section className="panel book">
      <h2>Sample benefits handbook</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            R(await search(q.trim()));
          } catch {
            R({ passage: "Search failed. Try again." });
          }
        }}
      >
        <input
          required
          minLength={2}
          maxLength={400}
          placeholder="What do I need for a hospital stay?"
          aria-label="Policy question"
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            R(null);
          }}
        />
        <button className="primary">
          <Search />
          Search
        </button>
      </form>
      {result && (
        <article className="answer">
          {result.section && <strong>§ {result.section} </strong>}
          {result.passage}
        </article>
      )}
      {ids.map((id, i) => (
        <article key={id}>
          <b>§ {id}</b>
          {passages[i]}
        </article>
      ))}
    </section>
  );
}
function App() {
  const [rows, Rows] = state<Claim[]>([]),
    [id, Id] = state(""),
    [tab, Tab] = state(0),
    [filter, F] = state("all"),
    [q, Q] = state(""),
    [page, P] = state(0),
    [order, O] = state(0),
    [modal, M] = state(false),
    [open, Open] = state(false),
    [error, E] = state(""),
    [busy, B] = state(false),
    [type, T] = state("visit");
  useEffect(() => {
    list()
      .then(Rows)
      .catch(() =>
        E("Could not load claims. Check your connection or browser storage."),
      );
  }, []);
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") {
        M(false);
        Open(false);
        E("");
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const visible = rows.filter(
    (c) =>
      (filter === "all" || filter === c.stage) &&
      [c.reference, label(c), String(c.rupees)]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  if (order) visible.sort((a, b) => order * (a.rupees - b.rupees));
  const chunk = visible.slice(page * 7, page * 7 + 7),
    c = chunk.find((c) => c.id === id) || chunk[0];
  function reset() {
    P(0);
    Q("");
    F("all");
    O(0);
  }
  function select(key) {
    Id(key);
    Open(true);
    E("");
  }
  function jump(row) {
    reset();
    P(Math.floor(rows.indexOf(row) / 7));
    Tab(0);
    select(row.id);
  }
  async function submit(input: Intake, prev?: Claim) {
    B(true);
    E("");
    try {
      const next = await save(input, prev),
        all = await list();
      Rows(all);
      reset();
      Id(next.id);
      P(Math.max(0, Math.floor(all.findIndex((x) => x.id === next.id) / 7)));
      M(false);
      Tab(0);
      Open(true);
    } catch (err) {
      E(err.message);
    } finally {
      B(false);
    }
  }
  const titles = ["Claims", "Policy library", "Activity"];
  return (
    <>
      <header>
        <nav>
          <div className="brand">
            <svg viewBox="0 0 32 32" width="32" height="32" fill="currentColor">
              <path d="M2 5h12a8 8 0 0 1 8 8H10a8 8 0 0 1-8-8M2 16h19a8 8 0 0 1 8 8H10a8 8 0 0 1-8-8" />
              <circle cx="27" cy="8" r="4" />
            </svg>
            BenefitsLab
          </div>
          <div className="navs">
            {[Layers, BookOpen, History].map((Icon, i) => (
              <button
                key={i}
                className={tab === i ? "current" : ""}
                onClick={() => {
                  Tab(i);
                  Open(false);
                }}
              >
                <Icon />
                {titles[i]}
              </button>
            ))}
          </div>
          <div className="account">
            <span>
              <Database />
              {offline ? "Demo workspace" : "Local API"}
            </span>
            <b>NP</b>
          </div>
        </nav>
      </header>
      <main>
        <div className="heading">
          <div>
            <h1>
              {["Claims workspace", "Policy library", "Review activity"][tab]}
            </h1>
            <small>
              {
                [
                  "Check documents and track claims through review.",
                  "Search eight sections of the fictional benefits policy.",
                  "A record of each change in review status.",
                ][tab]
              }
            </small>
          </div>
          {!tab && (
            <div className="actions">
              <button
                disabled={!visible.length}
                onClick={() => download(visible)}
              >
                <Download />
                Export CSV
              </button>
              <button
                className="primary"
                onClick={() => {
                  E("");
                  T("visit");
                  M(true);
                }}
              >
                <Plus />
                New claim
              </button>
            </div>
          )}
        </div>
        {error && !modal && <p role="alert">{error}</p>}
        {tab === 1 ? (
          <Handbook />
        ) : tab === 2 ? (
          <section className="panel events">
            {rows.length === 0 && <p>No activity yet.</p>}
            {rows
              .flatMap((row) => row.history.map((h) => ({ ...h, row })))
              .sort((a, b) => Date.parse(b.recorded) - Date.parse(a.recorded))
              .map(({ row, stage, recorded }, i) => (
                <button key={i} onClick={() => jump(row)}>
                  <Clock3 />
                  <strong>{row.reference}</strong>
                  {verbs[stage]}
                  <small>{date(recorded, true)}</small>
                  <ArrowUpRight />
                </button>
              ))}
          </section>
        ) : (
          <>
            <select
              className="mobileFilter"
              aria-label="Filter status"
              value={filter}
              onChange={(e) => {
                F(e.target.value);
                P(0);
                Open(false);
                Id("");
              }}
            >
              {["all", "queued", "in_review", "incomplete", "reviewed"].map(
                (s) => (
                  <option key={s} value={s}>
                    {names[s] || "All claims"} (
                    {s === "all"
                      ? rows.length
                      : rows.filter((r) => r.stage === s).length}
                    )
                  </option>
                ),
              )}
            </select>
            <div className="tabs">
              {["all", "queued", "in_review", "incomplete", "reviewed"].map(
                (s) => (
                  <button
                    key={s}
                    className={filter === s ? "active" : ""}
                    onClick={() => {
                      F(s);
                      P(0);
                      Open(false);
                      Id("");
                    }}
                  >
                    {names[s] || "All claims"}
                    <b>
                      {s === "all"
                        ? rows.length
                        : rows.filter((r) => r.stage === s).length}
                    </b>
                  </button>
                ),
              )}
            </div>
            <div className="workspace">
              <section className="panel queue">
                <div className="toolbar">
                  <h2>Claim queue</h2>
                  <label className="search">
                    <Search />
                    <input
                      type="search"
                      aria-label="Search claims"
                      placeholder="Search ID, type or amount"
                      value={q}
                      onChange={(e) => {
                        Q(e.target.value);
                        P(0);
                      }}
                    />
                  </label>
                </div>
                <div className="row labels">
                  <span>Claim ID</span>
                  <span>Claim type</span>
                  <span>Received</span>
                  <button onClick={() => O(order === 1 ? -1 : 1)}>
                    Amount {order ? order === 1 ? "↑" : "↓" : <ArrowUpDown />}
                  </button>
                  <span>Status</span>
                </div>
                {chunk.map((row) => (
                  <button
                    key={row.id}
                    className={"row item " + (row.id === c.id ? "chosen" : "")}
                    onClick={() => select(row.id)}
                  >
                    <strong>{row.reference}</strong>
                    <span className="kind">
                      {row.category === "visit" ? (
                        <Stethoscope />
                      ) : (
                        <Hospital />
                      )}
                      {label(row)}
                    </span>
                    <span className="received">
                      {date(row.history[0].recorded)}
                    </span>
                    <b>{money(row.rupees)}</b>
                    <Badge s={row.stage} />
                    <ChevronRight />
                  </button>
                ))}
                {!chunk.length && (
                  <div className="empty">
                    <FolderOpen />
                    <h2>
                      {rows.length ? "No matching claims" : "No claims yet"}
                    </h2>
                    {rows.length ? (
                      <button onClick={reset}>Clear filters</button>
                    ) : (
                      <p>Create a sample claim to start a review.</p>
                    )}
                  </div>
                )}
                <div className="pager">
                  <small>
                    {visible.length ? page * 7 + 1 : 0}–
                    {page * 7 + chunk.length} of {visible.length} claims
                  </small>
                  <button
                    aria-label="Previous page"
                    disabled={!page}
                    onClick={() => P(page - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label="Next page"
                    disabled={page * 7 + 7 >= visible.length}
                    onClick={() => P(page + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </section>
              {c && (
                <aside className={"panel " + (open ? "opened" : "")}>
                  <div className="summary">
                    <svg className="engrave" viewBox="0 0 250 160">
                      {Array.from({ length: 34 }, (_, i) => (
                        <path
                          key={i}
                          d={
                            "M" +
                            (10 + i * 5) +
                            " 175 Q " +
                            (160 + i * 4) +
                            " " +
                            (110 - i * 5) +
                            " 270 " +
                            (97 - i * 4)
                          }
                          fill="none"
                          stroke="currentColor"
                          strokeWidth=".85"
                        />
                      ))}
                    </svg>
                    <div className="line">
                      <strong>{c.reference}</strong>
                      <Badge s={c.stage} />
                      <button
                        className="close"
                        aria-label="Close details"
                        onClick={() => Open(false)}
                      >
                        <X />
                      </button>
                    </div>
                    <h3>{money(c.rupees)}</h3>
                    <div className="kind">
                      {label(c)} <span>·</span>{" "}
                      {date(c.history[0].recorded, true)}
                    </div>
                  </div>
                  <div className="detail">
                    <div className="line">
                      <h2>Documents</h2>
                      <small>{c.documents.length} of 2</small>
                    </div>
                    {required(c.category).map((doc) => (
                      <div className="doc" key={doc}>
                        <FileText />
                        {types[doc]}
                        {c.documents.includes(doc) ? (
                          <CheckCircle2 className="ok" />
                        ) : (
                          <span className="missing">Missing</span>
                        )}
                      </div>
                    ))}
                    <h2 className="history">Review history</h2>
                    {[...c.history].reverse().map((h, i) => (
                      <div className="event" key={i}>
                        <i />
                        {verbs[h.stage]}
                        <small>{date(h.recorded, true)}</small>
                      </div>
                    ))}
                  </div>
                  <div className="bottom">
                    {c.stage === "reviewed" ? (
                      <div className="done">
                        <Check />
                        Review completed
                      </div>
                    ) : (
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => submit(c, c)}
                      >
                        {
                          {
                            queued: "Start review",
                            in_review: "Complete review",
                            incomplete: "Mark missing docs received",
                          }[c.stage]
                        }
                        <ArrowRight />
                      </button>
                    )}
                  </div>
                </aside>
              )}
            </div>
          </>
        )}
        <footer>
          Synthetic data only ·{" "}
          {offline ? "Saved in this browser" : "Stored in the local service"} ·
          Review does not authorise payment.
        </footer>
      </main>
      {modal && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => M(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              submit({
                reference: "DEMO-" + f.get("ref"),
                category: type as Intake["category"],
                rupees: Number(f.get("amount")),
                documents: f.getAll("doc") as string[],
              });
            }}
          >
            <div className="line">
              <h2>New claim</h2>
              <button type="button" aria-label="Close" onClick={() => M(false)}>
                <X />
              </button>
            </div>
            <p>Use sample values only. No personal details or files.</p>
            <label>
              Reference number
              <input
                name="ref"
                required
                pattern="[0-9]{3,8}"
                title="3 to 8 digits"
                inputMode="numeric"
                defaultValue={String(
                  (Math.max(1048, ...rows.map((r) => +r.reference.slice(5))) %
                    99999999) +
                    1,
                )}
              />
            </label>
            <label>
              Claim type
              <select value={type} onChange={(e) => T(e.target.value)}>
                <option value="visit">Clinic visit</option>
                <option value="hospital">Hospital stay</option>
              </select>
            </label>
            <label>
              Amount (₹)
              <input
                name="amount"
                type="number"
                required
                min="1"
                max="10000000"
                placeholder="0"
              />
            </label>
            <strong>Documents received</strong>
            {required(type).map((d) => (
              <label className="checkbox" key={d}>
                <input name="doc" type="checkbox" value={d} />
                {types[d]}
              </label>
            ))}
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              Create claim
              <ArrowRight />
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
