# Principles and Clean-Code Rules

Use as a lens, not a checklist to enforce blindly. A principle is violated only when the violation causes a present cost: harder change, hidden bug, unreadable intent. Project conventions override everything here.

Attribution: SOLID and most of the Clean-code rules (naming, functions, error handling, comments, objects and types, tests, async) follow the two repositories under Primary sources. The Core design principles table, the DRY caveat, the review quick-scan, and items tagged "general" are wider design practice from the works under Also draws on.

## SOLID

| Principle | Meaning | Violation signal | Fix |
|-----------|---------|------------------|-----|
| **S**ingle Responsibility | A unit has one reason to change, owned by one stakeholder | Class edited for unrelated features; name contains `And`, `Manager`, `Util`; mixed persistence, formatting, and rules | Extract Class / Extract Function along the axis of change |
| **O**pen/Closed | Add behavior by adding code, not by editing stable code | The same `switch`/`if` chain on a type tag grows in several places with every new variant | Replace Conditional with Polymorphism, Strategy, or a lookup map — only once a second variant actually exists |
| **L**iskov Substitution | A subtype must work wherever its base type is expected | Override throws "not supported"; callers check `instanceof`; subtype tightens preconditions or loosens guarantees | Replace inheritance with composition; split the base type; push the unsupported member down |
| **I**nterface Segregation | Clients depend only on the members they use | Implementers leave methods empty; fakes in tests stub ten methods to use one | Split into role interfaces sized to each client |
| **D**ependency Inversion | Policy does not depend on detail; both depend on an abstraction owned by the policy side | Domain code imports the ORM, HTTP client, or framework; `new` of an infrastructure class inside business logic | Define a port next to the consumer; inject the implementation at the composition root |

Guardrails:

- SRP is about reasons to change, not "does one thing". A class with five methods serving one actor is fine.
- OCP applied speculatively produces unused extension points. Wait for the second real case.
- DIP does not mean an interface per class. Add the abstraction where a boundary, a test seam, or a second implementation exists.

## Core design principles

| Principle | Rule | Violation signal | Fix | Caveat |
|-----------|------|------------------|-----|--------|
| DRY | Each piece of knowledge has one authoritative place | A rule change requires the same edit in several files | Extract Function, constant, or shared module | See wrong-abstraction caveat below |
| KISS | Choose the simplest design that satisfies today's requirement | Indirection with a single implementation; config for things that never vary | Inline, delete the layer | Simple is not the same as short or clever |
| YAGNI | Do not build for requirements that do not exist yet | Unused parameters, hooks, "future" flags, generic frameworks around one use | Delete; add when the need arrives | Does not excuse skipping tests or leaving code hard to change |
| Law of Demeter | Talk to direct collaborators only | Chains like `order.customer.address.city.code` | Hide Delegate; move behavior to the data owner | Fluent builders and plain data structures are exempt |
| Composition over inheritance | Assemble behavior from parts instead of deep hierarchies | Hierarchies deeper than two levels; subclasses overriding to disable behavior | Replace Inheritance with Delegation; inject a collaborator | Inheritance is fine for true is-a with stable base |
| Separation of concerns | Keep distinct concerns (UI, rules, I/O) in distinct units | SQL inside a view; formatting inside a domain rule | Extract by concern, then invert the dependency | Tiny scripts need no layers |
| High cohesion | Things that change together live together | Module members use disjoint sets of fields | Extract Class; move members | — |
| Low coupling | Minimize what one unit must know about another | A change ripples into unrelated modules; circular imports | Introduce a narrow interface; pass data, not objects | Zero coupling is impossible; aim for explicit and narrow |
| Immutability | Prefer values that never change after creation | Shared mutable state, defensive copies, order-dependent bugs | Return new values; `readonly`/`const`; freeze at boundaries | Mutate locally inside a function when it is measurably needed |
| Side-effect isolation | Keep logic pure; push I/O to the edges | Function computes and also writes, logs, or mutates arguments | Split into pure core plus thin effectful shell | — |
| Command-Query Separation | A function either changes state or returns data, not both | `getX()` that also mutates; callers afraid to call twice | Split into a command and a query | Accepted exceptions: `pop()`, atomic compare-and-set |
| Tell, Don't Ask | Ask an object to act instead of pulling its data to decide outside | Caller reads several getters and then branches | Move Function onto the data owner | Not applicable to DTOs |
| Least astonishment | Code does what its name and signature promise | Hidden mutation, surprising defaults, misleading names | Rename or split | — |
| Fail fast | Detect invalid state at the earliest point | Nulls propagated deep before crashing | Validate at boundaries; guard clauses | — |

### DRY: the wrong-abstraction caveat

