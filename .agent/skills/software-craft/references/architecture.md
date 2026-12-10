# Architecture

Architecture is the set of decisions that are expensive to change later. Judge an architecture by how cheaply the next likely change can be made, not by how many layers it has. Match the existing project structure before proposing another one.

## The dependency rule

- Source-code dependencies point **inward**, toward higher-level policy (the dependency rule, Robert C. Martin). Domain rules know nothing of UI, database, framework, or transport.
- Outer layers depend on inner ones; inner layers define the interfaces (ports) that outer layers implement.
- Data crossing a boundary is a simple structure owned by the inner side, never a framework or ORM type.
- Test: can the domain be compiled and unit-tested with the database and web framework removed? If not, the rule is broken.
- Detect violations by imports: a domain file importing an ORM, HTTP, or UI package is a finding with a `file:line`.

## Architecture styles

| Style | Core idea | Fits when | Costs and risks |
|-------|-----------|-----------|-----------------|
| Layered (n-tier) | Presentation → application → domain → data, each calling the one below | CRUD-heavy apps, small teams, conventional frameworks | Domain tends to depend on persistence; layers become pass-through; changes cut across all layers |
| Hexagonal (ports and adapters; Alistair Cockburn) | Application core exposes ports; adapters plug in UI, DB, and external systems | Real business rules, several I/O channels, need for fast isolated tests | More types and mapping; overkill for thin CRUD |
| Clean (Robert C. Martin) / Onion | Concentric rings: entities, use cases, interface adapters, frameworks; dependencies inward only | Long-lived products where rules outlive frameworks | Ceremony; mapping between rings; easy to cargo-cult |
| Screaming architecture (Robert C. Martin) | Top-level folders name business capabilities, not technical kinds | Any codebase beyond trivial size | Needs discipline on what is shared |
| Modular monolith | One deployable, split into modules with enforced boundaries and explicit public APIs | Default for most products; teams that want boundaries without distributed cost | Boundaries erode without enforcement (lint rules, build modules) |
| Vertical slices | Organize by feature; each slice holds its own request, logic, and data access | Feature-driven work, low cross-feature reuse, CQRS-style handlers | Duplication between slices; shared rules need a deliberate home |
| Microservices | Independently deployable services owning their data | See `distributed.md`; only with proven organizational and scaling need | Distributed-systems complexity across the board |

Guidance:

- Styles combine: a modular monolith whose modules are vertical slices with a hexagonal core is common and sound.
- Choose per module. A reporting module can be plain layered while billing is hexagonal.
- Screaming test: reading the top-level folders, can a newcomer tell what the system does? `orders/`, `billing/` pass; `controllers/`, `services/`, `utils/` fail.

### Hexagonal vocabulary

| Term | Meaning |
|------|---------|
| Driving (primary) port | Interface the core offers to the outside: use cases |
| Driven (secondary) port | Interface the core needs from the outside: repositories, gateways, clock |
| Driving adapter | Calls the core: HTTP controller, CLI, message consumer, test |
| Driven adapter | Implements a driven port: SQL repository, REST client, mailer |
| Composition root (Mark Seemann) | The single place that wires adapters to ports |

## Domain-Driven Design

Apply where domain complexity is the main risk. For CRUD over tables, DDD tactical patterns are overhead. Building blocks, strategic design, context-map relationships, anti-corruption layer, and subdomain types come from Eric Evans; the reference-by-ID and one-repository-per-root rules are Vaughn Vernon's.

### Tactical building blocks

| Block | Definition | Review signal |
|-------|------------|---------------|
| Entity | Object defined by identity that persists through state changes | Equality by ID; invariants enforced in methods, not by callers |
| Value Object | Immutable object defined by its attributes | No ID, no setters; replaces primitives such as money, date range, point (email as an added example) |
| Aggregate | Cluster of entities and values with one root, forming a consistency boundary | Outside code references only the root; one transaction changes one aggregate; aggregates reference each other by ID |
| Repository | Collection-like interface for loading and storing aggregates | One per aggregate root; interface in the domain, implementation in infrastructure; no query leakage of ORM types |
| Domain Service | Stateless domain operation that does not belong to one entity or value | Named with domain language; no infrastructure inside |
| Domain Event | Record that something meaningful happened in the domain | Past-tense name, immutable, carries the facts consumers need |
| Factory | Encapsulates complex creation of aggregates | Guarantees a valid aggregate from the first moment |
| Application Service / Use Case | Orchestrates a use case: load, invoke domain, save, publish | Thin; holds no business rules; defines the transaction boundary |

