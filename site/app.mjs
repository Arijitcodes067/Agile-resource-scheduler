import {
  auto,
  candidates,
  capacity,
  assigned,
  match,
  priorities,
  reason,
  skills,
  tasksFor,
  total,
  validate,
  csv,
} from "./planner.mjs";
import { demo } from "./demo.mjs";
const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  app = $("#app");
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const paths = {
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  search: "M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  export: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  auto: "M10 3l2.4 6.6L19 12l-6.6 2.4L10 21l-2.4-6.6L1 12l6.6-2.4zM19 2v6m-3-3h6",
  down: "M6 9l6 6 6-6",
  check: "M4 12l5 5L20 6",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  edit: "M4 16l12-12 4 4-12 12H4zM13 7l4 4",
  settings: "M3 7h5m4 0h9M3 17h9m4 0h5M8 4h4v6H8zM12 14h4v6h-4z",
  calendar: "M3 5h18v16H3zM3 10h18M8 3v4m8-4v4",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  paths[k] +
  '"/></svg>';
const button = (action, label, cls = "", id = "") =>
  `<button data-act="${action}" data-id="${id}" class="${cls}">${label}</button>`;
const option = (v, name, on) =>
  `<option value="${esc(v)}" ${on ? "selected" : ""}>${esc(name)}</option>`;
let model,
  sample,
  plan,
  sprint,
  previous,
  tab = "Plan",
  filter = "All",
  query = "",
  timer,
  stored = true;
const key = "sprintwise-v1";
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify({ plan, sprint }));
    stored = true;
  } catch {
    stored = false;
  }
}
function notify(s) {
  clearTimeout(timer);
  $("#toast").textContent = s;
  timer = setTimeout(() => ($("#toast").textContent = ""), 4000);
}
function commit(next, message, selected = sprint) {
  validate(next);
  previous = { plan, sprint };
  plan = next;
  sprint = selected;
  filter = "All";
  query = "";
  persist();
  dialog.close();
  render();
  notify(message);
}
const fmt = (n) => String(n).padStart(2, "0");
const member = (id) => plan.people.find((p) => p.id === id);
const tasks = () => tasksFor(plan, sprint);
const colors = [
  "#ddd9ff",
  "#c4edee",
  "#ffe1cc",
  "#d9e6ff",
  "#ffd7e9",
  "#e2edc7",
];
function person(p, role = false) {
  if (!p) return '<span class="vacant"><i></i>Unassigned</span>';
  return `<span class="person"><b style="background:${colors[plan.people.indexOf(p) % colors.length]}">${esc(
    p.name
      .split(/[_ ]+/)
      .slice(0, 2)
      .map((x) => x[0])
      .join("")
      .toUpperCase(),
  )}</b><span>${esc(p.name)}${role ? "<small>" + esc(p.role) + "</small>" : ""}</span></span>`;
}
function workload(p, items = tasks()) {
  const used = total(assigned(items, p.id)),
    max = capacity(p);
  return `<div class="load"><div class="row">${person(p)}<span>${used}<small> / ${max}h</small></span></div><div class="bar"><i style="width:${max ? (used / max) * 100 : 0}%;background:${used === max ? "#ef9658" : "#7466f4"}"></i></div></div>`;
}
function stats(items) {
  const used = total(items.filter((t) => t.owner)),
    max = plan.people.reduce((n, p) => n + capacity(p), 0),
    pct = max ? Math.round((100 * used) / max) : 0;
  const open = items.filter((t) => !t.owner),
    crit = open.filter((t) => t.priority === "Critical").length;
  return `<div class="stats">
 <section><div><small>Team capacity</small><strong>${used} <em>/ ${max}h</em></strong><small>${max - used} hours available</small></div><div class="ring" style="--pct:${pct}%"><b>${pct}%</b></div></section>
 <section><div><small>Tasks assigned</small><strong>${items.length - open.length} <em>/ ${items.length}</em></strong><small>${total(items)}h estimated effort</small></div><div class="mini">${priorities
   .map((pr, i) => {
     const a = items.filter((t) => t.priority === pr);
     return `<div title="${pr} · ${a.length} tasks" style="height:${Math.max(5, (62 * a.length) / Math.max(...priorities.map((k) => items.filter((t) => t.priority === k).length), 1))}px"><i style="height:${(100 * a.filter((t) => t.owner).length) / (a.length || 1)}%"></i></div>`;
   })
   .join("")}</div></section>
 <section><div><small>Unassigned work</small><strong>${open.length} <em>tasks</em></strong><small>${total(open)}h outstanding${crit ? " · " + crit + " critical" : ""}</small></div>${button("review", "Review " + icon("arrow"), "light")}</section>
 </div>`;
}
function rows() {
  const items = tasks().filter(
    (t) =>
      (filter === "All" ||
        (filter === "Assigned"
          ? t.owner
          : filter === "Unassigned"
            ? !t.owner
            : t.priority === filter)) &&
      [t.id, t.title, ...t.skills, member(t.owner)?.name]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    items
      .map(
        (
          t,
        ) => `<tr><td>${button("task", esc(t.title) + "<small>" + esc(t.skills.join(" · ")) + "</small>", "title", t.id)}</td><td><span class="priority p${priorities.indexOf(t.priority)}">${t.priority}</span></td>
 <td>${button("assign", person(member(t.owner)) + (t.locked ? icon("lock") : icon("down")), "owner", t.id)}${!t.owner ? "<small>" + reason(plan, t, model) + "</small>" : ""}</td><td>${t.hours}h</td></tr>`,
      )
      .join("") ||
    '<tr><td colspan="4" class="empty">' +
      (tasks().length
        ? "No matching tasks."
        : "Add a task to start planning this sprint.") +
      "</td></tr>"
  );
}
function board() {
  return `<div class="board"><section><div class="row panel"><h2>Sprint tasks</h2><div class="tools"><label class="search">${icon("search")}<input id="query" aria-label="Search tasks" placeholder="Search tasks" value="${esc(query)}"></label><select aria-label="Filter tasks" id="filter">${["All", "Assigned", "Unassigned", ...priorities].map((f) => option(f, f === "All" ? "All tasks" : f, f === filter)).join("")}</select></div></div>
 <div class="scroll"><table><thead><tr><th>Task</th><th>Priority</th><th>Assignee</th><th>Effort</th></tr></thead><tbody>${rows()}</tbody></table></div></section>
 <section class="side"><div class="row"><h2>Team workload</h2><span class="count">${plan.people.length}</span></div>
 ${plan.people.map((p) => button("person", workload(p), "loadBtn", p.id)).join("") || "<p>Add your first team member.</p>"}
 ${button("team", "Manage team " + icon("arrow"), "link")}</section></div>`;
}
function roster() {
  return `<div class="roster">${plan.people.map((p) => `<section><div class="row">${person(p, true)}${button("person", icon("edit") + " Edit", "", p.id)}</div><p>${esc(p.skills.join(" · "))}</p><small>${p.hours}h per week · ${p.availability}% available</small>${workload(p)}</section>`).join("") || "<p>Add people with their skills and weekly availability.</p>"}</div>`;
}
function insights() {
  const m = model.metrics;
  const gaps = tasks().filter(
    (t) => t.owner && match(t, member(t.owner)).length < t.skills.length,
  );
  return `<div class="board"><section class="panel"><h2>Skills to review</h2><p>These assignments cover only some required skills. Select a task to change its owner.</p>${gaps.map((t) => button("assign", esc(t.title) + " · " + esc(member(t.owner).name) + "<small>Missing " + esc(t.skills.filter((x) => !match(t, member(t.owner)).includes(x)).join(", ")) + "</small>", "title gap", t.id)).join("") || "<p>All assigned tasks have full skill coverage.</p>"}
 <h2>Weekly plan</h2>${plan.sprints
   .map((s) => {
     const list = tasksFor(plan, s);
     return button(
       "jump",
       "Sprint " +
         fmt(s) +
         " · " +
         list.filter((t) => t.owner).length +
         " / " +
         list.length +
         " assigned · " +
         total(list.filter((t) => !t.owner)) +
         "h open",
       "title gap",
       s,
     );
   })
   .join("")}</section>
 <section class="panel"><h2>How suggestions work</h2><p>Critical tasks go first. Within each priority, tasks with fewer eligible people go first, then larger tasks.</p><p>Ranking weighs skill coverage (50%), Random Forest score (25%) and remaining capacity after assignment (25%). At least one skill must match. The planner reserves scarce skills and may move unlocked work to make room. Manual choices are locked.</p><h2>Model evaluation</h2><p>Average precision on ${m.testPairs} synthetic pairs from ${m.heldOutTasks} held-out tasks</p><p>Random Forest <b>${m.averagePrecision}</b><br>Skill coverage only <b>${m.coverageBaseline}</b></p><small>This measures agreement with the sample labels. Review suggestions with your team before committing work.</small></section></div>`;
}
function render() {
  app.innerHTML = `<header><div class="wrap row"><div class="brand"><img src="./mark.svg" alt="">Sprintwise</div><nav>${["Plan", "Team", "Insights"].map((t) => button("tab", t, tab === t ? "active" : "", t)).join("")}</nav><div class="tools"><small class="status">${stored ? icon("check") + " Saved locally" : "Unsaved · export backup"}</small>${button("data", icon("settings") + " Workspace")}${button("export", icon("export") + " Export CSV")}</div></div></header>
 <main class="wrap"><div class="row heading"><div><div class="eyebrow">SPRINT PLANNING</div><h1>${tab === "Plan" ? "Sprint board" : tab === "Team" ? "Team members" : "Plan insights"}<select aria-label="Current sprint" id="sprint">${plan.sprints.map((s) => option(s, "Sprint " + fmt(s), s === sprint)).join("")}<option value="new">+ New sprint</option></select></h1></div>
 <div class="tools">${previous ? button("undo", "Undo", "plain") : ""}${tab === "Team" ? button("person", icon("plus") + " Add member", "primary") : button("task", icon("plus") + " Add task") + button("auto", icon("auto") + " Auto-assign", "primary")}</div></div>
 ${stats(tasks())}${tab === "Plan" ? board() : tab === "Team" ? roster() : insights()}
 <footer>One-week sprints · Each member’s available hours reset at the start of a sprint. Changes stay in this browser.</footer></main>`;
}
function modal(title, html, save, submit, extra = "") {
  dialog.innerHTML = `<form><div class="row"><h2>${esc(title)}</h2><button type="button" class="plain" data-act="close" aria-label="Close">${icon("close")}</button></div>${html}<p role="alert"></p><div class="row">${extra || "<span></span>"}${save ? '<button class="primary">' + save + "</button>" : ""}</div></form>`;
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    try {
      submit?.(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      dialog.querySelector("[role=alert]").textContent = err.message;
    }
  };
  if (!dialog.open) dialog.showModal();
}
function field(key, title, value = "", min, max) {
  return `<label>${title}<input required name="${key}" value="${esc(value)}" ${min === undefined ? 'maxlength="150"' : `type="number" min="${min}" max="${max}"`}></label>`;
}
function edit(kind, id) {
  const isTask = kind === "task",
    key = isTask ? "tasks" : "people";
  const item = plan[key].find((i) => i.id === id);
  const data = item || {
    sprint,
    hours: isTask ? 8 : 40,
    skills: [],
    availability: 100,
    priority: "Medium",
    owner: "",
    locked: false,
  };
  const label = isTask ? "task" : "member";
  const fields = isTask
    ? field("title", "Task title", data.title) +
      `<div class="two"><label>Priority<select name="priority">${priorities.map((k) => option(k, k, k === data.priority)).join("")}</select></label><label>Sprint<select name="sprint">${plan.sprints.map((k) => option(k, "Sprint " + fmt(k), k === data.sprint)).join("")}</select></label></div>` +
      field("hours", "Estimated hours", data.hours, 1, 9999)
    : field("name", "Name", data.name) +
      field("role", "Role", data.role) +
      '<div class="two">' +
      field("hours", "Weekly hours", data.hours, 1, 168) +
      field("availability", "Available (%)", data.availability, 0, 100) +
      "</div>";
  modal(
    (id ? "Edit " : "Add ") + label,
    fields +
      field(
        "skills",
        isTask
          ? "Required skills, separated by commas"
          : "Skills, separated by commas",
        data.skills.join(", "),
      ) +
      (isTask && data.owner
        ? '<label class="check"><input type="checkbox" name="clear"> Remove current assignment</label>'
        : ""),
    "Save " + label,
    (form) => {
      const next = structuredClone(plan);
      const changed = {
        id: id || crypto.randomUUID(),
        skills: skills(form.skills),
        hours: Number(form.hours),
      };
      if (isTask)
        Object.assign(changed, {
          title: form.title.trim(),
          priority: form.priority,
          sprint: +form.sprint,
          owner: form.clear ? "" : data.owner,
          locked: !form.clear && data.locked,
        });
      else
        Object.assign(changed, {
          name: form.name.trim(),
          role: form.role.trim(),
          availability: +form.availability,
        });
      if (item) next[key][plan[key].indexOf(item)] = changed;
      else next[key].push(changed);
      commit(next, "Saved " + label, isTask ? changed.sprint : sprint);
    },
    id ? button("remove", "Delete " + label, "danger", id) : "",
  );
  dialog.dataset.kind = kind;
}
function assign(id) {
  const task = plan.tasks.find((t) => t.id === id);
  const options = candidates(plan, task, model);
  modal(
    task.title,
    `<p>${task.hours}h · ${esc(task.skills.join(", "))}</p><p>Manual assignments stay locked during auto-assign. You may override a skill mismatch, but must stay within capacity.</p>
 <label class="pick"><input type="radio" name="owner" value="" ${!task.owner ? "checked" : ""}>Unassigned</label>
 ${options.map(({ p, hits, left }) => `<label class="pick"><input type="radio" name="owner" value="${p.id}" ${task.owner === p.id ? "checked" : ""} ${left < task.hours ? "disabled" : ""}>${person(p)}<small>${hits.length}/${task.skills.length} skills · ${left}h free</small></label>`).join("")}`,
    "Save assignment",
    (form) => {
      const next = structuredClone(plan);
      Object.assign(
        next.tasks.find((t) => t.id === id),
        { owner: form.owner, locked: !!form.owner },
      );
      commit(next, form.owner ? "Manual assignment locked" : "Task unassigned");
    },
    task.locked ? button("unlock", "Unlock", "plain", id) : "",
  );
}
function download(name, body, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function workspace() {
  modal(
    "Workspace",
    `<p>Back up your current plan before switching. JSON restores all sprints, members and manual locks. CSV exports all sprints for reporting.</p>
 <div class="stack">${button("backup", "Download JSON backup")}<label class="import">Restore JSON backup<input id="import" type="file" accept=".json"></label>${button("blank", "Start an empty plan")}${button("sample", "Load capstone dataset · 150 tasks")}${button("demo", "Load product team demo")}</div>`,
  );
}
function replace(next) {
  modal(
    "Replace this workspace?",
    `<p>Load ${next.people.length} members and ${next.tasks.length} tasks? This replaces your local plan. You can undo until your next edit or reload.</p>`,
    "Replace plan",
    () => {
      tab = "Plan";
      commit(next, "Workspace loaded", next.sprints[0]);
    },
  );
}
function jump(s) {
  sprint = s;
  query = "";
  filter = "All";
  tab = "Plan";
  persist();
  render();
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  e.preventDefault();
  const { act, id } = el.dataset;
  switch (act) {
    case "tab":
      tab = id;
      filter = "All";
      query = "";
      render();
      break;
    case "team":
      tab = "Team";
      render();
      break;
    case "review":
      tab = "Plan";
      query = "";
      filter = "Unassigned";
      render();
      break;
    case "jump":
      jump(+id);
      break;
    case "person":
    case "task":
      edit(act, id);
      break;
    case "assign":
      assign(id);
      break;
    case "unlock": {
      const next = structuredClone(plan);
      next.tasks.find((t) => t.id === id).locked = false;
      commit(next, "Assignment unlocked");
      break;
    }
    case "remove": {
      const next = structuredClone(plan),
        isTask = dialog.dataset.kind === "task";
      if (isTask) next.tasks = next.tasks.filter((t) => t.id !== id);
      else {
        next.people = next.people.filter((p) => p.id !== id);
        for (const t of assigned(next.tasks, id))
          Object.assign(t, { owner: "", locked: false });
      }
      modal(
        isTask ? "Delete task?" : "Remove member?",
        isTask
          ? "<p>This removes the task from the sprint.</p>"
          : "<p>Their tasks across all sprints will become unassigned.</p>",
        "Confirm removal",
        () => commit(next, "Removed"),
      );
      break;
    }
    case "auto": {
      const next = auto(plan, sprint, model),
        list = tasksFor(next, sprint);
      const original = tasks();
      const moved = list.filter((t, i) => t.owner !== original[i].owner);
      modal(
        "Auto-assign sprint " + fmt(sprint),
        `<p>Prioritizes urgent work, skill matches and remaining hours. Locked assignments stay in place.</p><strong>${list.filter((t) => t.owner).length} of ${list.length} assigned · ${moved.length} changes</strong>
   ${moved.map((t) => `<div class="gap">${esc(t.title)}<small>${esc(member(plan.tasks.find((k) => k.id === t.id).owner)?.name || "Unassigned")} → ${esc(member(t.owner)?.name || "Unassigned")}</small></div>`).join("")}
   ${list
     .filter((t) => !t.owner)
     .map(
       (t) =>
         `<div class="gap">${esc(t.title)}<small>${reason(next, t, model)}</small></div>`,
     )
     .join("")}`,
        moved.length ? "Apply plan" : "Close",
        () => (moved.length ? commit(next, "Plan updated") : dialog.close()),
      );
      break;
    }
    case "undo":
      if (previous) {
        ({ plan, sprint } = previous);
        previous = null;
        filter = "All";
        query = "";
        persist();
        render();
        notify("Change undone");
      }
      break;
    case "export":
      download("sprint-plan.csv", csv(plan, model), "text/csv;charset=utf-8");
      break;
    case "backup":
      download(
        "sprintwise.json",
        JSON.stringify(plan, null, 2),
        "application/json",
      );
      break;
    case "data":
      workspace();
      break;
    case "blank":
      replace({ people: [], tasks: [], sprints: [1] });
      break;
    case "demo":
      replace(demo());
      break;
    case "sample":
      replace(structuredClone(sample));
      break;
    case "close":
      dialog.close();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "query") {
    query = e.target.value;
    $("tbody").innerHTML = rows();
  }
});
document.addEventListener("change", async (e) => {
  const input = e.target;
  if (input.id === "filter") {
    filter = input.value;
    $("tbody").innerHTML = rows();
  }
  if (input.id === "sprint") {
    if (input.value !== "new") jump(+input.value);
    else {
      input.value = sprint;
      const next = structuredClone(plan),
        num = Math.max(...plan.sprints) + 1;
      next.sprints.push(num);
      modal(
        "Create sprint " + fmt(num),
        "<p>Start an empty week with the same team and a fresh allocation of hours.</p>",
        "Create sprint",
        () => {
          tab = "Plan";
          commit(next, "Sprint created", num);
        },
      );
    }
  }
  if (input.id === "import" && input.files.length) {
    try {
      replace(validate(JSON.parse(await input.files[0].text())));
    } catch {
      dialog.querySelector("[role=alert]").textContent =
        "Invalid backup. Check IDs, skills, sprint numbers and capacity.";
    }
  }
});
async function load(path) {
  const response = await fetch("./" + path + ".json");
  if (!response.ok) throw Error(path);
  return response.json();
}
try {
  [model, sample] = await Promise.all([load("model"), load("sample")]);
  validate(sample);
  plan = validate(demo());
  sprint = 1;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved) {
      plan = validate(saved.plan);
      sprint = plan.sprints.includes(saved.sprint)
        ? saved.sprint
        : plan.sprints[0];
    }
  } catch {
    stored = false;
    notify("Could not restore saved workspace. Showing demo.");
  }
  render();
} catch {
  app.innerHTML =
    "<main>Could not load planning data. Check that the site folder is served over HTTP and refresh.</main>";
}
