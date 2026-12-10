# Distributed Systems and Microservices

Distribution is a cost paid to obtain independent deployment, scaling, or team autonomy. Every network hop adds latency, partial failure, and consistency work. Recommend it only against a stated, present need.

Attribution: pattern names and definitions follow microservices.io. Saga compensation idempotency, cyclic event dependencies, orchestrator logic creep, "CQRS is not for simple CRUD", event versioning, liveness vs readiness, bounded contexts in decomposition, and rows or notes marked "general" are general practice from the works under Also draws on.

## When NOT to adopt microservices

| Situation | Recommendation |
|-----------|----------------|
| Small team (one or two teams) on one product | Modular monolith |
| Domain boundaries still unclear or changing | Monolith first; wrong service boundaries are far costlier to move than module boundaries |
| No automated deployment, monitoring, or on-call capability | Build those first |
| Services would be deployed together anyway | It is a distributed monolith; merge them |
| Strong transactional consistency needed across the candidate services | Keep them in one service and one database |
| Motivation is "cleaner code" or "modern stack" | Enforce module boundaries in the monolith instead |
| Scaling need is uniform across the app | Scale the monolith horizontally |

Valid drivers: independent deploy cadence for separate teams, sharply different scaling or availability profiles, fault isolation of a risky component, a technology constraint for one capability.

Distributed-monolith signals: shared database tables, synchronized releases, chatty synchronous call chains, shared domain libraries that force coordinated upgrades.

## Decomposition

| Pattern | Idea | Guidance |
|---------|------|----------|
| By business capability | One service per thing the business does (ordering, billing, shipping) | Stable over time; aligns with team ownership |
| By subdomain | One service per DDD subdomain / bounded context | Use the context map to find seams; core subdomains deserve the most care |
| Self-contained service | A service can answer a request without synchronously waiting on others | Raises availability; achieved with async collaboration and local data replicas |
| Service per team | Each service owned by exactly one team | Shared ownership is a coupling smell |
| Strangler application | Extract services from a monolith incrementally | Route by facade; move one capability at a time |

Boundary tests: Can the service be deployed alone? Does a typical feature change touch one service? Does it own its data? Three "no" answers mean the boundary is wrong.

## Data management

| Pattern | Problem solved | How | Tradeoffs and cautions |
|---------|----------------|-----|------------------------|
| Database per service | Coupling through a shared schema | Each service privately owns its data; others go through its API or events | No cross-service joins or ACID transactions; requires the patterns below |
| Shared database | Wanting simple ACID transactions and a single database to operate | Several services read and write the same tables | Published by microservices.io as a pattern, while its Database per Service page calls it an anti-pattern: development-time and runtime coupling between services. Our recommendation: a transitional step only |
| Saga | A business transaction spanning services | Sequence of local transactions, each with a compensating action for rollback | Eventual consistency; no isolation, so design for intermediate states; compensations must be idempotent |
| API Composition | Queries needing data from several services | A composer calls the owners and joins in memory | Simple; poor for large joins; availability is the product of its callees |
| CQRS | Queries that the write model serves poorly | Separate read models, updated from events, shaped for each query | Replication lag; extra moving parts; do not apply to simple CRUD |
| Event Sourcing | Need for a reliable audit trail and atomic state-plus-event publication | Persist state as an append-only sequence of events; rebuild state by replay | Steep learning curve; event schema evolution; queries need CQRS |
| Transactional Outbox | Updating the database and publishing a message atomically | Write the message to an outbox table in the same local transaction; a relay publishes it | At-least-once delivery, so consumers must be idempotent |
| Transaction log tailing / polling publisher | Getting outbox rows to the broker | Read the DB commit log (CDC), or poll the outbox table | Tailing is database-specific and makes duplicate avoidance tricky; polling works with any SQL database, but ordering is tricky and not every NoSQL store supports it |
| Domain Event | Letting other services react to a change | Aggregate emits an event describing what happened | Version events; include enough data to avoid callback queries |

