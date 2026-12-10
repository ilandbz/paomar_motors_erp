# Frontend Patterns

Framework-neutral where possible; examples use React-style terms with equivalents noted. Match the project's framework idioms and existing component conventions first.

Attribution: Component patterns, Rendering strategies, Performance patterns, and JavaScript pattern cautions follow patterns.dev. The state-placement table, the accessibility and security checklists, and rows such as controlled/uncontrolled, image optimization, memoization, and the layout-space, vendor-chunk, barrel-file, and data-saver cautions are general practice from the works under Also draws on.

## Component patterns

| Pattern | Intent | Use when | Avoid when / modern alternative |
|---------|--------|----------|---------------------------------|
| Container / Presentational | Separate how things look from how data is obtained | A view is reused with different data sources; visual components must be testable in isolation and shown in a catalog | Do not split every component by rule. A hook or composable often replaces the container while the view stays presentational |
| Hooks / Composables | Extract reusable stateful logic as functions | Logic (fetching, subscriptions, form state) is shared across components | Logic is used once and is short; keep it inline. Do not hide unrelated effects in one hook |
| Compound Components | Related components share implicit state to form one flexible widget | Building design-system widgets (tabs, select, accordion, menu) whose parts the consumer arranges | A simple component with a few props; the implicit coupling is not worth it |
| Render Props | Share logic by passing a function that returns UI | Consumer must control rendering with data supplied by the provider; virtualized lists, headless libraries | Sharing plain stateful logic: use a hook. Nested render props become unreadable |
| Higher-Order Component | Wrap a component to inject props or behavior | Legacy class components; uniform cross-cutting wrapper applied to many components unchanged | New code: hooks give the same reuse without wrapper nesting, prop-name collisions, or opaque prop origins |
| Provider (context) | Make data available to a subtree without passing props through every level | Low-frequency global data: theme, locale, current user, feature flags | High-frequency state: every consumer re-renders. Split contexts or use a store with selectors |
| Controlled / Uncontrolled | Decide whether parent or component owns input state | Controlled for validation and derived UI; uncontrolled for simple forms and performance | Mixing both in one component |
| Headless component | Provide behavior and accessibility with no markup or styles | Custom design over standard interaction logic | The design system already supplies the widget |
| Slots / children composition | Pass UI as children or named slots instead of configuration props | A component is growing boolean and string props to customize its content | — |

When hooks replace HOC and render props: whenever the goal is reusing stateful logic rather than wrapping or controlling rendering. Keep HOCs only where a wrapper genuinely adds a boundary (error boundary, legacy code), and render props where the consumer needs rendering control.

```tsx
// Logic in a hook, view stays presentational
function useProducts(category: string) {
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    let active = true;
    fetchProducts(category).then((p) => active && setProducts(p));
    return () => { active = false; };
  }, [category]);
  return products;
}

function ProductList({ products }: { products: Product[] }) {
  return <ul>{products.map((p) => <li key={p.id}>{p.name}</li>)}</ul>;
}
```

### Component design rules

- One responsibility per component; split when it holds unrelated state or exceeds what fits on a screen.
- Props are the public API: few, typed, named by intent. Many boolean props signal a need for composition or variants.
- Derive, do not duplicate: compute values from props and state during render instead of mirroring them in state.
- Keep effects for synchronizing with external systems only; never for deriving state or handling user events.
- Stable, unique `key` for list items; never the array index for reorderable lists.
- No business rules in components; move them to plain functions that can be unit-tested.
- Avoid prop drilling beyond two or three levels; first try composition (pass elements down), then context.

## State management placement

Put state at the lowest level that satisfies all its readers. Choose by the kind of state, not by habit.

| Kind of state | Examples | Place it in |
|---------------|----------|-------------|
| Local UI state | Open/closed, input text, hover | The component |
| Shared sibling state | Selection used by two neighbors | Nearest common parent (lift state up) |
| Server state | Fetched data, mutations, cache | A data-fetching cache library or framework loader; not a hand-rolled global store |
| URL state | Filters, pagination, current tab, search | Route path and query parameters; must survive reload and be shareable |
| Form state | Field values, validation, dirty flags | Form library or local state; rarely global |
| Global client state | Session, theme, cart, cross-page wizard | Context for low-frequency data; a store with selectors for frequent updates |
| Persistent client state | Preferences, drafts | Storage, synchronized through one module |

Findings to raise:

