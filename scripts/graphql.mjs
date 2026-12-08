export const userQuery = `query Wallet($name: String!) {
  user(name: $name) {
    name
    accounts { id currency balance available transactions { amount createdAt } }
    monthlyStats { month currency income expense count }
  }
}`;

export async function graphql(url, query, variables = {}, token) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(
      `HTTP ${response.status} from ${url}: ${await response.text()}`,
    );
  return {
    body: await response.json(),
    replica: response.headers.get('x-wallet-replica'),
  };
}
