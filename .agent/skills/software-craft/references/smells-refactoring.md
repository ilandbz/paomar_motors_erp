# Code Smells, Refactorings, and Anti-Patterns

A smell is a symptom, not a verdict. Report it only with a location and the cost it causes. Each row gives: how to detect it, what to do, and when leaving it alone is correct.

## Refactoring discipline

1. Confirm tests cover the code. If not, write characterization tests first.
2. Make one small behavior-preserving change.
3. Run tests. Green: commit. Red: revert the step, do not debug forward.
4. Repeat. Keep refactoring commits separate from behavior changes.
5. Stop when the planned change becomes easy; do not polish beyond need.

## Smell families

### Bloaters

Code that has grown too large to work with.

| Smell | Detection signal | Refactoring | Acceptable when |
|-------|------------------|-------------|-----------------|
| Long Method | Needs scrolling; section comments; many locals | Extract Method, Replace Temp with Query, Decompose Conditional, Replace Method with Method Object | Flat sequential script or generated code with no branching |
| Large Class | Many fields and methods; field subsets used by disjoint methods | Extract Class, Extract Subclass, Extract Interface | Cohesive data holder with trivial behavior |
| Primitive Obsession | Strings and numbers standing for domain concepts; validation repeated at each use | Replace Data Value with Object, Replace Type Code with Class / Subclasses / State, Introduce Parameter Object | Throwaway code; value has no rules or behavior |
| Long Parameter List | Four or more parameters; callers pass `null` placeholders | Introduce Parameter Object, Preserve Whole Object, Replace Parameter with Method Call | Removing parameters would couple unrelated classes |
| Data Clumps | The same group of values travels together across signatures and fields | Extract Class, Introduce Parameter Object | Grouping would create an unwanted dependency between modules |

### Object-Orientation Abusers

Incomplete or incorrect use of OO mechanisms.

| Smell | Detection signal | Refactoring | Acceptable when |
|-------|------------------|-------------|-----------------|
| Switch Statements | Same type-tag `switch`/`if` chain repeated in several places | Replace Conditional with Polymorphism, Replace Type Code with Subclasses or State/Strategy, Replace Parameter with Explicit Methods | Single switch in a factory; simple mapping; language with exhaustive pattern matching |
| Temporary Field | Field populated only in some code paths, empty otherwise | Extract Class, Introduce Null Object, Replace Method with Method Object | Rare; lazy cache that is clearly documented |
| Refused Bequest | Subclass ignores or disables inherited members | Replace Inheritance with Delegation, Extract Superclass; Push Down Method/Field (Fowler) | Never for behavior-breaking overrides; tolerable for unused harmless members |
| Alternative Classes with Different Interfaces | Two classes do the same job under different method names | Rename Method, Move Method, Extract Superclass | Classes live in separate libraries you do not own |

### Change Preventers

One change forces many edits.

| Smell | Detection signal | Refactoring | Acceptable when |
|-------|------------------|-------------|-----------------|
| Divergent Change | One class edited for many unrelated reasons | Extract Class, Extract Superclass | Small class early in a project where axes of change are not yet known |
| Shotgun Surgery | One logical change touches many classes | Move Method, Move Field, Inline Class | Cross-cutting change that is genuinely systemic (e.g. a rename) |
| Parallel Inheritance Hierarchies | Adding a subclass in one tree forces a subclass in another | Move Method and Move Field until one hierarchy is empty, then remove it | Merging would make the design more convoluted than the duplication |

### Dispensables

Things whose removal makes code clearer.

| Smell | Detection signal | Refactoring | Acceptable when |
|-------|------------------|-------------|-----------------|
| Comments | Comment explains what a block does | Extract Method, Rename Method, Extract Variable, Introduce Assertion | Comment explains why, or a complex algorithm with no simpler form |
| Duplicate Code | Same structure in several places that changes for the same reason | Extract Method, Pull Up Field, Pull Up Constructor Body, Form Template Method, Extract Superclass, Extract Class, Consolidate Conditional Expression | Copies change for different reasons; merging would couple contexts |
| Lazy Class | Class does too little to justify its existence | Inline Class, Collapse Hierarchy | Placeholder for imminent, committed work |
| Data Class | Only fields and accessors; behavior lives in its users | Move Method into it, Encapsulate Field, Encapsulate Collection, Hide Method | DTOs, records, and messages at boundaries |
| Dead Code | Unreachable or unused code, parameters, flags | Delete; Inline Class; Remove Parameter | Never; version control keeps history |
| Speculative Generality | Abstractions, hooks, or parameters for futures that have not arrived | Collapse Hierarchy, Inline Class, Inline Method, Remove Parameter | Published framework API whose extension points are the product |