- Server data copied into a global store and synchronized by hand.
- State stored that can be derived from other state or props.
- Global store used for state read by one component.
- UI state that should be in the URL lost on refresh.
- One large context whose every change re-renders the whole tree.

## Rendering strategies

| Strategy | How it works | Strengths | Weaknesses |
|----------|--------------|-----------|------------|
| CSR — client-side rendering | Server sends a minimal shell; the browser fetches and renders everything | Simple hosting; rich interactivity; cheap server | Slow first paint and poor SEO; large bundles |
| SSR — server-side rendering | HTML rendered per request, then hydrated | Fast first content; SEO; personalized data | Server cost per request; slower time to first byte; hydration cost |
| SSG — static site generation | HTML built ahead of time and served from a CDN | Fastest delivery; cheap; resilient | Content stale until rebuild; long builds for many pages |
| ISR — incremental static regeneration | Static pages regenerated in the background on a schedule or on demand | Static speed with fresher content; no full rebuild | Brief staleness; cache invalidation rules to manage |
| Streaming SSR | Server sends HTML in chunks as data resolves | Early first byte and first paint; slow sections do not block fast ones | Needs framework and infrastructure support; more complex error handling |
| Progressive / selective hydration | Hydrate parts of the page in priority order or on demand | Earlier interactivity for critical parts; less main-thread blocking | Unhydrated regions look ready but are not yet interactive |
| Islands architecture | Static HTML with isolated interactive components | Minimal JavaScript on content-heavy pages | Sharing state between islands is awkward |
| Server Components | Components run only on the server and send rendered output, not their code | Smaller client bundles; direct data access; no client-side fetch waterfalls | Cannot hold state or use browser APIs; requires a clear server/client boundary |

### Selection table

| Page characteristics | Choose |
|----------------------|--------|
| Marketing, docs, blog; same for all users; changes rarely | SSG |
| Catalog or content that changes hourly/daily; many pages | ISR |
| Personalized or request-dependent content that needs SEO | SSR, streaming where supported |
| Page with slow data sources next to fast ones | Streaming SSR with suspense boundaries |
| Authenticated dashboard or internal tool; SEO irrelevant | CSR, or server components plus client islands |
| Content-heavy page with a few widgets | Islands, or server components |
| Highly interactive app-like experience (editor, canvas) | CSR with code splitting |
| Data-heavy views in a server-components framework | Server components by default; mark client only where interactivity is needed |

Mix per route. The right answer is rarely one strategy for the whole application.

## Performance patterns

Measure first (Core Web Vitals: LCP, INP, CLS; bundle analyzer). Optimize the measured bottleneck only.

| Pattern | What it does | Apply when | Caution |
|---------|--------------|------------|---------|
| Route-based code splitting | One chunk per route | Always, for multi-page apps | Preload the likely next route to hide the delay |
| Import on visibility | Load a component when it scrolls into view | Below-the-fold heavy sections (maps, charts, comments) | Reserve layout space to avoid shifts |
| Import on interaction | Load code when the user triggers it | Mainly third-party widgets (chat, video embeds, heavy editors) shown first as a lightweight facade | First-party code: prefer prefetching when possible. Preconnect to the third-party origin on hover to cut perceived latency |
| Dynamic import | Request a module at runtime | Any non-critical code; the base of the three above | Provide loading and error states |
| Bundle splitting | Separate vendor and shared chunks | Large apps with stable dependencies | Too many tiny chunks hurt as well |
| Tree shaking | Drop unused exports at build time | Always; requires ES modules and side-effect-free packages | Barrel files and side-effectful imports defeat it; import specific members |
| Preload | Fetch a resource needed for the current page early, high priority | LCP image, critical font, above-the-fold chunk | Overuse competes with truly critical resources |
| Prefetch | Fetch a resource likely needed for the next navigation at idle priority | Next route, likely interaction | Respect data-saver and slow connections |
| List virtualization | Render only the visible rows of a long list | Hundreds of rows or more, measured jank | `content-visibility: auto` is the lighter alternative when the rows can stay in the DOM. General cautions: virtualization breaks find-in-page and needs care for accessibility and variable heights |
| Third-party script loading | Control when external scripts load | Analytics, ads, chat, tags | Load `async`/`defer` or after interaction; self-host or facade heavy embeds; audit regularly |
| Image optimization | Right size, modern format, lazy loading | Every image | Set width and height; never lazy-load the LCP image |
| Memoization | Skip recomputation or re-render | Profiled expensive work or re-render storms | Applied everywhere it adds noise and stale-closure bugs |
| Compression and caching | Smaller transfers, fewer requests | Always | Content-hashed filenames with long cache lifetimes |
| PRPL-style loading | Push critical, render initial route, pre-cache, lazy-load the rest | App-like sites on slow networks | HTTP/2 server push is effectively dead (removed from Chrome); do the "push" step with `preload`, `modulepreload`, and 103 Early Hints |

