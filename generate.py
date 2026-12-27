"""Generate repeatable fictional approvals with several process variants."""
import csv
import random
from datetime import datetime, timedelta, timezone

rng = random.Random(42)
with open("docs/approvals.csv", "w", newline="") as file:
    rows = csv.writer(file, lineterminator="\n")
    rows.writerow(["case_id", "activity", "timestamp"])
    for i in range(120):
        clock = datetime(2026, 1, 5, 8, tzinfo=timezone.utc) + timedelta(hours=i*5)
        path = [("Submitted", 0), ("Budget checked", rng.randint(1, 5))]
        if i % 5 == 0:
            path += [("Revision", rng.randint(4, 9)), ("Budget checked", rng.randint(8, 18))]
        if i % 7 == 0:
            path.append(("Legal review", rng.randint(7, 16)))
        delay = rng.randint(10, 24) + (rng.randint(38, 73) if i % 13 == 0 else 0)
        path += [("Approved", delay), ("Order issued", rng.randint(1, 4))]
        for name, hours in path:
            clock += timedelta(hours=hours)
            rows.writerow([f"PO-{1001+i}", name, clock.isoformat().replace("+00:00", "Z")])