- DRY targets duplicated **knowledge**, not duplicated **text**. Two blocks that look alike but change for different reasons are not duplicates.
- Signal of a wrong abstraction: a shared function accumulating boolean parameters and branches so each caller gets its own path.
- Fix: inline the abstraction back into each caller, delete the unused branches per caller, then re-extract only what is truly common.
- Rule of three: tolerate the second copy; extract on the third, when the shape of the variation is known.
- Duplication is cheaper than the wrong abstraction. Coupling two bounded contexts through a shared helper is usually worse than two copies.

## Clean-code rules

### Naming

| Rule | Bad | Good |
|------|-----|------|
| Reveal intent; no decoding needed | `d`, `data2`, `tmp` | `elapsedDays`, `unpaidInvoices` |
| Use one word per concept across the codebase | `fetchUser`, `getClient`, `retrieveCustomer` | `getUser`, `getClient`, `getCustomer` |
| Make names searchable; no magic values | `if (s === 3)` | `if (status === OrderStatus.Shipped)` |
| Drop redundant context | `car.carColor` | `car.color` |
| Booleans read as predicates | `flag`, `status` | `isActive`, `hasAccess`, `canRetry` |
| Functions are verbs, types are nouns | `user()` , `class Process` | `loadUser()`, `class PaymentProcessor` |
| Avoid encodings and abbreviations | `strName`, `usrMgr` | `name`, `userRegistry` |
| Explanatory variables name the parts of an expression | `save(match[1], match[2])` | `const [, city, zipCode] = match; save(city, zipCode)` |
| One capitalization scheme per kind of identifier | `DAYS_in_week`, `class user` | `DAYS_IN_WEEK`, `class User` |
| Scope length rule: wider scope, longer name (general convention) | global `i` | `i` in a plain counted loop only; the source's "avoid mental mapping" rule rejects single letters in callbacks such as `users.forEach((u) => ...)` |

### Functions

- **Size:** small enough to read without scrolling and to name precisely. If a comment is needed to label a section, extract that section.
- **Do one thing:** if the body can be split into steps with meaningful names, it does more than one thing.
- **Single level of abstraction:** do not mix policy (`applyDiscount`) with mechanics (string slicing, index math) in the same body.
- **Arity:** one or two arguments is ideal; avoid three where possible; beyond that, group them into an object.
- **No flag arguments:** a boolean that selects a branch means two functions. Split them.
- **No hidden side effects:** the name must announce any mutation or I/O.
- **No output parameters:** return a value instead of mutating an argument.
- **No writes to globals, no extending built-ins:** patching a global or `Array.prototype` collides with other code; wrap or subclass instead.
- **Favor functional style:** `map`/`filter`/`reduce` over imperative loops that accumulate into mutable variables.
- **Do not over-optimize:** skip micro-optimizations the runtime already performs; they only cost readability.
- **Default values** over short-circuit hacks; **destructure** option objects to document inputs.
- **Remove dead code** and unused parameters; version control remembers them.
- **Stepdown order:** callers above callees so a file reads top to bottom.

```ts
// Flag argument: two behaviors hidden behind one name
function saveReport(report: Report, asDraft: boolean) { /* ... */ }

// Split: each call site states its intent
function saveDraft(report: Report) { /* ... */ }
function publishReport(report: Report) { /* ... */ }
```

### Conditionals

- Prefer guard clauses and early return over nested `if`/`else` pyramids.
- Extract a complex boolean expression into a named predicate (`isEligibleForRefund(order)`).
- State conditions positively; avoid double negatives (`!isNotReady`).
- Replace repeated type-tag switches with polymorphism or a lookup table once the variants are real.
- A single `switch` in a factory is fine; the same `switch` in three places is a smell.
- Avoid `null` as a signal: return an empty collection, an explicit `Option`/`Result`, or a Null Object when a neutral behavior exists.
- Do not type-check manually what the type system or a schema validator can guarantee.

### Error handling

- Use exceptions or typed results; never return magic codes mixed with valid values.
- Never swallow: a caught error needs a real handling path — recover, rethrow with context, or report to an error tracker. Logging to the console alone is not handling; an empty `catch` is a blocker-level finding.
- Always throw `Error` objects (or subclasses), never strings or plain values; only errors carry a stack trace.
- Catch only where you can add context, recover, or translate to a boundary-appropriate error.
- Throw errors with enough context to diagnose: operation, identifier, cause.
- Fail at boundaries: validate inputs once at the edge, trust them inside.
- Do not use exceptions for normal control flow.
- Release resources deterministically (`finally`, `using`, `defer`, context managers).
- Distinguish programmer errors (crash loudly) from operational errors (handle and report).
- Handle rejected promises; an unawaited promise is a silent failure.

### Comments