### Couplers

Excessive coupling, or excessive delegation in its place.

| Smell | Detection signal | Refactoring | Acceptable when |
|-------|------------------|-------------|-----------------|
| Feature Envy | Method uses another object's data more than its own | Move Method, Extract Method then Move | Behavior deliberately kept apart from data (Strategy, Visitor) |
| Inappropriate Intimacy | Classes reach into each other's internals | Move Method/Field, Extract Class, Hide Delegate, Change Bidirectional Association to Unidirectional, Replace Delegation with Inheritance | Tightly bound pair intentionally hidden inside one module |
| Message Chains | `a.b().c().d()` across object boundaries | Hide Delegate, Extract Method then Move Method | Fluent APIs, builders, stream pipelines |
| Middle Man | Class mostly forwards calls | Remove Middle Man; Inline Method (Fowler) | Intentional Proxy or Decorator; forwarding added on purpose to keep classes from depending on each other |

### Other Smells

Outside the five families.

| Smell | Detection signal | Refactoring | Acceptable when |
|-------|------------------|-------------|-----------------|
| Incomplete Library Class | Library lacks a needed operation and cannot be changed | Introduce Foreign Method (one or two methods), Introduce Local Extension (several) | Never free: every extension is extra maintenance each time the library changes, so add one only when the missing behavior is truly needed |

## Refactoring catalog

### Composing Methods

Tame method bodies.

| Technique | Use when |
|-----------|----------|
| Extract Method | A fragment can be named; reduces length and duplication |
| Inline Method | The body is as clear as the name; pointless indirection |
| Extract Variable | An expression is hard to read; name its parts |
| Inline Temp | A temp holds a simple expression and blocks another refactoring |
| Replace Temp with Query | A temp stores a derived value needed in several methods |
| Split Temporary Variable | One variable is reused for different purposes |
| Remove Assignments to Parameters | A parameter is reassigned in the body |
| Replace Method with Method Object | Locals are too entangled to extract methods |
| Substitute Algorithm | A clearer or simpler algorithm does the same job |

### Moving Features between Objects

Put responsibilities where they belong.

| Technique | Use when |
|-----------|----------|
| Move Method | A method uses another class more than its own |
| Move Field | A field is used more by another class |
| Extract Class | One class does the work of two |
| Inline Class | A class no longer pulls its weight |
| Hide Delegate | Clients navigate through an object to reach its collaborator |
| Remove Middle Man | A class is all forwarding and adds nothing |
| Introduce Foreign Method | You need one extra method on a class you cannot modify |
| Introduce Local Extension | You need several such methods; wrap or subclass locally |

### Organizing Data

Make data handling explicit and safe.

| Technique | Use when |
|-----------|----------|
| Self Encapsulate Field | Direct field access blocks overriding or lazy init |
| Replace Data Value with Object | A primitive has gained rules or behavior |
| Change Value to Reference | Many identical instances should be one shared entity |
| Change Reference to Value | A reference object is small, immutable, and awkward to manage |
| Replace Array with Object | Array positions carry different meanings |
| Duplicate Observed Data | Domain data is trapped inside UI classes |
| Change Unidirectional Association to Bidirectional | Both sides truly need to navigate |
| Change Bidirectional Association to Unidirectional | One direction is no longer used |
| Replace Magic Number with Symbolic Constant | A literal has meaning |
| Encapsulate Field | A field is public |
| Encapsulate Collection | A getter exposes a mutable collection |
| Replace Type Code with Class | A type code has no effect on behavior |
| Replace Type Code with Subclasses | A type code changes behavior and is fixed for the object's life |
| Replace Type Code with State/Strategy | A type code changes behavior and can change at runtime |
| Replace Subclass with Fields | Subclasses differ only in constant-returning methods |

### Simplifying Conditional Expressions

Make branching readable.

| Technique | Use when |
|-----------|----------|
| Decompose Conditional | Condition and branches are complex; name each part |
| Consolidate Conditional Expression | Several checks lead to the same result |
| Consolidate Duplicate Conditional Fragments | Same code sits in every branch |
| Remove Control Flag | A boolean variable steers a loop; use `break`/`return` |
| Replace Nested Conditional with Guard Clauses | Special cases obscure the main path |
| Replace Conditional with Polymorphism | Behavior varies by type across several conditionals |
| Introduce Null Object | Repeated null checks select a default behavior |
| Introduce Assertion | Code assumes a condition that is not stated |

