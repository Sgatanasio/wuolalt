# Backups never outlive 24 hours, and a restore replays recent erasures

Every erasure must be finished within 24 hours, and a backup taken before a withdrawal still holds what was withdrawn. So no backup is kept longer than that: the database is dumped to the bucket every hour, and the backup job itself deletes dumps more than 23 hours old. The bucket's own expiry rules can't do it, because they count in days and run once a day. PDFs need no backup beyond the bucket.

A restore can still bring back what was erased after the last dump. So every withdrawal and every closed account appends its identity alone to a small file in the bucket, which drops entries older than 25 hours. After any restore, before the site opens, a step withdraws or closes again everything in that file, and withdraws any Document whose PDF is missing from the bucket.

## Considered Options

- **Longer, encrypted backups, with erasures replayed after a restore**: rejected because it breaks the 24-hour promise as written.
- **Encrypting each PDF with its own key and erasing the key**: rejected because the details in the database would still need replaying, so it adds keys without removing the replay.

## Consequences

- A mistake noticed more than a day later can't be undone from a backup.
- Up to an hour of other changes is lost when the disk fails.
