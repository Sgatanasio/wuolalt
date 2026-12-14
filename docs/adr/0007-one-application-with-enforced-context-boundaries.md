# One application with enforced context boundaries

The five contexts ship as one backend application, released as one build and run as two processes: one answers web requests and the other does background work. One person builds and runs wuolalt on a server with two slow cores, so separate services would cost more than they give. Boundaries inside one application erode unless something enforces them, so a violation must fail automatically: lint rules refuse imports that reach into another context, and PostgreSQL refuses queries outside the context's own schema.

## Considered Options

- **One service per context**: rejected because one person would run five services, publishing would depend on Membership being reachable over a network, and the rule that a Published Document's Subject always exists (ADR-0005) would become a distributed problem.
- **Only Discovery as a separate service**: rejected for now because its load is small. It stays the easiest to move out, since it is read-only and nothing depends on it.
- **One process for web requests and background work**: rejected because a heavy job would slow down visitors, and a crash in either would stop both.
- **One package per context**: rejected because it doesn't separate the layers inside a context, so lint rules are needed anyway.
- **One database per context**: rejected because it rules out a transaction across contexts, one of the two ways to guarantee ADR-0005.

## Consequences

- All database access goes through one helper that switches to the context's PostgreSQL role in each transaction. The database library has to allow this.
- The roles guard against mistakes, not against malicious code, which could switch roles.
- Contexts don't join or reference each other's tables. The one exception is the foreign key that guarantees ADR-0005 (ADR-0008).
- A context that needs its own scaling, releases or isolation is a reason to split it out. Its callers already use only its public interface, but calls that were in-process would then need to handle network failures.
