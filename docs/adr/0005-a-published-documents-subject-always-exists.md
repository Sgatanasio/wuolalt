# A Published Document's Subject always exists

The Academic Catalogue owns Subjects and Document Publishing uses them, yet a Published Document's Subject must exist at every moment. This is the only rule that may never be broken, even briefly, across two contexts. Checking that a Subject exists and then publishing is not enough, because an Administrator could remove it in between, so whatever we build must close that gap.

## Considered Options

- **Accepting a rare Document with a missing Subject**, for an Administrator to repair: rejected because a Document without a Subject breaks the publishing rules and can't be found by browsing.
- **Never removing Subjects**: rejected because Subjects added by mistake would stay forever.

## Consequences

- It limits how far apart the two contexts can be built. The architecture must either make the check and the change one indivisible step, or have the Academic Catalogue hold a claim on a Subject before a Document uses it. ADR-0008 chooses the first, with a foreign key.
- Announcing a removal after the fact can't satisfy this rule.
- It applies to publishing, to correcting a Document's Subject, and to removing a Subject or a Degree. Whichever comes first wins and the other is refused.
