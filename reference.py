"""Independent reference for the browser anomaly model, using the sample log."""
import csv
import math
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import StandardScaler


def scores():
    cases = defaultdict(list)
    with Path("docs/approvals.csv").open() as stream:
        for row in csv.DictReader(stream):
            cases[row["case_id"]].append((datetime.fromisoformat(row["timestamp"]), row["activity"]))
    routes = {key: tuple(name for _, name in sorted(rows)) for key, rows in cases.items()}
    counts = Counter(routes.values())
    matrix = []
    for key, rows in cases.items():
        times = sorted(t for t, _ in rows)
        intervals = [(b-a).total_seconds()/3600 for a, b in zip(times, times[1:])]
        route = routes[key]
        matrix.append([sum(intervals), max(intervals), len(route)-len(set(route)),
                       len(route), -math.log(counts[route]/len(cases))])
    features = StandardScaler().fit_transform(matrix)
    peers = NearestNeighbors(n_neighbors=min(5, len(cases)-1)).fit(features)
    # No query matrix means sklearn excludes each observation from its own peers.
    means = peers.kneighbors()[0].mean(axis=1)
    return dict(zip(cases, means / (means.max() or 1)))


if __name__ == "__main__":
    for key, score in sorted(scores().items(), key=lambda pair: -pair[1])[:5]:
        print(key, round(score*100, 2))