Common defects:

- **Anemic domain model:** entities with only getters and setters while services hold all rules. Move behavior onto the entities.
- **Oversized aggregates:** large graphs loaded and locked together. Shrink to the true invariant boundary; use eventual consistency between aggregates.
- **Repository per table** instead of per aggregate; child entities saved independently of their root.

### Strategic design

| Concept | Definition | Review signal |
|---------|------------|---------------|
| Ubiquitous Language | One vocabulary shared by domain experts and code within a context | Class and method names match the terms the business uses; no translation glossary needed |
| Bounded Context | Explicit boundary inside which a model and its language are consistent | The same word (`Customer`, `Product`) may mean different things in different contexts, each with its own model |
| Context Map | Description of how contexts relate and integrate | Relationships are named: partnership, customer-supplier, conformist, shared kernel, open host service, published language |
| Anti-Corruption Layer | Translation layer that protects a model from a foreign or legacy model | Foreign types stop at the adapter; the domain sees only its own terms |
| Shared Kernel | Small model subset deliberately shared by two contexts | Kept minimal and co-owned; otherwise it couples the teams |
| Subdomain types | Core (differentiator), supporting, generic | Invest design effort in the core; buy or keep simple the generic |

## Enterprise application patterns

| Pattern | Purpose | Use when | Avoid when |
|---------|---------|----------|------------|
| Repository | Let the domain treat stored aggregates as if they were an in-memory collection, with mapping and query code hidden behind it | Domain model with aggregates; need to test without a database | Thin CRUD where the ORM or query builder is already the right abstraction |
| Unit of Work | Track changes in a business transaction and commit them together | Several aggregates or repositories must be persisted atomically | The ORM session already provides it; do not wrap it again |
| Service Layer | Define the application's boundary and its available operations | Multiple clients (API, UI, jobs) share the same use cases | It becomes a pass-through, or it absorbs domain rules (anemic model) |
| Data Mapper | Move data between objects and database while keeping them independent | Rich domain model that must not know its storage | Simple schemas matching objects one-to-one |
| Active Record | Object wraps a row and carries its own persistence | Simple domain logic, schema close to the object model, rapid CRUD | Complex rules; then persistence coupling hurts testing and evolution |
| DTO | Carry data between processes in one object so a remote exchange needs fewer calls | Remote API payloads; decoupling a wire contract from the internal model | Between layers of one process: Fowler considers that harmful except in narrow cases such as a distinct presentation model |
| Gateway | Wrap an external system or resource in one object whose interface is shaped for your application | Any external service or resource | Never skip it; it is the seam for testing and for replacing the vendor |
| Transaction Script | Organize logic as one procedure per request | Simple logic; small apps | Duplication across scripts grows; then move to a domain model |
| Domain Model | Object model of the domain holding data and behavior | Complex, changing rules | Logic is simple CRUD |
| Identity Map | Keep a per-session registry of loaded objects keyed by identity, so asking twice for a record yields the same instance | Preventing duplicate in-memory copies of one row | Usually provided by the ORM already |
| Lazy Load | Defer loading related data until used | Large graphs seldom fully needed | Causes N+1 queries in loops; prefer explicit eager loading there |
| Query Object | Represent a database query as an object built from domain terms | Reusable queries composed at runtime | A few fixed queries: write plain query methods |

Not in Fowler's catalog: **Specification** (Evans and Fowler, DDD writing) — a business rule as a composable predicate object, for selection and validation; skip it for one or two fixed rules. Omitted here, see catalog: Table Module, Table Data Gateway, Row Data Gateway, Remote Facade, Separated Interface, Special Case, Layer Supertype, and the offline lock patterns.

Data Mapper vs Active Record: choose Active Record while rules are simple and objects mirror tables; migrate to Data Mapper with repositories when domain behavior grows and tests suffer from database coupling.

## Evolutionary design

