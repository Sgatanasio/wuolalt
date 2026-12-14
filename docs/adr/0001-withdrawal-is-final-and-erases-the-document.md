# Withdrawal is final and erases the Document

A Contributor can withdraw their own Document at any time until they close their account (ADR-0004), and that cannot be undone: the PDF, its preview and its details are erased, and its link shows only that a Document was withdrawn. People often withdraw because of personal data or copyright, so they must be able to trust that the content is gone.

## Considered Options

- **Restorable withdrawal**, keeping the Useful Marks and Download Count: rejected because it means keeping content its Contributor asked us to remove.

## Consequences

- An accidental withdrawal loses the Document's Useful Marks and Download Count. The Contributor can only publish the PDF again as a new Document.
