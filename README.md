# ECHO · Process intelligence for operations teams

**Which handover should we investigate first?** ECHO reconstructs business processes from timestamped records, ranks unusual cases and lets a reviewer teach the queue which patterns matter.

[Open the interactive dashboard](https://honyezmimi.github.io/echo/) · [Download the fictional event log](https://honyezmimi.github.io/echo/approvals.csv) · [Read the model](reference.py)

## A two-minute investigation

1. Start with **120 fictional purchase requests**. The dashboard discovers four paths. 24 requests passed through the same activity more than once. Click a route to see individual timelines.
2. Find **Budget checked → Approved**. It accounts for 2,213 elapsed hours over 102 transitions, the largest combined gap. The legal review handover has a longer median but affects fewer cases.
3. Move the scenario slider from 0% to 25%. The overall median falls from 26 to 20.875 hours if every matching interval shrinks by one quarter and nothing else changes.
4. Return to **All cases** and open PO-1066. Mark it **Expected**. The priority of PO-1001 drops from 82 to 52 because the two have similar timing and route features. Undo the review and compare.
5. Download a JSON report with the findings, selected scenario and review decisions.

The scenario is a sensitivity calculation. It cannot establish why a delay happened, how much staff time was used or how much money a change would save. Check staffing schedules, mandatory reviews and missing records before changing a process.

## Who could use it?

| Team | Case ID | Question |
|---|---|---|
| Founder or procurement lead | Purchase request | Which approval handover merits a pilot? |
| Property operations | Maintenance ticket | Which work orders repeatedly return to assessment? |
| Insurance operations | Claim | Which paths include repeated document requests? |
| Customer support | Support ticket | Which escalations have unusually long gaps? |

## How it works

~~~mermaid
flowchart TD
  A[CSV event log] --> B[Validate and order each case]
  B --> C[Discover routes and handovers]
  C --> D[Scenario comparison]
  C --> E[Five case features]
  E --> F[Nearest neighbour model]
  F --> G[Review queue]
  G --> H[Staff feedback]
  H --> G
~~~

**Process mining.** [engine.js](docs/engine.js) counts exact activity sequences and adjacent transitions. The duration between adjacent timestamps includes active work, nights and weekends. Repetition can be a valid control. The longest total gap suggests where to investigate, without allocating blame.

**Unsupervised learning.** Each upload fits a fresh nearest-neighbour model. Each case becomes five numbers — elapsed hours, longest gap, number of repeated steps, event count and negative log route frequency. Scale each dimension by its population standard deviation, using one for constant dimensions. The mean Euclidean distance to the five closest other cases measures isolation. Divide by the largest distance score in the log. Identical cases can all score zero. The index is relative to one dataset.

**Human feedback.** Investigate contributes +1 and Expected contributes −1. Each reviewed neighbour contributes a weight of exp(−distance²/8). Add the weighted vote divided by one plus total weight to the original index. Multiply by 100 for display. Priorities can be negative or exceed 100. Reviews influence similar cases in the current session only. A refresh or new import resets labels. The score measures review priority, not the probability of misconduct.

**Evaluation.** The browser and [scikit-learn reference](reference.py) agree to seven decimal places on the synthetic example. This tests implementation agreement. To test business value, have reviewers independently label unseen cases, compare precision among the first ten results against longest-duration-first, and measure the effect of a pilot on comparable cases.

## Bring an event log

Export completed cases with three columns. Paste the CSV or select a file in **Import CSV**.

~~~csv
case_id,activity,timestamp
A1,Submitted,2026-01-05T08:00:00Z
A1,Approved,2026-01-06T09:00:00Z
A2,Submitted,2026-01-05T09:00:00Z
A2,Approved,2026-01-05T11:00:00Z
~~~

Use UTC with seconds, unique times within each case and consistent activity names. Each event occupies one line. Limits are 2–1,500 cases, at least two events per case, 20,000 events and 3 MB. Extra columns are ignored. Incomplete histories distort results. ECHO cannot infer whether a case is closed. Very small logs are useful for testing the parser but poor evidence of unusual behaviour.

Only the synthetic example is fetched from this site. Imported data is processed in browser memory. Use authorised, anonymised logs. Exported reports include case IDs for reviewed cases and activity names. Keep them private.

## Run and test

The browser application has no third-party runtime dependencies. From the project root run the following and open http://localhost:8000.

~~~sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
~~~

For the reference and tests use Python 3.12 and Node.js 22 or newer.

~~~sh
python -m pip install -r requirements.txt
python generate.py
node --test test.js
python -m unittest -v
~~~

[generate.py](generate.py) reproduces the fictional sample. [app.js](docs/app.js) connects the findings to the interface. [test_reference.py](test_reference.py) compares both implementations. The app never approves purchases, removes controls or monitors employees.

Built with AI-assisted development as a learning project in process mining, anomaly detection and human feedback.
