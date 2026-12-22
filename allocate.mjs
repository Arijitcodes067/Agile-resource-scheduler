import { readFileSync, writeFileSync } from "node:fs";
import { auto, csv, validate } from "./site/planner.mjs";
const load = (name) =>
  JSON.parse(
    readFileSync(new URL("./site/" + name + ".json", import.meta.url)),
  );
const model = load("model");
let plan = validate(load("sample"));
for (const sprint of plan.sprints) plan = auto(plan, sprint, model);
writeFileSync(process.argv[2] || "optimal_allocations.csv", csv(plan, model));
console.log(
  plan.tasks.filter((t) => t.owner).length,
  "of",
  plan.tasks.length,
  "tasks assigned",
);