### Saga coordination

| Aspect | Choreography | Orchestration |
|--------|--------------|---------------|
| Control | Each service reacts to events and emits the next | A coordinator tells each participant what to do |
| Coupling | Loose; no central component | Participants depend on the orchestrator's commands |
| Visibility | Flow is implicit, spread across services | Flow is explicit in one place |
| Risk | Cyclic event dependencies; hard to follow as steps grow | Orchestrator accumulating business logic |
| Use when | Few steps, simple flow | Many steps, branching, timeouts, or need for clear monitoring |

Never use distributed two-phase commit across services as the default; it couples availability and is rarely supported by brokers and NoSQL stores.

## Communication

| Pattern | Use when | Cautions |
|---------|----------|----------|
| Synchronous RPC (REST, gRPC) | Caller needs an immediate answer; simple request/response queries | Temporal coupling: both sides must be up; always pair with timeout, retry policy, and circuit breaker |
| Asynchronous messaging | Commands or events where the caller need not wait; buffering and load leveling | Harder to trace and debug; needs idempotent consumers and a broker to operate |
| Idempotent Consumer | Any at-least-once delivery | Record processed message IDs, or make the operation naturally idempotent (set, not increment) |
| API Gateway | Single entry point for external clients: routing, API composition, security, protocol translation | General guidance: keep business logic out, apply rate limiting here, and do not let it become a bottleneck team or a God service |
| Backends for Frontends (BFF) | Different kinds of client (web, mobile, partner) need different APIs: a separate gateway per kind of client | General guidance: let the client's team own its gateway; avoid duplicating domain logic |
| Service Discovery | Instances have dynamic addresses | Client-side or server-side lookup via a registry; usually provided by the platform (Kubernetes, mesh) |
| Messaging styles | Request/response, notifications, request/asynchronous response, publish/subscribe, publish/asynchronous response | Pick per interaction; document channel ownership |

Rules of thumb:

- Prefer async collaboration between services; reserve sync calls for queries at the edge.
- Avoid chains of synchronous calls: availability multiplies down, latency adds up.
- Every message and API carries a version; evolve contracts by adding, never by breaking.
- Design every write endpoint to be safely retried (idempotency key).

## Resilience

Only Circuit Breaker is a microservices.io pattern; the other rows come from Michael Nygard's *Release It!* and general practice.

| Pattern | Problem | Implementation notes |
|---------|---------|----------------------|
| Timeout (general) | A slow dependency holds threads and connections forever | Set on every remote call; derive from the caller's own deadline |
| Retry with backoff (general) | Transient failures | Exponential backoff with jitter; bounded attempts; only for idempotent operations; never retry at every layer (retry storms) |
| Circuit Breaker (microservices.io) | Repeated calls to a failing dependency make things worse | Trip open after a failure threshold, fail fast, probe in half-open, close on success |
| Bulkhead (general) | One failing dependency exhausts shared resources | Separate pools, queues, or limits per dependency or tenant |
| Fallback (general) | Degraded answer is better than none | Cached value, default, or reduced feature; make the degradation visible in metrics |
| Rate limiting / load shedding (general) | Overload | Reject early with a clear signal rather than slow down for everyone |
| Dead-letter queue (general) | Poison messages block a consumer | Move after N attempts; alert and provide a replay path |

## Observability

| Pattern | Purpose | Review signal |
|---------|---------|---------------|
| Log aggregation | Search logs from all instances in one place | Structured logs with service, request, and correlation IDs; no secrets or personal data |
| Application metrics | Quantify behavior and health | Rate, errors, duration per endpoint and dependency; business counters; alerts tied to user impact |
| Distributed tracing | Follow one request across services | Trace context propagated on every sync call and message |
| Health check API | Let the platform know whether an instance can serve | Separate liveness from readiness; readiness reflects critical dependencies |
| Exception tracking | Deduplicate and surface errors | Errors reported centrally with context |
| Audit logging | Record who did what and when | Written for security- or compliance-relevant actions; tamper-resistant |
| Log deployments and changes | Correlate incidents with releases | Deploy markers visible on dashboards |

