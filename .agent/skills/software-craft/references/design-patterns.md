# Design Patterns

A pattern is a named answer to a recurring problem. No problem, no pattern. Before proposing one: state the concrete problem in the code, check the "do not use" column, and prefer the simpler alternative when it is enough. In languages with first-class functions, many classic patterns collapse into a function, closure, or map.

## Decision rule

1. Name the present problem (not a hypothetical one).
2. Try the simplest construct: function, closure, map, plain data, module.
3. Reach for a pattern only if the simple construct fails for a stated reason.
4. Use the pattern name in code or comments only if the team's codebase already does.
5. In review, flag a pattern with one implementation and no test seam as Speculative Generality.

## Creational patterns

| Pattern | Intent | Problem that justifies it | Do not use when / simpler alternative |
|---------|--------|---------------------------|---------------------------------------|
| Factory Method | Let a subtype or function decide which concrete class to create | Creation varies by context and callers must not know concrete types | One product type: call the constructor. A plain factory function usually suffices |
| Abstract Factory | Create families of related objects that must be used together | Several product families (themes, platforms, drivers) must stay consistent | One family, or products are unrelated: use separate factory functions |
| Builder | Assemble a complex object step by step | Many optional parts, ordering constraints, or validation before construction | Few fields: use a constructor with an options object and defaults |
| Prototype | Create objects by cloning an existing instance | Construction is costly or configured instances serve as templates | Objects are cheap to build; a spread copy or factory covers it |
| Singleton | Guarantee one instance with a global access point | A truly unique resource whose duplication would be incorrect | Almost always: it is global state that hides dependencies and hurts tests. Create one instance at the composition root and inject it |
| Object Pool | Reuse expensive objects instead of creating and destroying them | Measured allocation or setup cost (connections, threads, large buffers) | No measurement shows a cost; pooling adds state-leak and lifecycle bugs |

## Structural patterns

| Pattern | Intent | Problem that justifies it | Do not use when / simpler alternative |
|---------|--------|---------------------------|---------------------------------------|
| Adapter | Convert one interface into the one a client expects | Integrating a third-party or legacy API that you cannot change | You own both sides: change the interface directly |
| Bridge | Split an abstraction from its implementation so both vary independently | Two orthogonal dimensions would multiply subclasses | Only one dimension varies: use Strategy or plain composition |
| Composite | Treat single items and groups of items uniformly | Tree-shaped data with operations that apply to leaf and branch alike | Structure is flat or leaves and branches behave differently |
| Decorator | Add behavior to an object by wrapping it | Optional, stackable responsibilities without subclass explosion | One fixed combination: put it in the class. Function composition or middleware is often simpler |
| Facade | Offer a simple entry point to a complex subsystem | Clients are coupled to many subsystem details they do not need | The subsystem is already simple; the facade becomes a God Object |
| Flyweight | Share common state among many fine-grained objects | Measured memory pressure from huge numbers of similar objects | Object count is modest; the extra indirection costs clarity |
| Proxy | Stand in for another object to control access to it | Lazy loading, access control, caching, or remote access must be transparent to callers | Callers can call the real object; an explicit function wrapper is clearer |
| Private Class Data | Restrict write access to class attributes by moving them into a separate data object | Fields must be fixed at construction and the language cannot stop later writes | Rarely needed: use `readonly`, `final`, or private fields where the language has them |

## Behavioral patterns

