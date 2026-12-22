import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { demo } from "../site/demo.mjs";
import {
  assigned,
  auto,
  capacity,
  csv,
  match,
  reason,
  tasksFor,
  total,
  validate,
  skills,
} from "../site/planner.mjs";
const load = (name) =>
  JSON.parse(
    readFileSync(new URL("../site/" + name + ".json", import.meta.url)),
  );
const model = load("model");
const schedule = (p) => auto(p, 1, model);
test("capstone assignments fit each sprint and have a skill in common", () => {
  let p = validate(load("sample"));
  assert.equal(p.tasks.length, 150);
  for (const s of p.sprints) {
    p = auto(p, s, model);
    for (const person of p.people) {
      const tasks = assigned(tasksFor(p, s), person.id);
      assert.ok(total(tasks) <= capacity(person));
      assert.ok(tasks.every((t) => match(t, person).length > 0));
    }
  }
  assert.equal(p.tasks.filter((t) => t.owner).length, 148);
  assert.ok(
    p.tasks
      .filter((t) => !t.owner)
      .every((t) => reason(p, t, model) === "Insufficient hours"),
  );
});
test("read-only preview, deterministic results and separate sprints", () => {
  const input = demo(),
    before = demo(),
    p = schedule(input);
  assert.deepEqual(input, before);
  assert.deepEqual(p, schedule(p));
  assert.deepEqual(tasksFor(p, 2), tasksFor(before, 2));
});
test("protect scarce skills and flag unsupported work", () => {
  const p = schedule(demo());
  const open = tasksFor(p, 1).filter((t) => !t.owner);
  assert.deepEqual(
    open.map((t) => t.title),
    ["Localize confirmation emails"],
  );
  assert.equal(reason(p, open[0], model), "No matching skills");
});
test("locked assignments stay put even if the planner chose a different skill", () => {
  const p = demo();
  Object.assign(p.tasks[0], { owner: "P2", locked: true, hours: 6 });
  assert.equal(schedule(p).tasks[0].owner, "P2");
});
test("reject capacity reductions which invalidate assigned work", () => {
  const p = demo();
  p.people[0].availability = 0;
  assert.throws(() => validate(p), /over capacity/);
});
test("critical work before low priority and hours reset on next sprint", () => {
  const p = demo();
  p.people = p.people.slice(0, 1);
  p.people[0].hours = 10;
  p.people[0].availability = 80;
  p.tasks = ["Low", "Critical", "Medium"].map((priority, i) => ({
    ...p.tasks[0],
    priority,
    owner: "",
    id: "t" + i,
    hours: 8,
    sprint: i === 2 ? 2 : 1,
  }));
  assert.deepEqual(
    auto(schedule(p), 2, model).tasks.map((t) => t.owner),
    ["", "P0", "P0"],
  );
});
test("invalid backup data fails validation", () => {
  for (const mod of [
    { hours: -1 },
    { skills: [] },
    { sprint: 8 },
    { owner: "ghost" },
    { id: '"bad' },
    { id: "SW-102" },
  ]) {
    const p = demo();
    Object.assign(p.tasks[0], mod);
    assert.throws(() => validate(p));
  }
});
test("skill names are trimmed and case insensitive", () => {
  assert.deepEqual(skills(" SQL, sql , Python, "), ["SQL", "Python"]);
  assert.deepEqual(match({ skills: ["sql"] }, { skills: ["SQL"] }), ["sql"]);
});
test("CSV handles commas, quotes and spreadsheet formula prefixes", () => {
  const p = demo();
  p.tasks[0].title = '=SUM("x",1)';
  assert.ok(csv(p, model).includes(`"'=SUM(""x"",1)"`));
});
test("empty team leaves work unassigned", () => {
  const p = demo();
  p.people = [];
  for (const t of p.tasks) t.owner = "";
  assert.equal(schedule(p).tasks.filter((t) => t.owner).length, 0);
});
