---
name: software-craft
description: "Trigger: code review, clean code, SOLID, refactor, code smells, design patterns, architecture analysis, generate code. Review, analyze, and write code against proven design principles."
license: Apache-2.0
metadata:
  author: farojas851
  version: "1.0"
---

## Activation Contract

Load when asked to review code or a diff, diagnose design or architecture, refactor, or write code that must follow established design principles. Pick exactly one mode:

| Mode | Use when | Edits code |
|------|----------|------------|
| `review` | Inspecting existing code or a diff | No |
| `analyze` | Diagnosing design, coupling, boundaries, risks | No |
| `generate` | Writing or modifying code | Yes |

If the mode is unclear, ask one question and stop.

## Hard Rules

- Introduce no pattern, abstraction, or layer without a concrete, present problem; name that problem. Prefer the simplest design that works (KISS, YAGNI). Report over-engineering as a finding.
- Project conventions and existing style win over generic preferences.
- Every finding needs `file:line` evidence. Never report a smell without pointing at code.
- Never raise pre-existing issues outside the reviewed scope as blockers; list them as out-of-scope observations.
- Load only the reference files the task needs.
- Refactor in small behavior-preserving steps with tests green. Never mix refactoring with behavior change.
- `review` and `analyze` are read-only.

## Decision Gates

| Task signal | Load |
|-------------|------|
| Naming, functions, SOLID, DRY, error handling, tests | `references/principles.md` |
| Long or duplicated code, tangled conditionals, refactor request | `references/smells-refactoring.md` |
| Choosing, judging, or removing a pattern | `references/design-patterns.md` |
| Layers, modules, dependency direction, DDD, tech debt | `references/architecture.md` |
| Services, messaging, sagas, resilience, consistency | `references/distributed.md` |
| UI components, state, rendering, bundle performance | `references/frontend.md` |

Severity: `blocker` = wrong behavior, data loss, or a design that prevents the change; `major` = costly to maintain or extend soon; `minor` = local clarity; `nit` = taste.

## Execution Steps

1. Fix the scope: files, diff, or module. Read surrounding code and note its conventions.
2. Load the references the decision table selects.
3. `review`: record each finding as severity, `file:line`, principle or smell violated, and a concrete fix naming the refactoring. Fill `assets/review-report.md`.
4. `analyze`: map responsibilities, coupling, dependency direction, boundaries, and risks; end with one prioritized recommendation.
5. `generate`: match surrounding conventions first, write the simplest design that satisfies the request, then self-check with `review` before returning.

## Output Contract

- `review`: the completed `assets/review-report.md`, findings ordered by severity.
- `analyze`: responsibilities, coupling, dependency direction, boundaries, risks, prioritized recommendation. No edits.
- `generate`: the code change, the principles applied, each abstraction with the problem that justifies it, and the tests run or still needed.

## References

- `references/principles.md` — SOLID, DRY, KISS, YAGNI, clean-code rules.
- `references/smells-refactoring.md` — smells, refactorings, anti-patterns.
- `references/design-patterns.md` — GoF and game patterns, selection by symptom.
- `references/architecture.md` — architecture styles, DDD, enterprise patterns, evolution.
- `references/distributed.md` — microservice patterns and review checklist.
- `references/frontend.md` — component, rendering, and performance patterns.
- `assets/review-report.md` — review report template.
