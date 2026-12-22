# Sprintwise — Agile Resource Scheduler

**Machine learning-assisted sprint planning and capacity-aware task allocation.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-black?logo=vercel)](https://agile-resource-scheduler.vercel.app/)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?logo=javascript&logoColor=black)
![scikit-learn](https://img.shields.io/badge/ML-Random_Forest-F7931E?logo=scikitlearn&logoColor=white)

**[Launch Sprintwise](https://agile-resource-scheduler.vercel.app/)**

## Overview

Sprintwise helps Agile teams allocate tasks based on skills, priority, estimated effort and available capacity. It combines a Random Forest classifier with a constraint-aware scheduling heuristic in an interactive browser application, building on our group capstone in Agile resource allocation.

Unlike a purely manual allocation workflow, Sprintwise proposes assignments, highlights unassigned work and lets planners review or override recommendations before committing changes.

## Results at a glance

| Metric | Bundled capstone experiment |
| --- | ---: |
| Tasks allocated | 148 / 150 |
| Allocation coverage | 98.67% |
| Team members | 20 |
| Weekly sprints | 5 |
| Synthetic task–person pairs | 1,500 |
| Random Forest average precision | 0.9848 |

Allocation coverage is not model accuracy. These results describe the bundled synthetic experiment, not measured production outcomes.

## Key features

- **Intelligent auto-assignment:** skill matching, priority ordering, capacity constraints and ML-assisted ranking.
- **Human-in-the-loop planning:** preview recommendations, apply or discard proposed changes, and lock manual assignments.
- **Multi-sprint planning:** manage weekly workloads and team availability.
- **Resource insights:** identify skill gaps, unassigned tasks and weekly totals.
- **Data portability:** export CSV reports and back up or restore editable workspaces with JSON.
- **Browser-local operation:** no backend, API key or database required.

## Architecture

```mermaid
flowchart TD
    A[Synthetic allocation dataset] --> B[Python preprocessing and Random Forest training]
    B --> C[Exported model and sample JSON]
    C --> D[JavaScript scheduling engine]
    E[Tasks, skills and capacity] --> D
    D --> F[Assignment preview]
    F --> G[Human review and manual overrides]
    G --> H[Updated sprint plan and insights]
    H --> I[CSV reports and JSON backups]
```

## Technology stack

| Layer | Technologies |
| --- | --- |
| Machine learning | Python, scikit-learn, Random Forest |
| Data processing | pandas, NumPy, CSV, JSON |
| Frontend | HTML, CSS, JavaScript ES modules |
| Scheduler and tests | JavaScript, Node.js |
| Deployment | Vercel, static hosting |
| Original capstone analysis | Jupyter Notebook, Tableau |

## Repository structure

```text
Agile-resource-scheduler/
├── site/
│   ├── index.html          # Browser interface
│   ├── style.css           # Application styling
│   ├── app.mjs             # Workspace and UI logic
│   ├── planner.mjs         # Scheduling engine
│   ├── demo.mjs            # Demo data
│   ├── model.json          # Exported Random Forest
│   └── sample.json         # Capstone sample
├── tests/                  # Automated tests
├── allocate.mjs            # Command-line allocation
├── agile_task_allocation_dataset.csv
├── taskresourceallocationusingrandomforest.py
├── TaskResourceAllocationUsingRandomForest.ipynb
├── requirements.txt
├── vercel.json
└── README.md
```

## Try the planner

1. Open **Plan** and select **Auto-assign**. Review the proposed changes. Apply them or close the preview to keep the current plan.
2. Use **Review** to find work without an owner. The demo includes a translation task with no matching team skill. Add a translator under **Team** and run the preview again.
3. Select an assignee to make a manual choice. Manual assignments stay locked when you replan. Select the assignee again to unlock them. Edit a task by selecting its title.
4. Open **Insights** for missing skills and weekly totals. Use the sprint selector to add another week.
5. In **Workspace**, choose an empty plan, the demo or the original capstone data. Download a JSON backup first. **Export CSV** writes a report for all sprints. JSON restores the editable workspace.

The planner saves edits to this browser only. Undo covers one change until reload. Export a backup before clearing site data or changing devices. There is no login, server-side storage or real-time team sync.

## Installation and deployment

Clone the repository first:

```sh
git clone https://github.com/Arijitcodes067/Agile-resource-scheduler.git
cd Agile-resource-scheduler
```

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

## Project background

Developed from a group capstone exploring machine learning for Agile resource allocation. The original [report](Resource_Allocation_And_Scheduling_Final.doc), [notebook](TaskResourceAllocationUsingRandomForest.ipynb) and [Tableau extract](Task_Allocation%20%28Task_Allocation_Dashboard%29.hyper) are retained for reference.

## Future enhancements

Potential extensions include dependency-aware scheduling, multi-user collaboration, calendar integration and validation against real-world sprint data.