| Pattern | Intent | Problem that justifies it | Do not use when / simpler alternative |
|---------|--------|---------------------------|---------------------------------------|
| Chain of Responsibility | Pass a request along handlers until one handles it | The handler set is dynamic or ordered, and the sender must not know the receiver | Handler is known up front: call it. An array of functions with a loop is enough |
| Command | Represent a request as an object | Undo/redo, queuing, scheduling, logging, or retrying operations | Just invoking behavior: pass a function |
| Interpreter | Evaluate sentences of a small language via a grammar of classes | A simple, stable domain language that users or config must express | Grammar is complex: use a parser library. Trivial rules: use data plus a function |
| Iterator | Traverse a collection without exposing its structure | Custom data structure needs uniform traversal | The language provides iterators or generators: use them |
| Mediator | Centralize communication between collaborating objects | Many-to-many references among peers have become unmanageable | Two or three collaborators; the mediator tends to grow into a God Object |
| Memento | Capture and restore an object's state without exposing internals | Undo or snapshots where encapsulation must hold | State is immutable or plain data: keep previous values in a list |
| Observer | Notify dependents when a subject changes | One-to-many updates where the subject must not know its dependents | A single known listener: call it directly. Beware leaks, ordering, and cascades |
| State | Change behavior when internal state changes | Many state-dependent conditionals with real transitions | Two or three states with trivial behavior: an enum and a switch |
| Strategy | Select one algorithm from a family at runtime | Interchangeable algorithms chosen by configuration or context | One algorithm exists. Otherwise pass a function or use a map of functions |
| Template Method | Fix an algorithm skeleton, let subtypes fill in steps | Several variants share the same sequence and differ in steps | Prefer composition: pass the varying steps as functions |
| Visitor | Add operations to a stable object structure without changing its classes | Many unrelated operations over a fixed set of node types (e.g. AST) | Node types change often; pattern matching on a union type is simpler |
| Null Object | Provide a do-nothing implementation instead of `null` | Repeated null checks that all select the same neutral behavior | Absence is an error that must be visible; a silent no-op would hide it |

```ts
// Strategy as a map of functions: no interface, no classes
const shippingCost: Record<Carrier, (kg: number) => number> = {
  standard: (kg) => 5 + kg * 0.5,
  express: (kg) => 12 + kg * 0.9,
};
const cost = shippingCost[order.carrier](order.weightKg);
```

## Patterns from game programming that generalize

Useful wherever there are simulations, real-time loops, many entities, or tight performance budgets (UIs, editors, embedded, streaming, emulators).

| Pattern | Intent | Problem that justifies it | Do not use when / downsides |
|---------|--------|---------------------------|-----------------------------|
| Game Loop | One repeating cycle reads input, advances the simulation, and draws, measuring each step against real time so the pace is the same on fast and slow machines | Continuous simulation or animation that must advance steadily whatever a frame costs | Event-driven apps with no continuous update. Delegating the cycle to the platform's own loop is a trade-off: less code, but control over timing is given up |
| Update Method | Give each entity one step of behavior per frame or tick | Many independent objects that evolve over time | Few objects, or strict ordering between them matters more than uniformity |
| Double Buffer | Make a series of incremental changes appear atomic | Readers must never observe a half-written state (rendering, simulation steps) | State is small enough to swap or lock; costs double memory |
| Component | Break an entity into parts, one per domain (input, physics, rendering), that it merely owns, so each domain's code sits in its own class | A class mixing rendering, physics, input, and AI; inheritance cannot express the combinations | Entities are simple; components add indirection and inter-component messaging |
| Event Queue | Park notifications or requests in a queue to be handled later: the sender returns at once and the receiver chooses its own moment | Sender must not block; work must be buffered, batched, or deferred | A synchronous response is needed; beware feedback loops and stale state |
| Service Locator | A central registry hands out whichever implementation of a service is currently registered, so callers know neither its concrete class nor how it was set up | Cross-cutting services (logging, audio) needed deep in code where injection is impractical | Default to dependency injection. Downsides: the lookup can fail at runtime, the service cannot know who is using it, and dependencies become hidden. Secondary, general observation: it is global state, which makes tests harder |
| Type Object | Define new "types" as data instances rather than classes | Many variants differing only in data; designers or config must add them | Variants differ in real behavior; then code is required |
| Subclass Sandbox | The base class supplies a protected toolkit plus one abstract hook; every subclass implements the hook by combining only those tools | Many similar subclasses that must stay decoupled from the rest of the system | The base class grows into a God Object of helper operations |
| Bytecode | Encode behavior as data executed by a small virtual machine | Behavior is tedious or error-prone to write in the host language, compile-and-iterate cycles are too slow, or untrusted behavior must be sandboxed (our example: user-made mods) | Embedding an existing scripting language or config is enough; a VM is costly to build and debug |
| Dirty Flag | Avoid recomputing derived data until it is needed | Expensive derived data with primary data changing more often than it is read | Recalculation is cheap; a missed invalidation is a subtle bug |
| Data Locality | Arrange data to exploit CPU caching | Profiling shows cache misses dominating a hot loop | No profile evidence; it trades abstraction for speed |
| Spatial Partition | Index objects by position to find neighbors quickly | Proximity or collision queries over many objects are too slow | Few objects; a linear scan is simpler and fast enough |

