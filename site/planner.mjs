export const priorities = ["Critical", "High", "Medium", "Low"];
export const capacity = (p) => Math.floor((p.hours * p.availability) / 100);
export const total = (items) => items.reduce((sum, t) => sum + t.hours, 0);
export const assigned = (tasks, id) => tasks.filter((t) => t.owner === id);
export const tasksFor = (plan, sprint) =>
  plan.tasks.filter((t) => t.sprint === sprint);
export function skills(value) {
  const seen = new Map();
  for (const skill of value.split(",").map((x) => x.trim())) {
    if (skill && !seen.has(skill.toLowerCase()))
      seen.set(skill.toLowerCase(), skill);
  }
  return [...seen.values()];
}
export function match(t, p) {
  const knows = new Set(p.skills.map((x) => x.toLowerCase()));
  return t.skills.filter((x) => knows.has(x.toLowerCase()));
}
export function predict(model, t, p) {
  const x = [
    Math.fround(match(t, p).length / t.skills.length),
    Math.fround(p.availability / 100),
  ];
  return (
    model.trees.reduce((sum, node) => {
      while (Array.isArray(node)) node = node[x[node[0]] <= node[1] ? 2 : 3];
      return sum + node;
    }, 0) / model.trees.length
  );
}
export function candidates(plan, t, model) {
  const tasks = tasksFor(plan, t.sprint).filter((x) => x.id !== t.id);
  return plan.people
    .map((p) => {
      const left = capacity(p) - total(assigned(tasks, p.id));
      const hits = match(t, p),
        fit = predict(model, t, p);
      return {
        p,
        left,
        hits,
        fit,
        score:
          (0.5 * hits.length) / t.skills.length +
          0.25 * fit +
          (0.25 * (left - t.hours)) / Math.max(1, capacity(p)),
      };
    })
    .sort((a, b) => b.score - a.score || a.p.id.localeCompare(b.p.id));
}
export function reason(plan, t, model) {
  const eligible = candidates(plan, t, model).filter((c) => c.hits.length);
  if (!eligible.length) return "No matching skills";
  if (!eligible.some((c) => c.left >= t.hours)) return "Insufficient hours";
  return "Ready to assign";
}
export function auto(plan, sprint, model) {
  const next = structuredClone(plan);
  const tasks = tasksFor(next, sprint).filter((t) => !t.locked);
  for (const t of tasks) t.owner = "";
  const choices = new Map(
    tasks.map((t) => [
      t.id,
      next.people.filter((p) => match(t, p).length && capacity(p) >= t.hours)
        .length,
    ]),
  );
  tasks.sort(
    (a, b) =>
      priorities.indexOf(a.priority) - priorities.indexOf(b.priority) ||
      choices.get(a.id) - choices.get(b.id) ||
      b.hours - a.hours ||
      a.id.localeCompare(b.id),
  );
  // Reserve scarce capacity only as a tie-break among equally skilled candidates.
  const reserves = new Map();
  for (const t of tasks) {
    if (choices.get(t.id) !== 1) continue;
    const only = next.people.find(
      (p) => match(t, p).length && capacity(p) >= t.hours,
    );
    reserves.set(only.id, (reserves.get(only.id) || 0) + t.hours);
  }
  for (const task of tasks) {
    const available = candidates(next, task, model).filter(
      (c) => c.hits.length && c.left >= task.hours,
    );
    const best =
      available.find(
        (c) =>
          c.hits.length >= available[0].hits.length &&
          c.left - task.hours >= (reserves.get(c.p.id) || 0),
      ) || available[0];
    if (best && choices.get(task.id) === 1)
      reserves.set(best.p.id, reserves.get(best.p.id) - task.hours);
    task.owner = best?.p.id || "";
  }
  // Free a specialist by relocating one unlocked task without losing skill coverage.
  for (const task of tasks.filter((t) => !t.owner)) {
    for (const target of candidates(next, task, model)) {
      if (!target.hits.length) continue;
      if (target.left >= task.hours) {
        task.owner = target.p.id;
        break;
      }
      const movable = tasks.filter(
        (t) => t.owner === target.p.id && t.hours + target.left >= task.hours,
      );
      for (const existing of movable) {
        const coverage = match(existing, target.p).length;
        const other = candidates(next, existing, model).find(
          (c) =>
            c.p.id !== target.p.id &&
            c.left >= existing.hours &&
            c.hits.length >= coverage,
        );
        if (other) {
          existing.owner = other.p.id;
          task.owner = target.p.id;
          break;
        }
      }
      if (task.owner) break;
    }
  }
  return validate(next);
}
export function validate(plan) {
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const integer = (v, min, max) =>
    Number.isSafeInteger(v) && v >= min && v <= max;
  const label = (v) => typeof v === "string" && v.trim() && v.length <= 150;
  const validId = (v) =>
    typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);
  check(
    [plan?.sprints, plan?.people, plan?.tasks].every(Array.isArray),
    "Choose a Sprintwise JSON backup.",
  );
  const { sprints, people, tasks } = plan;
  check(
    sprints.length &&
      sprints.every((s) => integer(s, 1, 9999)) &&
      new Set(sprints).size === sprints.length,
    "Check sprint numbers.",
  );
  for (const list of [people, tasks]) {
    check(new Set(list.map((i) => i.id)).size === list.length, "Duplicate ID.");
    for (const i of list)
      check(
        validId(i.id) &&
          Array.isArray(i.skills) &&
          i.skills.length &&
          i.skills.every(label) &&
          skills(i.skills.join(",")).length === i.skills.length,
        "Each item needs an ID and at least one skill.",
      );
  }
  for (const p of people)
    check(
      label(p.name) &&
        label(p.role) &&
        integer(p.hours, 1, 168) &&
        integer(p.availability, 0, 100),
      "Check name, role, hours and availability.",
    );
  for (const t of tasks) {
    check(
      label(t.title) &&
        sprints.includes(t.sprint) &&
        integer(t.hours, 1, 9999) &&
        priorities.includes(t.priority) &&
        typeof t.locked === "boolean",
      "Check the task details.",
    );
    check(
      t.owner === "" ? !t.locked : people.some((p) => p.id === t.owner),
      "Select a valid team member.",
    );
  }
  for (const s of sprints)
    for (const p of people) {
      const used = total(assigned(tasksFor(plan, s), p.id));
      check(
        used <= capacity(p),
        p.name +
          " is over capacity by " +
          (used - capacity(p)) +
          "h in sprint " +
          s +
          ". Reassign work or increase capacity.",
      );
    }
  return plan;
}
export function csv(plan, model) {
  const rows = [
    [
      "Sprint",
      "Task ID",
      "Title",
      "Priority",
      "Required skills",
      "Hours",
      "Member ID",
      "Assignee",
      "Matched skills",
      "Weekly capacity",
      "Assignment",
      "Note",
    ],
  ];
  for (const t of plan.tasks) {
    const p = plan.people.find((x) => x.id === t.owner);
    const hits = p ? match(t, p) : [];
    rows.push([
      t.sprint,
      t.id,
      t.title,
      t.priority,
      t.skills.join(", "),
      t.hours,
      t.owner,
      p?.name || "",
      hits.join(", "),
      p ? capacity(p) : "",
      p ? (t.locked ? "Manual" : "Suggested") : "Unassigned",
      p
        ? hits.length < t.skills.length
          ? "Review skill gap"
          : ""
        : reason(plan, t, model),
    ]);
  }
  const quote = (v) =>
    '"' +
    String(v)
      .replace(/^(?=\s*[=+@-])/, "'")
      .replaceAll('"', '""') +
    '"';
  return rows.map((row) => row.map(quote).join(",")).join("\r\n") + "\r\n";
}
