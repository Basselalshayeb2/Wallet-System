import { graphql, userQuery } from './graphql.mjs';

const url = process.env.WALLET_URL ?? 'http://127.0.0.1:3000/graphql';
const results = {};
for (const name of ['Alice', 'Bob', 'Charlie']) {
  const { body } = await graphql(url, userQuery, { name });
  if (body.errors || !body.data?.user) throw new Error(JSON.stringify(body));
  results[name] = body;
}
console.log(JSON.stringify(results, null, 2));