### Simplifying Method Calls

Clarify interfaces.

| Technique | Use when |
|-----------|----------|
| Rename Method | The name does not reveal the purpose |
| Add Parameter / Remove Parameter | A method needs more, or no longer uses, information |
| Separate Query from Modifier | A method returns a value and also changes state |
| Parameterize Method | Several methods differ only in a literal value |
| Replace Parameter with Explicit Methods | A parameter selects which code runs |
| Preserve Whole Object | Several values are pulled from one object and passed on |
| Replace Parameter with Method Call | The callee can obtain the value itself |
| Introduce Parameter Object | A group of parameters travels together |
| Remove Setting Method | A field must not change after construction |
| Hide Method | A method is not used outside its class |
| Replace Constructor with Factory Method | Construction needs a name, a choice of subtype, or caching |
| Replace Error Code with Exception | A special return value signals failure |
| Replace Exception with Test | An exception handles a condition the caller could check |

### Dealing with Generalization

Move behavior along a hierarchy, or dissolve it.

| Technique | Use when |
|-----------|----------|
| Pull Up Field / Method / Constructor Body | Subclasses duplicate a member |
| Push Down Field / Method | A member is relevant to only some subclasses |
| Extract Subclass | Some features are used only in certain instances |
| Extract Superclass | Two classes share fields and behavior |
| Extract Interface | Several clients use the same subset of a class |
| Collapse Hierarchy | Subclass and superclass are practically the same |
| Form Template Method | Subclasses run the same steps with different details |
| Replace Inheritance with Delegation | Subclass uses only part of the parent or violates substitution |
| Replace Delegation with Inheritance | A class delegates every method to another and is truly a subtype |

## Choosing the first move

| Situation | Start with |
|-----------|-----------|
| Cannot understand a method | Rename, Extract Variable, Extract Method |
| Cannot test a class | Extract the dependency behind a parameter or interface, then inject |
| Adding a variant to a type switch | Replace Conditional with Polymorphism first, then add the variant |
| Feature touches many files | Move Method/Field to gather the behavior, then change it once |
| Deep nesting | Guard clauses, then Decompose Conditional |
| Inheritance fights back | Replace Inheritance with Delegation |
| No tests and risky code | Characterization tests around the seam before any edit |

## Classic anti-patterns

Names follow the *AntiPatterns* book (Brown et al.) as catalogued by sourcemaking. Premature Optimization, Magic Numbers and Strings, and Cargo Cult Programming are common industry terms, not entries of that catalogue.

| Anti-pattern | Signal | Way out |
|--------------|--------|---------|
| The Blob (alias: God Object) | One class knows or controls most of the system; everything imports it | Extract Class by responsibility; move behavior to the data it uses; shrink step by step behind the existing interface |
| Spaghetti Code | Tangled control flow, global state, no discernible structure | Characterization tests, then Extract Method and guard clauses to expose structure; isolate state |
| Golden Hammer | One familiar tool or pattern applied to every problem | State the problem first; compare with the simplest alternative; allow the solution to vary by context |
| Lava Flow | Dead or poorly understood code kept because nobody dares remove it | Trace usage, add coverage, delete in small verified steps; document what remains |
| Cut-and-Paste Programming (alias: Copy-Paste Programming) | Near-identical blocks diverging silently; bug fixed in one copy only | Extract the shared knowledge once the copies demonstrably change together |
| Premature Optimization | Complexity added for speed without a measurement | Measure first; optimize only the proven hot path; keep the simple version until then |
| Boat Anchor | Unused component kept "in case" | Delete it |
| Magic Numbers and Strings | Unexplained literals scattered around | Replace Magic Number with Symbolic Constant |
| Cargo Cult Programming | Patterns or rituals copied without understanding their purpose | Ask what problem each piece solves; remove those with no answer |
| Poltergeist | Short-lived classes that only pass control along | Inline Class; move behavior to the real owner |

## Sources

- https://refactoring.guru/refactoring
- https://sourcemaking.com/refactoring
- https://sourcemaking.com/antipatterns
- https://refactoring.com/catalog/
- Martin Fowler, *Refactoring* (2nd ed.)
- Brown et al., *AntiPatterns*
