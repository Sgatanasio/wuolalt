# Events travel as jobs, and a sweep makes erasure certain

When a context commits a change, the same transaction writes one job for each reaction to it, in PostgreSQL, and the worker runs them with graphile-worker. A job is deleted once it succeeds, so no history of events is kept (ADR-0006). Every reaction uses only the identity it was given and asks the owner what is true now, so late, repeated or out-of-order events do no harm. Reactions alone can't promise erasure: a Useful Mark given while its Document is being withdrawn can commit after the reaction that removed the marks. So an hourly sweep compares each context's copies with their owners and erases what is left over. Events give speed, and the sweep gives the 24-hour guarantee.

## Considered Options

- **A message broker** (Redis, RabbitMQ, NATS): rejected because it needs memory the server doesn't have, is one more thing to back up and erase from, and can't join the transaction that makes the change, so an event could still be lost.
- **One stored stream of events, read by each context from where it left off**: rejected because it keeps a history of events, and one failing reaction holds up everything behind it in that context.
- **Locks between contexts** to close the race at the moment of withdrawal or closing: rejected because they would tie the contexts' transactions together through their public interfaces.
- **pg-boss** instead of graphile-worker: it allows a 24-hour deadline and a capped retry wait out of the box. It was rejected because it keeps finished jobs for days by default and checks for work every two seconds. graphile-worker deletes a job when it succeeds and is woken by PostgreSQL at once.

## Consequences

- A job never gives up. graphile-worker's wait between attempts grows to about six hours and can't be capped, so the hourly sweep, not the retry, is what makes erasure prompt when a reaction keeps failing.
- An erasure job still unfinished after six hours is a fault that whoever runs wuolalt is told about. Anything the sweep has to erase is recorded as a warning.
- Adding a job needs the queue's owner rights, so each context's role calls one small wrapper function and never touches the queue's tables.
- A job may hold personal data until it finishes, such as a message's title or an address to forget. Logs and failure records never include a job's contents.
- The sweep looks only for what should have been erased. A copy that is merely out of date, such as an old Subject name in Discovery, is fixed by rebuilding Discovery.
