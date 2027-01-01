import { lookup } from "./search";
export const offline = document.body.dataset.mode === "browser";
export type Stage = "queued" | "in_review" | "incomplete" | "reviewed";
export type Intake = {
  reference: string;
  category: "visit" | "hospital";
  rupees: number;
  documents: string[];
};
export type Claim = Intake & {
  id: string;
  stage: Stage;
  history: { stage: Stage; recorded: string }[];
};
export const required = (type: string) => [
  "invoice",
  type === "visit" ? "prescription" : "discharge_summary",
];
const key = "benefitslab.demo.v3";
async function api(route: string, body?: object) {
  const response = await fetch(
    route,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!response.ok) {
    const err = await response.json();
    throw Error(
      typeof err.detail === "string"
        ? err.detail
        : "Check the reference and amount.",
    );
  }
  return response.json();
}
function samples(): Claim[] {
  const amounts = [
    12450, 1850, 32800, 2250, 950, 18700, 3400, 4600, 23000, 1650, 14200, 740,
  ];
  const stages: Stage[] = [
    "in_review",
    "queued",
    "incomplete",
    "reviewed",
    "in_review",
    "queued",
    "reviewed",
    "queued",
    "incomplete",
    "reviewed",
    "in_review",
    "reviewed",
  ];
  return amounts.map((rupees, i) => {
    const category = i === 0 || rupees > 10000 ? "hospital" : "visit",
      stage = stages[i],
      reference = "DEMO-" + (1048 - i);
    const steps: Stage[] =
      stage === "incomplete"
        ? [stage]
        : stage === "queued"
          ? [stage]
          : stage === "in_review"
            ? ["queued", stage]
            : ["queued", "in_review", stage];
    return {
      id: reference,
      reference,
      category,
      rupees,
      stage,
      documents: required(category).slice(0, stage === "incomplete" ? 1 : 2),
      history: steps.map((stage, j) => ({
        stage,
        recorded: new Date(
          Date.now() - (i * 525 + 75 - j * 26) * 60000,
        ).toISOString(),
      })),
    };
  });
}
export async function list(): Promise<Claim[]> {
  if (!offline) return api("/desk/claims");
  const saved = localStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  const rows = samples();
  localStorage.setItem(key, JSON.stringify(rows));
  return rows;
}
export async function save(data: Intake, previous?: Claim): Promise<Claim> {
  if (!offline)
    return previous
      ? api(
          "/desk/claims/" +
            previous.id +
            (previous.stage === "incomplete" ? "/complete" : "/advance"),
          {},
        )
      : api("/desk/claims", data);
  const rows = await list(),
    prior = rows.find((c) => c.reference === data.reference);
  if (!previous && prior) {
    if (
      prior.rupees === data.rupees &&
      prior.category === data.category &&
      prior.documents.join() === data.documents.join()
    )
      return prior;
    throw Error("Reference already in use. Choose another number.");
  }
  if (previous && prior?.stage !== previous.stage)
    throw Error("Claim changed. Reload to see the latest status.");
  const stage: Stage = previous
    ? previous.stage === "queued"
      ? "in_review"
      : previous.stage === "in_review"
        ? "reviewed"
        : "queued"
    : data.documents.length === 2
      ? "queued"
      : "incomplete";
  const row = {
    ...data,
    id: data.reference,
    stage,
    documents: previous ? required(data.category) : data.documents,
    history: [
      ...(previous?.history || []),
      { stage, recorded: new Date().toISOString() },
    ],
  };
  localStorage.setItem(
    key,
    JSON.stringify(
      previous ? rows.map((c) => (c.id === row.id ? row : c)) : [row, ...rows],
    ),
  );
  return row;
}
export async function search(question: string) {
  return offline ? lookup(question) : api("/lens/search", { question });
}