| Keep | Remove |
|------|--------|
| Why a non-obvious decision was made | What the code plainly does |
| Warnings about consequences, units, invariants | Commented-out code |
| Links to a spec, ticket, or algorithm source | Journal / changelog comments |
| Public API documentation | Section banners and closing-brace markers |
| `// TODO` for remaining work, never as an excuse for bad code (owner or ticket: team convention) | Comments that have drifted from the code |

A comment explaining *what* is a prompt to rename or extract instead.

### Formatting

- Let the formatter and linter decide; never argue style a tool can enforce.
- Follow the file's existing conventions, even when you would choose differently.
- Vertical proximity: related code close together; declare variables near first use.
- One concept per line; avoid dense one-liners that need mental unpacking.
- Consistent ordering inside a type: constants, fields, constructor, public, private.
- Imports ordered and free of unused entries; no circular imports.

### Objects, data, and types

- Prefer small types with behavior over bags of public mutable fields.
- Keep fields private; expose behavior, not representation.
- Use value objects for domain concepts instead of raw primitives (`Money`, `Email`, `DateRange`).
- Make illegal states unrepresentable: union types over combinations of optional fields and booleans.
- Avoid `any` and unchecked casts; narrow at the boundary and carry precise types inward.
- Prefer `readonly` and `const` by default.
- Getters and setters when access needs control: validation, logging, or lazy loading in one place instead of at every caller.
- TypeScript: `type` for unions and intersections; `interface` for object shapes meant to be extended or implemented.
- Method chaining: return `this` from builder-style methods when a fluent call sequence reads better.
- Iterators and generators for lazy or unbounded sequences instead of materializing whole arrays.
- Enums (or literal unions) to document the intent of a fixed set of values.

```ts
// Illegal states possible: loading with data, error with data
type State = { loading: boolean; data?: Item[]; error?: string };

// Each state carries exactly what it needs
type State =
  | { kind: "loading" }
  | { kind: "ready"; data: Item[] }
  | { kind: "failed"; error: string };
```

### Tests

- **One concept per test.** One reason to fail.
- **Test names reveal intent:** the name states the behavior (`rejects_expired_coupon`), not the method called.
- **Three laws of TDD:** no production code before a failing test; no more test than is needed to fail; no more production code than is needed to pass.
- **Behavior over implementation.** Assert on observable outputs and effects, not private calls or call order, unless the interaction is the contract.
- **Arrange-Act-Assert** with a visible separation; one Act.
- **F.I.R.S.T.:** fast, independent, repeatable, self-validating, timely.
- No logic in tests: no loops or conditionals that could hide a bug.
- Prefer real collaborators or fakes over deep mock chains; mock only at architectural boundaries.
- Deterministic: inject clock, randomness, and IDs.
- Test code obeys the same readability rules; extract builders for fixtures.
- A bug fix starts with a failing test that reproduces it.
- Aim for high coverage of behavior; the sources treat high coverage, up to 100%, as a goal that gives confidence to change code.
- Separate general caution: coverage shows that lines ran, not that the assertions are meaningful.

### Async and concurrency

- Prefer `async`/`await` over callback nesting and long `.then` chains.
- Always handle rejections; attach context when rethrowing.
- Run independent operations concurrently (`Promise.all`) and dependent ones sequentially; an `await` inside a loop is a finding when iterations are independent.
- Bound concurrency for fan-out over large collections.
- Never share mutable state between concurrent tasks without a clear owner.
- Make cancellation and timeouts explicit for anything that crosses a process boundary.
- Do not mix sync and async variants of the same API behind one function.

## Review quick-scan

| Look for | Likely principle | First fix to propose |
|----------|------------------|----------------------|
| Function over ~30 lines with section comments | SRP, single abstraction level | Extract Function |
| Boolean parameter | No flag arguments | Split function |
| More than three parameters | Arity | Introduce Parameter Object |
| Same literal in several places | DRY | Extract constant |
| `else` after a return, deep nesting | Conditionals | Guard clauses |
| Getter chain across objects | Law of Demeter | Hide Delegate / Move Function |
| Domain importing infrastructure | DIP | Extract port, inject adapter |
| Interface with one implementation and no test seam | YAGNI | Inline the interface |
| Empty `catch` | Error handling | Handle, translate, or rethrow |
| Test asserting mock call order | Tests | Assert on outcome |
| Mutation of an argument | Side effects | Return new value |

## Sources

Primary sources

- https://github.com/ryanmcdermott/clean-code-javascript
- https://github.com/labs42io/clean-code-typescript

Also draws on

- Robert C. Martin, *Clean Code*
- Hunt & Thomas, *The Pragmatic Programmer* (DRY, orthogonality)
- Bertrand Meyer (command-query separation)
- Kent Beck, *Test-Driven Development*; Extreme Programming (YAGNI)
- Martin Fowler, *Refactoring* (rule of three, guard clauses)