## Testing

The first three rows are the microservices.io testing patterns; the rows marked "general" are common practice.

| Pattern | What it verifies | Notes |
|---------|------------------|-------|
| Consumer-driven contract test | A provider meets each consumer's actual expectations | Consumers publish contracts; the provider's build verifies them; replaces most cross-service end-to-end tests |
| Consumer-side contract test | The consumer's client can talk to the provider | Runs against a stub generated from the contract |
| Service component test | One service in isolation | Real service, dependencies replaced by test doubles or in-memory substitutes |
| Integration test per adapter (general) | An adapter works against the real technology | Use containers for database and broker |
| End-to-end test (general) | A critical journey across the system | Keep very few; slow and flaky by nature |

## Cross-cutting and deployment notes

- **Externalized configuration:** same artifact in every environment; config and secrets injected at runtime.
- **Microservice chassis / service template:** shared handling of logging, metrics, tracing, health, config so services do not reinvent it.
- **Access token:** the gateway authenticates; services receive and validate a token carrying identity, and still authorize locally.
- **Deployment:** one service per container; independent pipelines; backward-compatible releases enable rolling, blue-green, or canary deploys.
- **Schema migrations:** expand-contract so old and new versions run side by side.

Other patterns in the catalog, not detailed here: Command-side replica, Anti-corruption layer, Domain-specific protocol; Service registry, Self registration, 3rd party registration; deployment (multiple service instances per host, service instance per VM, service instance per container, serverless deployment, service deployment platform); UI composition (server-side page fragment composition, client-side UI composition).

## Distributed design review checklist

Justification

- [ ] The need for a separate service is stated and present (team, scaling, isolation, or technology).
- [ ] A modular monolith was considered and ruled out for a concrete reason.
- [ ] Each service is independently deployable and owned by one team.

Consistency

- [ ] Each piece of data has exactly one owning service; no shared tables.
- [ ] Every cross-service business transaction is identified, with its saga steps and compensations.
- [ ] The system tolerates the intermediate states a saga exposes; the UI communicates pending states.
- [ ] Stale reads from replicas or read models are acceptable where they occur, with a known lag bound.
- [ ] State change and message publication are atomic (outbox or event sourcing), never dual writes.

Idempotency

- [ ] Every message consumer is idempotent.
- [ ] Every retried write carries an idempotency key or is naturally idempotent.
- [ ] Message ordering assumptions are explicit; out-of-order and duplicate delivery are handled.
- [ ] Compensating actions are idempotent and cannot fail permanently.

Failure modes

- [ ] Every remote call has a timeout.
- [ ] Retries are bounded, backed off, jittered, and applied at one layer only.
- [ ] Circuit breakers or equivalent protect callers from failing dependencies.
- [ ] Resource pools are isolated per dependency.
- [ ] For each dependency: what the user sees when it is down, slow, or returning errors is defined.
- [ ] Poison messages go to a dead-letter queue with alerting and replay.
- [ ] No long synchronous call chains; no cyclic service dependencies.

Contracts and operations

- [ ] APIs and events are versioned and evolve compatibly.
- [ ] Consumer-driven contract tests guard each integration.
- [ ] Correlation IDs flow through every call and message; traces, metrics, and logs are in place.
- [ ] Liveness and readiness checks are distinct and meaningful.
- [ ] Security: authentication at the edge, authorization in each service, secrets externalized, sensitive actions audited.

## Sources

Primary source

- https://microservices.io/patterns/index.html

Also draws on

- Chris Richardson, *Microservices Patterns*
- Michael Nygard, *Release It!*
- Sam Newman, *Building Microservices*
- Eric Evans, *Domain-Driven Design*
