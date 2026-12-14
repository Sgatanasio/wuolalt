# A foreign key guarantees the Subject rule

A Published Document's Subject must exist at every moment (ADR-0005), and no check made beforehand can promise that. So a foreign key runs from Document Publishing's Documents to the Academic Catalogue's Subjects, the only one that crosses two contexts' schemas (ADR-0007). PostgreSQL then enforces the rule on every code path, including ones written later and repairs made by hand.

## Considered Options

- **A shared transaction**, in which Document Publishing asks the Academic Catalogue to lock the Subject and then publishes: rejected because an open transaction would pass through the public interfaces, and any code that forgot the lock would break the rule silently.
- **A claim on the Subject, held by the Academic Catalogue**: rejected because a crash between claiming and publishing leaves a claim that blocks removal until something cleans it up. It is the option to move to if the two contexts ever stop sharing a database.

## Consequences

- The two contexts must share one database.
- Every Subject has a generated identity that never changes, and Documents store only that. Its Degree and official code stay unique together but can be corrected. The identity is the only part of the Academic Catalogue's tables that another context relies on.
- Neither context gains access to the other's tables. PostgreSQL checks the key with the table owner's rights, and the rights needed to create it are removed afterwards.
- The key ignores an empty Subject, so a separate constraint makes every Published Document have one. A Withdrawn Document has none, so it never prevents a removal.
- Both contexts still check beforehand, so the rule is visible in their code and the refusal is clear. The rule therefore appears in two places, and only the key guarantees it.
- If someone is publishing to a Subject while it is being removed, the second waits for the first to finish and is then refused.
