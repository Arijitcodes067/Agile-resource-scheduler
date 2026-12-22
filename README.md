# Sprintwise · Agile resource scheduler

Plan a week of work, see which tasks need an owner and explore a proposed assignment before applying it. This browser app builds on our group capstone in Agile resource allocation.

## Try the planner

1. Open **Plan** and select **Auto-assign**. Review the proposed changes. Apply them or close the preview to keep the current plan.
2. Use **Review** to find work without an owner. The demo includes a translation task with no matching team skill. Add a translator under **Team** and run the preview again.
3. Select an assignee to make a manual choice. Manual assignments stay locked when you replan. Select the assignee again to unlock them. Edit a task by selecting its title.
4. Open **Insights** for missing skills and weekly totals. Use the sprint selector to add another week.
5. In **Workspace**, choose an empty plan, the demo or the original capstone data. Download a JSON backup first. **Export CSV** writes a report for all sprints. JSON restores the editable workspace.

The planner saves edits to this browser only. Undo covers one change until reload. Export a backup before clearing site data or changing devices. There is no login, server-side storage or real-time team sync.

## Run and deploy

The static app includes its trained model and sample. No Python environment, database, API keys or package installation is required to serve it.

```sh
python3 -m http.server 8000 --directory site --bind 127.0.0.1
```

Open [localhost:8000](http://127.0.0.1:8000). Use HTTP so the browser can load the modules and JSON.

**Vercel** · Import this repository with the repository root as the project root. Choose the branch containing this README. The included `vercel.json` runs the Node tests and publishes only `site/`. For another static host, publish the contents of `site/` with JavaScript MIME support for `.mjs`. Never publish private team records in that folder.

## How assignments work

- One sprint equals one week. A person's budget is weekly hours multiplied by availability, rounded down. Hours reset each sprint. The same availability settings apply across sprints.
- Locked tasks consume hours first. Remaining tasks are ordered by priority, then scarcity of eligible people, then estimated effort. Each task has one owner and must fit entirely within the sprint.
- Suggestions require at least one shared skill. Ranking combines required skill coverage (50%), a Random Forest score (25%) and the fraction of capacity remaining after assignment (25%). A tie-break reserves capacity for tasks with a single eligible person.
- A second pass can move one unlocked task to another member with equal or better skill coverage. Unresolved tasks remain visible with a reason. Review partial matches in **Insights**. A manual override can bypass skill matching but cannot exceed capacity.
- This is a planning heuristic. It does not prove optimality, schedule specific calendar times or account for dependencies. Use team review before committing the sprint.

## Reproduce the capstone run

Use Node.js 22+ for tests and CSV generation. The CLI and browser use the same scheduler.

```sh
node --test tests/*.test.mjs
node allocate.mjs
```

With the bundled model, the sample run assigns **148 of 150 tasks** across five sprints and 20 people. Two Git tasks remain open because suitable members lack enough remaining hours. The report includes all tasks and a reason for open work. The filename `optimal_allocations.csv` is retained for compatibility.

To rebuild the model and sample from the repository CSV, use Python 3.11 or 3.12 and Node.js.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python taskresourceallocationusingrandomforest.py
```

The training script regenerates `site/model.json`, `site/sample.json` and the local CSV report. The notebook, Word report and Tableau extract are the original capstone artefacts and document the earlier experiment.

## Model and limits

The CSV contains 1,500 synthetic task–person pairs. The classifier estimates the historical Assigned label from skill coverage and availability. It excludes identifiers and MatchScore, which directly separates the two classes in this sample. Tasks are grouped before splitting so that pairs from the same task stay together. People can appear in both sets.

| Evaluation on 30 held-out tasks (303 pairs) | Average precision |
| --- | ---: |
| Skill coverage alone | 0.9517 |
| Random Forest | 0.9848 |

These numbers measure agreement with synthetic labels. They do not establish employee performance, time savings or the quality of real sprint outcomes. The final forest is refitted on all pairs and exported as decision trees for local inference. New tasks are compared with the entire current team, including combinations absent from the training CSV.