| Concept | Meaning | How to apply |
|---------|---------|--------------|
| Monolith first | Start with a well-structured monolith; extract services once boundaries are proven | Invest in module boundaries inside the monolith; split only on demonstrated need |
| Evolutionary architecture (Ford, Parsons, Kua) | Design for change through small steps guided by feedback | Defer irreversible decisions; keep options open with seams, not speculative layers |
| Fitness functions (Ford, Parsons, Kua) | Automated checks that protect architectural qualities | Import rules, cycle detection, performance budgets in CI |
| Strangler Fig | Replace a legacy system gradually by growing the new one around it until the old can be removed | Find seams, build a transitional architecture, move one slice at a time, retire old paths as they empty; an intercepting facade or router is one common implementation, not the definition |
| Branch by Abstraction | Make a large change on the main branch behind an abstraction | Introduce abstraction, move clients, build new implementation, switch, remove the old one and the abstraction if no longer needed |
| Feature Toggles | Separate deployment from release | Categorize as release, experiment, ops, or permission; give release toggles an owner and expiry; remove after rollout |
| Parallel Change (expand-contract) | Change an interface without breaking clients | Add the new form, migrate callers, remove the old form |
| Continuous Integration | Integrate to the main line at least daily with automated verification | Short-lived branches; build kept green |
| Architecture Decision Records | Short documents capturing a decision, its context, and consequences | One per significant, hard-to-reverse decision |

### Technical debt quadrant

| | Deliberate | Inadvertent |
|---|-----------|-------------|
| **Prudent** | "Ship now, we know the shortcut and will pay it back" — acceptable with a recorded plan | "Now we know how we should have built it" — normal learning; refactor toward the insight |
| **Reckless** | "No time for design" — a decision to pay more later; flag it | "What is layering?" — skill gap; needs teaching, not just refactoring |

In `analyze` mode classify debt with this quadrant, estimate its interest (how often the area changes), and recommend paying first the debt in code that changes most.

### Test pyramid

| Level | Share | Characteristics |
|-------|-------|-----------------|
| Unit | Most | Fast, isolated, exercise domain logic directly |
| Service / API | Some | Exercise the application through a service or API layer beneath the UI; adapter and contract tests against real databases, queues, and APIs also sit here |
| End-to-end / UI | Few | Slow and brittle; cover critical journeys only |

Signals of an inverted pyramid: slow suites, flaky builds, logic reachable only through the UI. Usually caused by domain rules trapped in controllers or framework code; fix the architecture, then the tests follow.

## Architecture review checklist

Boundaries and dependencies

- [ ] Top-level structure reveals the business capabilities.
- [ ] Dependencies point inward; no domain import of framework, ORM, HTTP, or UI.
- [ ] No cyclic dependencies between modules.
- [ ] Each module exposes a small explicit public API; internals are not imported from outside.
- [ ] Wiring happens in one composition root.

Domain

- [ ] Business rules live in the domain, not in controllers, UI, SQL, or the service layer.
- [ ] Names match the language of the business.
- [ ] Invariants are enforced inside entities and aggregates.
- [ ] One transaction modifies one aggregate; cross-aggregate work is explicit.
- [ ] Foreign models are translated at the edge.

Data and integration

- [ ] Each piece of data has one owning module.
- [ ] External systems are reached through gateways.
- [ ] Contracts (DTOs, events) are separate from internal models.
- [ ] No N+1 queries or unbounded loads on hot paths.

Change and operations

- [ ] The most likely next change touches few modules.
- [ ] Core logic is testable without infrastructure.
- [ ] The test suite shape resembles a pyramid.
- [ ] Cross-cutting concerns (auth, logging, transactions, validation) have one consistent mechanism.
- [ ] Configuration and secrets are outside the code.
- [ ] Significant decisions are recorded.

Proportion

- [ ] Every layer and abstraction answers a present problem; none is a pass-through.
- [ ] Complexity sits where the domain is complex; simple areas stay simple.
- [ ] Known debt is identified, classified, and prioritized by change frequency.

## Sources

Primary sources

- https://martinfowler.com/architecture/
- https://martinfowler.com/eaaCatalog/
- https://martinfowler.com/bliki/
- https://github.com/mehdihadeli/awesome-software-architecture

Also draws on

- Alistair Cockburn, "Hexagonal Architecture" (ports and adapters)
- Robert C. Martin, *Clean Architecture* (dependency rule, clean and screaming architecture)
- Eric Evans, *Domain-Driven Design*
- Vaughn Vernon, *Implementing Domain-Driven Design*
- Ford, Parsons, Kua, *Building Evolutionary Architectures*
- Mark Seemann, *Dependency Injection* (composition root)
