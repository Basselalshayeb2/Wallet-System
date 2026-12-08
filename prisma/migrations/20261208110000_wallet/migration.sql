BEGIN;

ALTER TABLE transactions
  ALTER COLUMN amount TYPE numeric(19, 2) USING round(amount::numeric, 2),
  ADD COLUMN idempotency_key varchar(128),
  ADD CONSTRAINT transaction_positive_amount CHECK (amount > 0 AND amount <> 'NaN'::numeric),
  ADD CONSTRAINT transaction_has_account CHECK (account_from IS NOT NULL OR account_to IS NOT NULL),
  ADD CONSTRAINT transaction_distinct_accounts CHECK (account_from IS DISTINCT FROM account_to);

ALTER TABLE transactions
  DROP CONSTRAINT transactions_account_from_fkey,
  DROP CONSTRAINT transactions_account_to_fkey,
  DROP CONSTRAINT transactions_parent_id_fkey,
  ADD CONSTRAINT transactions_account_from_fkey
    FOREIGN KEY (account_from) REFERENCES accounts(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT transactions_account_to_fkey
    FOREIGN KEY (account_to) REFERENCES accounts(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT transactions_parent_id_fkey
    FOREIGN KEY (parent_id) REFERENCES transactions(id) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX users_name_key ON users (name);
CREATE UNIQUE INDEX transactions_idempotency_key_key ON transactions (idempotency_key);
CREATE INDEX accounts_user_id_idx ON accounts (user_id);
CREATE INDEX transactions_account_from_idx ON transactions (account_from);
CREATE INDEX transactions_account_to_idx ON transactions (account_to);
CREATE INDEX transactions_parent_id_idx ON transactions (parent_id);

SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT max(id) FROM users));
SELECT setval(pg_get_serial_sequence('accounts', 'id'), (SELECT max(id) FROM accounts));
SELECT setval(pg_get_serial_sequence('transactions', 'id'), (SELECT max(id) FROM transactions));

CREATE VIEW wallet_account_totals AS
SELECT a.id, a.user_id, a.currency, totals.balance,
       totals.balance - totals.reserved AS available
FROM accounts a
CROSS JOIN LATERAL (
  SELECT coalesce(sum(CASE WHEN t.status = 'COMPLETED'
    THEN CASE WHEN t.account_to = a.id THEN t.amount ELSE -t.amount END
    ELSE 0 END), 0) AS balance,
    coalesce(sum(t.amount) FILTER (
      WHERE t.status = 'HELD' AND t.account_from = a.id
        AND NOT EXISTS (
          SELECT 1 FROM transactions child
          WHERE child.parent_id = t.id AND child.status IN ('COMPLETED', 'FAILED')
        )
    ), 0) AS reserved
  FROM transactions t
  WHERE t.account_from = a.id OR t.account_to = a.id
) totals;

COMMIT;