Common waste: whole utility or icon library imported for one function; moment-style date libraries for one format; unused polyfills; duplicated dependencies across chunks; fetch waterfalls where requests could run in parallel or on the server.

## JavaScript pattern cautions

| Pattern | Still useful for | Caution |
|---------|------------------|---------|
| Module | Encapsulation with explicit imports and exports | Prefer ES modules; avoid side effects at import time; avoid barrel files that defeat tree shaking and create cycles |
| Singleton | Genuinely shared resources: a connection pool, a feature-flag client, a single WebSocket | Module scope is almost always the simpler choice: ES modules are evaluated once, so a class-based singleton adds only hidden global state. Shared mutable module state makes tests order-dependent |
| Observer / pub-sub | DOM events, external stores, streams | Always unsubscribe on cleanup; untracked subscriptions leak. Event buses hide data flow; prefer explicit props, callbacks, or a store |
| Proxy | Reactivity systems, validation, logging at a boundary | Hidden behavior on plain property access surprises readers; measurable overhead in hot paths |
| Mixin | — | Name collisions and implicit dependencies; use composition or hooks |
| Prototype | Understanding the language's inheritance | Never modify built-in prototypes |
| Mediator / middleware | Request pipelines, store middleware | Order dependence must be documented |
| Flyweight | Huge numbers of similar objects (grid cells, particles) | Only with a measured memory problem |
| Factory | Creating varied objects from configuration | A plain function returning an object is the factory |
| Command | Undo/redo, action queues | Otherwise just call the function |

## Frontend review checklist

Components

- [ ] Each component has one responsibility and a small typed props API.
- [ ] No business rules in the view; logic lives in hooks or plain functions.
- [ ] No state that duplicates props or can be derived.
- [ ] Effects only synchronize with external systems and clean up after themselves.
- [ ] List keys are stable and unique.
- [ ] Loading, empty, and error states exist for every async view.

State and data

- [ ] State lives at the lowest sufficient level.
- [ ] Server state is handled by a cache layer, not copied into a global store.
- [ ] Shareable UI state is in the URL.
- [ ] No request waterfalls that could be parallel or moved to the server.
- [ ] Race conditions and stale responses are handled (cancel or ignore outdated requests).

Rendering and performance

- [ ] Rendering strategy fits each route's content and freshness needs.
- [ ] Routes are code-split; heavy non-critical code loads on visibility or interaction.
- [ ] Imports are specific; no whole-library imports for single functions.
- [ ] Images have dimensions, suitable formats, and lazy loading below the fold.
- [ ] Long lists are virtualized or paginated.
- [ ] Third-party scripts are deferred and justified.
- [ ] Optimizations such as memoization are backed by a measurement.

Accessibility basics

- [ ] Semantic HTML first: `button` for actions, `a` for navigation, headings in order, landmarks present.
- [ ] Every interactive element is reachable and operable by keyboard, with a visible focus indicator.
- [ ] Form controls have associated labels; errors are announced and linked to their fields.
- [ ] Images have meaningful `alt` text, or empty `alt` when decorative.
- [ ] Text and essential UI meet contrast requirements; information is not conveyed by color alone.
- [ ] ARIA is used only when native elements cannot express the role; custom widgets follow the expected keyboard pattern.
- [ ] Focus is managed on route changes, dialogs, and menus; dialogs trap and restore focus.
- [ ] Layout works at 200% zoom and small viewports; motion respects reduced-motion preferences.

Robustness and security

- [ ] User-supplied content is never injected as raw HTML without sanitization.
- [ ] No secrets or privileged logic in client code; the server enforces authorization.
- [ ] Errors are contained by boundaries and reported.

## Sources

Primary source

- https://www.patterns.dev/

Also draws on

- web.dev (Core Web Vitals, loading performance)
- React documentation (react.dev)
- W3C WCAG 2.2
- OWASP Cheat Sheet Series
