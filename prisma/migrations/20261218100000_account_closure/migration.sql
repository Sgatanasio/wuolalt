-- Membership: what a closed account still has to erase outside the database (ADR-0004,
-- ADR-0007, ADR-0009). The row is written in the transaction that closes the account and
-- deleted once the identity is in the erasure file and the email service has erased the
-- address's logs. The address is kept only for that, and for 24 hours at most.
CREATE TABLE "membership"."unfinished_closure" (
    "member_id" UUID NOT NULL,
    "email" TEXT,
    "recorded" BOOLEAN NOT NULL DEFAULT false,
    "closed_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "unfinished_closure_pkey" PRIMARY KEY ("member_id")
);
