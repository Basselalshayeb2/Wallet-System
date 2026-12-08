import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { resolve4 } from 'node:dns/promises';
import { graphql, userQuery } from './graphql.mjs';

const proxy = 'http://nginx/graphql';
const token = process.env.WALLET_OPERATOR_TOKEN;
const runId = randomUUID();
const urls = (await resolve4('app')).map((ip) => `http://${ip}:3000/graphql`);
assert.equal(urls.length, 2, 'Expected exactly two app addresses');
assert.ok(token, 'Run with docker compose run --rm review');

async function user(name) {
  const { body } = await graphql(proxy, userQuery, { name });
  assert.equal(body.errors, undefined);
  return body.data.user;
}

async function operation(url, action, input, auth = token) {
  const type =
    action === 'transfer' ? 'TransferInput' : 'AccountOperationInput';
  return graphql(
    url,
    `mutation Operation($input: ${type}!) {
    ${action}(input: $input) { id amount createdAt }
  }`,
    { input },
    auth,
  );
}

function success(result, action) {
  assert.equal(result.body.errors, undefined, JSON.stringify(result.body));
  assert.ok(result.body.data[action].id);
  return result.body.data[action];
}

function rejected(result, code) {
  assert.equal(
    result.body.errors?.[0]?.extensions.code,
    code,
    JSON.stringify(result.body),
  );
}

function forAccount(wallet, id) {
  const account = wallet.accounts.find((row) => row.id === id);
  assert.ok(account, `Missing account ${id}`);
  return account;
}

const replicaNames = new Set();
for (let i = 0; i < 12 && replicaNames.size < 2; i++) {
  const { body, replica } = await graphql(proxy, '{ ping }');
  assert.equal(body.data?.ping, 'pong');
  assert.ok(replica);
  replicaNames.add(replica);
}
assert.equal(replicaNames.size, 2, 'Nginx must route to both replicas');

const alice = await user('Alice');
assert.notEqual((await user('alice')).accounts[0].id, alice.accounts[0].id);
assert.equal(await user('Missing'), null);
const bob = await user('Bob');
const charlie = await user('Charlie');
const aliceUsd = forAccount(alice, '101');
assert.equal(aliceUsd.balance, '5723.68');
assert.equal(aliceUsd.available, '5423.68');
assert.equal(forAccount(alice, '102').available, '301.23');
assert.equal(
  forAccount(alice, '104').balance,
  '0.00',
  'Use a clean fixture volume',
);
assert.equal(forAccount(bob, '201').available, '560.57');
assert.deepEqual(
  bob.monthlyStats.find(
    (row) => row.month === '2026-04' && row.currency === 'USD',
  ),
  {
    month: '2026-04',
    currency: 'USD',
    income: '400.00',
    expense: '400.00',
    count: 2,
  },
);
assert.equal(forAccount(charlie, '301').balance, '1047.23');
assert.equal(
  forAccount(charlie, '302').available,
  '0.00',
  'Use a clean fixture volume',
);
assert.deepEqual(charlie.monthlyStats.slice(0, 3), [
  {
    month: '2026-01',
    currency: 'USD',
    income: '1250.00',
    expense: '77.77',
    count: 3,
  },
  {
    month: '2026-02',
    currency: 'USD',
    income: '0.00',
    expense: '245.00',
    count: 2,
  },
  {
    month: '2026-03',
    currency: 'USD',
    income: '120.00',
    expense: '0.00',
    count: 1,
  },
]);
assert.ok(aliceUsd.transactions.some((entry) => entry.amount === '-64.50'));
assert.ok(!aliceUsd.transactions.some((entry) => entry.amount === '-300.00'));
console.log(
  'PASS seeded balances, holds, history, UTC stats, case-sensitive lookup and Nginx routing',
);

rejected(
  await operation(proxy, 'withdraw', {
    accountId: '101',
    amount: aliceUsd.balance,
    idempotencyKey: `${runId}:held-funds`,
  }),
  'INSUFFICIENT_FUNDS',
);

const deposit = {
  accountId: '302',
  amount: '10.00',
  idempotencyKey: `${runId}:deposit`,
};
rejected(await operation(proxy, 'deposit', deposit, ''), 'UNAUTHENTICATED');
rejected(
  await operation(proxy, 'deposit', deposit, 'invalid-token'),
  'UNAUTHENTICATED',
);
for (const amount of ['0', '-1', '0.001', '1e2', '100000000000000000']) {
  rejected(
    await operation(proxy, 'deposit', { ...deposit, amount }),
    'BAD_USER_INPUT',
  );
}
rejected(
  await operation(proxy, 'deposit', { ...deposit, accountId: '2147483647' }),
  'NOT_FOUND',
);
const [first, second] = await Promise.all([
  operation(urls[0], 'deposit', deposit),
  operation(urls[1], 'deposit', { ...deposit, amount: '10' }),
]);
assert.notEqual(first.replica, second.replica);
assert.deepEqual(success(first, 'deposit'), success(second, 'deposit'));
assert.equal(forAccount(await user('Charlie'), '302').balance, '10.00');
rejected(
  await operation(proxy, 'deposit', { ...deposit, amount: '11.00' }),
  'CONFLICT',
);
console.log(
  'PASS authorization, decimal validation and cross-replica idempotency',
);

const transfer = {
  fromAccountId: '302',
  toAccountId: '104',
  amount: '2.00',
  idempotencyKey: `${runId}:transfer`,
};
rejected(
  await operation(proxy, 'transfer', { ...transfer, toAccountId: '101' }),
  'BAD_USER_INPUT',
);
rejected(
  await operation(proxy, 'transfer', { ...transfer, toAccountId: '302' }),
  'BAD_USER_INPUT',
);
rejected(
  await operation(proxy, 'transfer', { ...transfer, amount: '10.01' }),
  'INSUFFICIENT_FUNDS',
);
assert.equal(forAccount(await user('Alice'), '104').balance, '0.00');
assert.equal(forAccount(await user('Charlie'), '302').balance, '10.00');
success(await operation(proxy, 'transfer', transfer), 'transfer');
assert.equal(forAccount(await user('Alice'), '104').balance, '2.00');
assert.equal(forAccount(await user('Charlie'), '302').balance, '8.00');

const payouts = await Promise.all(
  urls.map((url, index) =>
    operation(url, 'withdraw', {
      accountId: '302',
      amount: '8.00',
      idempotencyKey: `${runId}:withdraw:${index}`,
    }),
  ),
);
assert.notEqual(payouts[0].replica, payouts[1].replica);
assert.equal(payouts.filter((result) => result.body.data?.withdraw).length, 1);
rejected(
  payouts.find((result) => result.body.errors),
  'INSUFFICIENT_FUNDS',
);
assert.equal(forAccount(await user('Charlie'), '302').balance, '0.00');
console.log('PASS transfer and competing withdrawals on distinct replicas');
