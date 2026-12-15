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

**A Subject in use can't be removed.** The rule belongs to the Academic Catalogue, which asks "is this Subject in use?" in its own words. Document Publishing answers. The Academic Catalogue never learns what a Document is, so the dependency still runs one way. Removing a Degree removes its Subjects with it, and removing a University removes its Degrees, all or nothing: if any Subject is in use, nothing is removed.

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

## Events between contexts

An event is announced only when another context has to react to it.

| Announced by | Event | Who reacts |
|---|---|---|
| Document Publishing | **Document Published** | Discovery adds it |
| Document Publishing | **Document Corrected** | Discovery updates it |
| Document Publishing | **Document Withdrawn** | Discovery erases it; Useful Marks removes its marks |
| Membership | **Account Closed** | Document Publishing removes the Contributor from their Documents; Useful Marks removes the marks they gave; Discovery erases their Public Name and the link to their Documents |
| Useful Marks | **Useful Marks Changed** (a Document's number went up or down) | Discovery updates the order |
| Academic Catalogue | **Catalogue Changed** (a University, Degree or Subject was added, corrected or removed) | Discovery updates it |

Opening an account, blocking, unblocking, appointing an Administrator and downloading are not events: nobody has to react. Removing a Subject is announced, but ADR-0005 can't rely on that announcement.

**Events carry identities, never content** (ADR-0006). They never hold a title, description, Public Name, email address, withdrawal reason, who a Document's Contributor is or who gave a mark.

**How soon**

| When | At once | Normally within a minute | Normally within minutes |
|---|---|---|---|
| A Document is Withdrawn | Its details are erased, and its link shows only that it was withdrawn | It leaves Discovery | Its PDF, preview, Download Count and marks are erased |
| An account closes | The person can no longer act, their Public Name is free, and each Document's own page stops showing it | The name leaves Discovery | The marks they gave, and their link to their Documents, are erased |

- **Every erasure is finished within 24 hours** in everything wuolalt holds, including Discovery's copies, which are erased and not just hidden. One that isn't is a fault that whoever runs wuolalt is told about. The email service keeps its own copies under its own settings, which are set to keep the least it allows. When an account closes, it is asked within 24 hours to erase what it holds for that address (ADR-0010).
- **Withdrawing and closing never wait** for another context to react. Until Discovery catches up, a freed Public Name may briefly appear on its former holder's Documents in search results.
- **Withdrawn and closed always win.** Events may arrive late, twice or out of order, and never bring back a Document, a name or a mark. A mark given at the moment of withdrawal or closing is removed too. A Document Published as its Contributor's account closes stays Published with no Contributor.

## Generic capabilities

Each is described by what the asking context needs, in that context's words.

| Capability | Asked by | Need |
|---|---|---|
| Identity and Access | Membership | Prove that a person controls an email address, recognise them when they return, and forget them when their account closes. Membership decides whether they may open an account. |
| File Storage | Document Publishing | Keep a PDF unchanged, hand it out, and erase it for good. |
| Preview Rendering | Document Publishing | Make page images from a PDF. It may fail without stopping publishing. |
| Notification | Document Publishing | Deliver a message to a Member. Document Publishing decides when and what to say, and Membership supplies the address. |

**Messages to a Contributor** are requests to Notification, not events. When an Administrator withdraws or corrects a Document, its Contributor is sent its title and the reason for the withdrawal or what was changed. The message is put together at that moment, because a Withdrawn Document keeps neither its title nor its Contributor. wuolalt keeps no copy once the email service has accepted it, and the email service is set to store no message content (ADR-0010). It is dropped and erased if it can't be delivered within 24 hours. It is not sent if the account has closed. A failed message never undoes or delays the Administrator's action.