Also from the same catalog, already covered above: Command, Flyweight, Observer, Prototype, Singleton, State, Object Pool.

## Pattern selection by symptom

| Symptom in the code | Consider | Check the simpler option first |
|---------------------|----------|--------------------------------|
| Growing `switch` on a type tag in several places | Strategy, State, polymorphism | Map of functions |
| Behavior depends on an object's mode with real transitions | State | Enum plus one switch |
| Constructor with many optional parameters | Builder | Options object with defaults |
| Callers must not know which concrete class they get | Factory Method | Factory function |
| Sets of related objects must match (per platform or theme) | Abstract Factory | Config object holding the set |
| Third-party API does not fit your interface | Adapter | Thin wrapper function |
| Clients tangled in a subsystem's internals | Facade | Module exporting a few functions |
| Need optional, combinable extra behavior | Decorator | Higher-order function, middleware |
| Need undo, queueing, or retry of operations | Command, Memento | List of closures or past states |
| Many objects must react to a change | Observer, Event Queue | Direct call when listeners are known |
| Peers reference each other in a web | Mediator | Lift state to a common parent |
| Tree of parts treated like a single part | Composite | Recursive function over a union type |
| New operations over a fixed set of node types | Visitor | Pattern matching / switch on a tagged union |
| Null checks repeated for the same default | Null Object | Default value at the boundary |
| Expensive object needed lazily or guarded | Proxy | Lazy getter, explicit cache |
| Repeated costly creation, measured | Object Pool, Flyweight, Prototype | Measure again after simplifying |
| Subclass explosion over two dimensions | Bridge | Composition with two injected parts |
| Same algorithm skeleton, different steps | Template Method | Function taking step callbacks |
| Derived value recomputed too often | Dirty Flag | Memoize |
| Entity class mixing unrelated domains | Component | Extract Class |
| Request should try handlers in order | Chain of Responsibility | Array of functions, first match wins |

## Pattern smells in review

| Observation | Finding |
|-------------|---------|
| Interface or abstract class with one implementation, no boundary, no test seam | Speculative Generality — inline it |
| Singleton reached from business logic | Hidden dependency — inject it |
| Factory that only calls `new` with the same arguments | Lazy Class — call the constructor |
| Observer cascade where one event triggers others unpredictably | Hard-to-trace control flow — make the flow explicit |
| Decorator stack whose order silently matters | Fragile composition — document or collapse |
| Visitor over a type set that changes every sprint | Wrong tradeoff — use polymorphism or pattern matching |
| Mediator or Facade accumulating business rules | God Object in the making — move rules to their owners |
| Service Locator in new code | Prefer constructor injection |
| Pattern name in a class name with no pattern behavior (`UserManagerFactoryImpl`) | Naming noise — rename by purpose |

## Sources

- https://refactoring.guru/design-patterns
- https://sourcemaking.com/design_patterns
- https://gameprogrammingpatterns.com/contents.html
- Gamma, Helm, Johnson, Vlissides, *Design Patterns*
