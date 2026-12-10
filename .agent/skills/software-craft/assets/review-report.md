# Code Review Report

## Scope reviewed

- Target: `<files, diff range, PR, or module>`
- Base / revision: `<commit or branch, if known>`
- Mode: `review`
- References loaded: `<principles | smells-refactoring | design-patterns | architecture | distributed | frontend>`
- Not reviewed: `<anything deliberately excluded and why>`

## Verdict

`<approve | approve with changes | request changes>`

<One or two sentences justifying the verdict. `request changes` requires at least one blocker or an accumulation of majors.>

## Findings

Order by severity: blocker, major, minor, nit. One row per finding. Every row needs a location.

| # | Severity | Location (`file:line`) | Principle or smell | Problem | Suggested fix |
|---|----------|------------------------|--------------------|---------|---------------|
| 1 | blocker  | `path/to/file.ts:42`   | `<e.g. SRP, Feature Envy>` | `<what is wrong and its consequence>` | `<concrete change; name the refactoring>` |
| 2 | major    |                        |                    |         |               |
| 3 | minor    |                        |                    |         |               |
| 4 | nit      |                        |                    |         |               |

Severity guide:

- **blocker** — wrong behavior, data loss, security exposure, or a design that prevents the intended change.
- **major** — will be costly to maintain or extend soon; fix before or right after merge.
- **minor** — local clarity or consistency issue; fix when touching the code.
- **nit** — taste; optional.

## What is done well

- `<specific positive observation with location>`
- `<specific positive observation with location>`

## Recommended next refactoring steps

In order. Each step is behavior-preserving and leaves tests green.

1. `<refactoring name>` at `<location>` — `<expected result>`
2. `<refactoring name>` at `<location>` — `<expected result>`
3. `<refactoring name>` at `<location>` — `<expected result>`

Tests needed before starting: `<characterization or unit tests missing today, or "none">`

## Out-of-scope observations

Pre-existing issues outside the reviewed scope. Informational only; never blockers.

- `<file:line>` — `<observation>`
