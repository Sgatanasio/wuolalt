# Context map

How wuolalt's domain is divided, and how the parts depend on each other. Terms are in `GLOSSARY.md`. A context is a boundary around a model and its language, not a service or a deployment.

## Subdomains

| Subdomain | Type | Modelled as |
|---|---|---|
| Document Publishing | **Core** | Context |
| Academic Catalogue | Supporting | Context |
| Membership | Supporting | Context |
| Useful Marks | Supporting | Context |
| Discovery | Supporting | Context, read-only |
| Identity and Access | Generic | Capability |
| File Storage | Generic | Capability |
| Preview Rendering | Generic | Capability |
| Notification | Generic | Capability |

## Contexts

- **Document Publishing**: publishing, correcting and withdrawing Documents. Owns the Download Count, which is for information only and never affects order or visibility.
- **Academic Catalogue**: Universities, Degrees and Subjects. Only Administrators change it.
- **Membership**: who is a Member, an Administrator or Blocked, and Public Names. It opens and closes accounts.
- **Useful Marks**: who has marked which Document, and how many marks each has.
- **Discovery**: searching, browsing and Related Documents. It owns what counts as a match and the order of results, but no facts: everything it holds can be rebuilt from the other contexts. Related Documents follow the normal browsing order.

## Relationships

The supplier's model shapes the dependent's. Nothing depends on Discovery.

| Supplier | Dependent | What crosses | Kind |
|---|---|---|---|
| Membership | Document Publishing, Useful Marks | Whether a person is a Member, Blocked or (Document Publishing only) an Administrator, and that an account has closed | Customer–supplier |
| Membership | Academic Catalogue | Whether a person is an Administrator | Customer–supplier |
| Academic Catalogue | Document Publishing | Which Subjects exist | Customer–supplier |
| Document Publishing | Useful Marks | Whether a Document is Published, who its Contributor is, and that it was Withdrawn | Customer–supplier |
| Document Publishing, Academic Catalogue, Membership, Useful Marks | Discovery | Everything it searches, orders and shows | Conformist |

**Membership owns facts, not permissions.** The other contexts ask it at the moment someone acts, then apply their own rule. "A Blocked Member can't publish but can still withdraw" belongs to Document Publishing.

**A Subject in use can't be removed.** The rule belongs to the Academic Catalogue, which asks "is this Subject in use?" in its own words. Document Publishing answers. The Academic Catalogue never learns what a Document is, so the dependency still runs one way.

A Published Document's Subject must exist at every moment, so a removal can never slip in between checking a Subject and using it (ADR-0005). Every other rule that relies on another context is checked once, when someone acts, and the result stands.

## Inside Document Publishing

**Document is the only aggregate.** Nothing spans several Documents: there is no quota, and duplicates are allowed. A PDF uploaded by someone who never finishes publishing is not part of the model.

| State | What the Document holds |
|---|---|
| Published | Its PDF, title, optional description, Subject, Academic Year, Document Type, Contributor (or none) and when it was Published |
| Withdrawn | When it was Withdrawn and, if an Administrator did it, the reason, which only Administrators can see |

- **Withdrawal** takes effect at once: the details are erased and the link stops giving out the PDF and preview. The stored files are erased shortly after, retrying until it succeeds.
- **A correction** changes only what the person changed. If two people change the same detail, the later one wins. Withdrawal beats any correction.
- **The Download Count** is a separate tally for each Document, outside the aggregate. It may lag or miss a few, and is erased shortly after withdrawal.
- **The sharing declaration** is a condition for publishing and is not stored.

## Generic capabilities

Each is described by what the asking context needs, in that context's words.

| Capability | Asked by | Need |
|---|---|---|
| Identity and Access | Membership | Prove that a person controls an email address, recognise them when they return, and forget them when their account closes. Membership decides whether they may open an account. |
| File Storage | Document Publishing | Keep a PDF unchanged, hand it out, and erase it for good. |
| Preview Rendering | Document Publishing | Make page images from a PDF. It may fail without stopping publishing. |
| Notification | Document Publishing | Deliver a message to a Member. Document Publishing decides when and what to say, and Membership supplies the address. |
