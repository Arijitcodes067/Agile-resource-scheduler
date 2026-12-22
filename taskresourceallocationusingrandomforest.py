"""Build the browser's model and sample from the capstone CSV. No import-time writes."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import average_precision_score
from sklearn.model_selection import GroupShuffleSplit

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'agile_task_allocation_dataset.csv'


def tags(raw):
    return sorted({s.strip() for s in raw.split(',') if s.strip()})


def features(row):
    required = set(tags(row.RequiredSkills))
    overlap = len(required.intersection(tags(row.Skills)))
    return [overlap / len(required), row.Availability]


def tree_data(tree, node=0):
    """Small portable decision tree. Leaves contain the positive class fraction."""
    if tree.children_left[node] == -1:
        counts = tree.value[node, 0]
        return round(float(counts[1] / counts.sum()), 6)
    return [int(tree.feature[node]), round(float(tree.threshold[node]), 8),
            tree_data(tree, tree.children_left[node]), tree_data(tree, tree.children_right[node])]


def train(data):
    # MatchScore encodes the label threshold. Exclude it, IDs and personal attributes.
    x = np.array([features(row) for row in data.itertuples()])
    y = data.Assigned.to_numpy()
    train_idx, test_idx = next(GroupShuffleSplit(
        n_splits=1, test_size=0.2, random_state=42
    ).split(x, y, groups=data.TaskID))
    estimator = RandomForestClassifier(n_estimators=32, max_depth=5,
                                       min_samples_leaf=8, random_state=42)
    estimator.fit(x[train_idx], y[train_idx])
    pred = estimator.predict_proba(x[test_idx])[:, 1]
    metrics = {
        'heldOutTasks': int(data.TaskID.iloc[test_idx].nunique()),
        'testPairs': len(test_idx),
        'averagePrecision': round(float(average_precision_score(y[test_idx], pred)), 4),
        'coverageBaseline': round(float(average_precision_score(y[test_idx], x[test_idx, 0])), 4),
    }
    estimator.fit(x, y)
    return {'metrics': metrics, 'trees': [tree_data(t.tree_) for t in estimator.estimators_]}


def sample(data):
    people = [
        dict(id=r.PersonID, name=r.Name, role=r.Role, skills=tags(r.Skills),
             hours=int(r.MaxHoursPerWeek), availability=round(100*r.Availability))
        for r in data.drop_duplicates('PersonID').sort_values('PersonID').itertuples()
    ]
    tasks = [
        dict(id=r.TaskID, title=r.Title, skills=tags(r.RequiredSkills), priority=r.Priority,
             hours=int(r.EstimatedHours), sprint=int(r.Sprint), owner='', locked=False)
        for r in data.drop_duplicates('TaskID').sort_values('TaskID').itertuples()
    ]
    return dict(people=people, tasks=tasks, sprints=sorted(map(int, data.Sprint.unique())))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv', type=Path, default=SOURCE)
    parser.add_argument('--output', type=Path, default=ROOT / 'optimal_allocations.csv')
    args = parser.parse_args()
    data = pd.read_csv(args.csv)
    for key, columns in [('TaskID', ['Title', 'RequiredSkills', 'Priority', 'EstimatedHours', 'Sprint']),
                         ('PersonID', ['Name', 'Role', 'Skills', 'MaxHoursPerWeek', 'Availability'])]:
        if data.groupby(key)[columns].nunique(dropna=False).gt(1).any().any():
            raise ValueError(f'Inconsistent attributes for {key}')
    model = train(data)
    print(model['metrics'])
    for name, value in [('model', model), ('sample', sample(data))]:
        (ROOT / 'site' / f'{name}.json').write_text(
            json.dumps(value, allow_nan=False, separators=(',', ':'))+'\n', encoding='utf-8')
    subprocess.run(['node', str(ROOT / 'allocate.mjs'), str(args.output)], check=True)


if __name__ == '__main__':
    main()
