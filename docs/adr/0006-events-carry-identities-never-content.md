# Events carry identities, never content

An event that crosses a context boundary says only what happened, when, and to which Document, account or catalogue entry. A context that needs more asks the owner, which answers with what is true now. Withdrawal and closing an account must erase content and personal data (ADR-0001, ADR-0004), and every copy inside an event would be one more thing to find and erase.

## Considered Options

- **Events that carry the details**, so receivers never have to ask: rejected because titles, descriptions and Public Names would survive in any event that is stored, delayed or retried.
- **Events that also say who the Contributor is or who gave a Useful Mark**: rejected because a kept history would show which Documents came from the same person, even after their account closes.

## Consequences

- Receivers depend on the owner being reachable to catch up, and must retry until it is.
- A receiver may ask after things have changed again. It gets the present state, so late or repeated events do no harm.
- The history of events can't be used to rebuild what a Document said. Discovery is rebuilt by asking the other contexts.
