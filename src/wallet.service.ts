import { Injectable } from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { Prisma } from './generated/prisma/client.js';
import { PrismaService } from './prisma/prisma.service.js';
import type {
  AccountTransaction,
  MonthlyStat,
  WalletAccount,
} from './wallet.types.js';

type Totals = {
  id: number;
  currency: string;
  balance: Prisma.Decimal;
  available: Prisma.Decimal;
};

function fail(message: string, code = 'BAD_USER_INPUT'): never {
  throw new GraphQLError(message, { extensions: { code } });
}

function accountId(value: string | null): number | null {
  if (value === null) return null;
  if (!/^[1-9]\d{0,9}$/.test(value) || Number(value) > 2147483647) {
    fail('Invalid account ID');
  }
  return Number(value);
}

@Injectable()
export class WalletService {
  constructor(private readonly db: PrismaService) {}

  user(name: string) {
    return this.db.user.findUnique({ where: { name } });
  }

  async accounts(userId: number): Promise<WalletAccount[]> {
    const rows = await this.db.$queryRaw<Totals[]>`
      SELECT id, currency, balance, available FROM wallet_account_totals
      WHERE user_id = ${userId} ORDER BY id
    `;
    let history: ReturnType<WalletService['history']> | undefined;
    return rows.map(({ id, currency, balance, available }) => ({
      id: String(id),
      currency,
      balance: balance.toFixed(2),
      available: available.toFixed(2),
      loadHistory: async () =>
        (await (history ??= this.history(userId))).get(id) ?? [],
    }));
  }

  private async history(userId: number) {
    const rows = await this.db.$queryRaw<
      { accountId: number; amount: Prisma.Decimal; createdAt: Date }[]
    >`
      SELECT a.id AS "accountId",
             CASE WHEN t.account_to = a.id THEN t.amount ELSE -t.amount END AS amount,
             t.created_at AS "createdAt"
      FROM accounts a JOIN transactions t ON a.id IN (t.account_from, t.account_to)
      WHERE a.user_id = ${userId} AND t.status = 'COMPLETED'
      ORDER BY t.created_at DESC, t.id DESC
    `;
    const grouped = new Map<number, AccountTransaction[]>();
    for (const { accountId, amount, createdAt } of rows) {
      const entries = grouped.get(accountId) ?? [];
      entries.push({ amount: amount.toFixed(2), createdAt });
      grouped.set(accountId, entries);
    }
    return grouped;
  }

  async monthlyStats(userId: number): Promise<MonthlyStat[]> {
    const rows = await this.db.$queryRaw<
      (Omit<MonthlyStat, 'income' | 'expense'> & {
        income: Prisma.Decimal;
        expense: Prisma.Decimal;
      })[]
    >`
      SELECT to_char(t.created_at AT TIME ZONE 'UTC', 'YYYY-MM') AS month,
             a.currency,
             coalesce(sum(t.amount) FILTER (WHERE t.account_to = a.id), 0) AS income,
             coalesce(sum(t.amount) FILTER (WHERE t.account_from = a.id), 0) AS expense,
             count(*)::int AS count
      FROM accounts a
      JOIN transactions t ON a.id IN (t.account_from, t.account_to)
      WHERE a.user_id = ${userId} AND t.status = 'COMPLETED'
        AND NOT EXISTS (
          SELECT 1 FROM accounts sibling
          WHERE sibling.user_id = a.user_id AND sibling.id <> a.id
            AND sibling.id IN (t.account_from, t.account_to)
        )
      GROUP BY 1, 2 ORDER BY 1, 2
    `;
    return rows.map((row) => ({
      ...row,
      income: row.income.toFixed(2),
      expense: row.expense.toFixed(2),
    }));
  }

  async post(
    from: string | null,
    to: string | null,
    value: string,
    key: string,
  ) {
    const fromId = accountId(from);
    const toId = accountId(to);
    if (fromId === toId) fail('Source and destination must differ');
    if (!/^\d{1,17}(\.\d{1,2})?$/.test(value)) fail('Invalid decimal amount');
    const amount = new Prisma.Decimal(value);
    if (!amount.gt(0)) fail('Amount must be positive');
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) fail('Invalid idempotency key');

    const ids = [fromId, toId].filter((id): id is number => id !== null);
    const entry = await this.db.$transaction(
      async (tx) => {
        await tx.$queryRaw`
        SELECT pg_advisory_xact_lock(hashtextextended(${key}::text, 0))::text
      `;
        const existing = await tx.transaction.findUnique({
          where: { idempotencyKey: key },
        });
        if (existing) {
          if (
            existing.accountFromId !== fromId ||
            existing.accountToId !== toId ||
            !existing.amount.equals(amount)
          ) {
            fail(
              'Idempotency key already used for a different operation',
              'CONFLICT',
            );
          }
          return existing;
        }

        const accounts = await tx.$queryRaw<{ id: number; currency: string }[]>`
        SELECT id, currency FROM accounts WHERE id IN (${Prisma.join(ids)})
        ORDER BY id FOR UPDATE
      `;
        if (accounts.length !== ids.length)
          fail('Account not found', 'NOT_FOUND');
        if (
          accounts.length === 2 &&
          accounts[0].currency !== accounts[1].currency
        ) {
          fail('Transfer requires matching currencies');
        }
        if (!['USD', 'EUR', 'GBP'].includes(accounts[0].currency)) {
          fail('Unsupported currency');
        }
        if (fromId !== null) {
          const [source] = await tx.$queryRaw<Pick<Totals, 'available'>[]>`
          SELECT available FROM wallet_account_totals WHERE id = ${fromId}
        `;
          if (source.available.lt(amount)) {
            fail('Insufficient available funds', 'INSUFFICIENT_FUNDS');
          }
        }

        return tx.transaction.create({
          data: {
            accountFromId: fromId,
            accountToId: toId,
            amount,
            idempotencyKey: key,
            status: 'COMPLETED',
            createdAt: new Date(),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return {
      id: String(entry.id),
      amount: entry.amount.toFixed(2),
      createdAt: entry.createdAt,
    };
  }
}
