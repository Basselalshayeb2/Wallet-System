# Decisions

## Money

I chose PostgreSQL `NUMERIC(19,2)` and decimal strings in GraphQL. That keeps amounts exact and preserves the two decimal places used by USD, EUR and GBP. For example, `"0.10"` plus `"0.20"` is returned as `"0.30"`. A GraphQL Float would serialize the value as a JSON number, usually `0.3`, and binary arithmetic can produce `0.30000000000000004`. The API rejects zero, negative amounts, more than two decimal places and amounts outside the column's range.

The seed inserts IDs directly, so the migration moves each sequence to the highest seeded ID. The next IDs on a clean database are 11 for users, 1002 for accounts and 71 for transactions. Mutations use account IDs because a user can have two accounts in the same currency. Name lookup is exact, so `Alice` and `alice` are different users.

## Balance and available funds

Completed entries change the posted balance. An open outgoing hold reduces the available amount. Incoming holds and failed entries have no effect on either total. Account history shows completed entries, with negative amounts for debits and positive amounts for credits.

A completed or failed child closes its parent hold. Alice's 80.00 hold was captured for 64.50, so the 15.50 remainder is released. The failed child of the 25.00 hold releases the full 25.00. The open 300.00 hold on Alice's account 101 explains why its balance is 5723.68 and its available amount is 5423.68.

## Monthly stats

I chose UTC and one row per month and currency. Transfers between a user's own accounts change both account balances and are excluded from that user's monthly income, expense and count. Refunds and chargebacks count in the direction and month in which they were posted. In April, Bob has a 400.00 refund and a 400.00 chargeback, so the row shows 400.00 income, 400.00 expense and a count of 2. New transfers require matching currencies.

## Writes across two replicas

Each mutation locks its affected account rows in ascending ID order. The funds check runs after the locks are acquired. At READ COMMITTED, it sees the previous writer's committed changes, even when that writer was on the other replica. A transfer is one ledger row with both account IDs. The transaction commits the whole movement together. Any future writer, including a hold or settlement worker, must follow the same locking rule.

Each mutation also locks its idempotency key for the life of the database transaction. A unique index protects the key. Retrying a successful mutation with the same accounts and numeric amount returns the original receipt. Changing the payload returns a conflict. A failed operation rolls back and the key can be used again.

## GraphQL loading

The user lookup, accounts and monthly stats each use one SQL query when selected. With `transactions` selected, all account histories for that user are loaded together by one more query. The full README query uses four data queries per user, or three without history. A concurrent write can appear between sections of the same response because the fields read at separate points. The assignment returns full history. A larger deployment would need history pagination and a bounded report period.

## Startup and access

Compose waits for PostgreSQL, runs the migration job, then starts both replicas behind Nginx. Prisma records applied migrations in the database. The app image runs as a non-root user and contains the compiled app, the generated client and runtime dependencies. The migration image includes the Prisma CLI. Docker reported a 114 MB app image during verification. Stopping the stack preserves the database volume.

The review stack binds to localhost and uses seeded data and demo credentials. Reads are open for review. Writes need an operator token. A live deployment would also need protected read access, TLS, per-operator identity and audit logs, restricted database roles, backups and monitoring. A deposit records an operator-confirmed credit. Payment provider integration and reconciliation are separate work.

## Work and verification

I chose the rules for holds, monthly reporting and operator access. The README records the live GraphQL responses and shows how to rerun the checks.
