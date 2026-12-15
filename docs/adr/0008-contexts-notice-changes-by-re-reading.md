# Contexts notice changes by re-reading, not through events

When a context has to react to a change in another, such as Discovery to a withdrawal or Document Publishing to a closed account, it re-reads what the owner holds now and fixes the difference, every minute or so. Nothing is announced or queued. At the first version's size, tens of thousands of Documents, comparing everything is cheap. Each pass sees only the present state, so late, repeated or out-of-order changes can't happen, withdrawn and closed always win, and the same pass is the sweep that makes every erasure certain within 24 hours.

## Considered Options

- **Events written as jobs in the same transaction as the change**, delivered by a worker: the earlier design (the reverted ADR-0009). Rejected for now because it needs retries, duplicate and order handling, and still a separate sweep for erasure.
- **Updating the other context inside the same transaction**: rejected because withdrawing and closing must never wait for another context, and a fault in Discovery would make withdrawals fail.
- **A message broker**: rejected because it costs memory the home server doesn't have, can't share PostgreSQL's transaction, and is one more place holding identities to erase.
- **PostgreSQL notifications alone**: rejected because they are lost while the worker is down.

## Consequences

- The work grows with the size of the collection, not with the number of changes. When a pass takes too long, comparing only rows changed since the last pass, or moving to events, is the way out.
- The context map lists the changes each context notices instead of events it announces.
- Messages to a Contributor are the only queue: a table of pending messages, written with the Administrator's action and erased once sent or after 24 hours.
