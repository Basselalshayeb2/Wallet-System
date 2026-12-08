# Wallet

Wallet API built with NestJS, GraphQL and PostgreSQL.

## Run locally

Requires Docker Compose v2.

```sh
docker compose up -d --build
docker compose ps -a
```

You can also run `make up`. When the migration job exits with code 0 and both app replicas are healthy, open [Apollo Sandbox](http://127.0.0.1:3000/graphql).

## Demonstrate the API

1. Run this query with `{"name":"Alice"}`, then repeat for Bob and Charlie.

   ```graphql
   query Wallet($name: String!) {
     user(name: $name) {
       name
       accounts { id currency balance available transactions { amount createdAt } }
       monthlyStats { month currency income expense count }
     }
   }
   ```

2. On a clean fixture volume, add the header `Authorization: Bearer wallet-demo-operator`. Run each operation separately in this order. A custom `WALLET_OPERATOR_TOKEN` overrides the demo token.

   ```graphql
   mutation Deposit {
     deposit(input: {accountId: "302", amount: "10.00", idempotencyKey: "demo-deposit-1"}) {
       id amount createdAt
     }
   }
   mutation Withdraw {
     withdraw(input: {accountId: "302", amount: "3.00", idempotencyKey: "demo-withdraw-1"}) {
       id amount createdAt
     }
   }
   mutation Transfer {
     transfer(input: {
       fromAccountId: "302", toAccountId: "104",
       amount: "2.00", idempotencyKey: "demo-transfer-1"
     }) {
       id amount createdAt
     }
   }
   ```

3. Query Charlie and Alice again. Their GBP balances should be `5.00` and `2.00` respectively. Repeating the transfer with the same key returns the original receipt without moving money again.

## Run the reviewer checks

Start a separate Compose project with a clean database. Stop any stack using port 3000 first, or set `WALLET_PORT` to a free port.

```sh
docker compose -p wallet-check up -d --build
docker compose -p wallet-check run --rm review
docker compose -p wallet-check down
```

The checks cover the seeded reports, mutation validation, retries and competing withdrawals across replicas. Use a new project name to rerun on clean data. `docker compose down` keeps the database volume.

## Seeded Query.user responses

To reproduce these responses, run `node scripts/capture.mjs` with Node.js 22 against a fresh stack. Set `WALLET_URL` if using a custom port.

<details>
<summary>Alice, Bob and Charlie responses</summary>

```json
{
  "Alice": {
    "data": {
      "user": {
        "name": "Alice",
        "accounts": [
          {
            "id": "101",
            "currency": "USD",
            "balance": "5723.68",
            "available": "5423.68",
            "transactions": [
              {
                "amount": "-9.97",
                "createdAt": "2026-12-01T08:00:00.000Z"
              },
              {
                "amount": "500.00",
                "createdAt": "2026-03-20T12:00:00.000Z"
              },
              {
                "amount": "2500.10",
                "createdAt": "2026-03-12T09:00:00.000Z"
              },
              {
                "amount": "-64.50",
                "createdAt": "2026-03-07T10:00:00.000Z"
              },
              {
                "amount": "100.00",
                "createdAt": "2026-02-28T22:00:00.000Z"
              },
              {
                "amount": "-1100.00",
                "createdAt": "2026-02-20T12:00:00.000Z"
              },
              {
                "amount": "75.25",
                "createdAt": "2026-02-15T10:00:00.000Z"
              },
              {
                "amount": "-33.33",
                "createdAt": "2026-02-12T10:00:00.000Z"
              },
              {
                "amount": "-33.33",
                "createdAt": "2026-02-11T10:00:00.000Z"
              },
              {
                "amount": "-33.33",
                "createdAt": "2026-02-10T10:00:00.000Z"
              },
              {
                "amount": "49.99",
                "createdAt": "2026-02-03T11:00:00.000Z"
              },
              {
                "amount": "-12.34",
                "createdAt": "2026-02-01T04:30:00.000Z"
              },
              {
                "amount": "0.30",
                "createdAt": "2026-02-01T00:00:00.000Z"
              },
              {
                "amount": "-20.00",
                "createdAt": "2026-01-31T23:59:59.999Z"
              },
              {
                "amount": "50.00",
                "createdAt": "2026-01-25T11:00:00.000Z"
              },
              {
                "amount": "-199.99",
                "createdAt": "2026-01-20T14:00:00.000Z"
              },
              {
                "amount": "2500.10",
                "createdAt": "2026-01-15T09:00:00.000Z"
              },
              {
                "amount": "-1000.00",
                "createdAt": "2026-01-10T12:00:00.000Z"
              },
              {
                "amount": "-45.67",
                "createdAt": "2026-01-06T03:00:00.000Z"
              },
              {
                "amount": "0.20",
                "createdAt": "2026-01-02T10:05:00.000Z"
              },
              {
                "amount": "0.10",
                "createdAt": "2026-01-02T10:00:00.000Z"
              },
              {
                "amount": "2500.10",
                "createdAt": "2025-12-15T09:00:00.000Z"
              }
            ]
          },
          {
            "id": "102",
            "currency": "USD",
            "balance": "501.23",
            "available": "301.23",
            "transactions": [
              {
                "amount": "-500.00",
                "createdAt": "2026-03-20T12:00:00.000Z"
              },
              {
                "amount": "1.23",
                "createdAt": "2026-02-01T00:00:01.000Z"
              },
              {
                "amount": "1000.00",
                "createdAt": "2026-01-10T12:00:00.000Z"
              }
            ]
          },
          {
            "id": "103",
            "currency": "EUR",
            "balance": "972.62",
            "available": "972.62",
            "transactions": [
              {
                "amount": "-0.10",
                "createdAt": "2026-03-26T10:00:00.000Z"
              },
              {
                "amount": "0.70",
                "createdAt": "2026-03-25T10:00:00.000Z"
              },
              {
                "amount": "19.99",
                "createdAt": "2026-03-03T10:00:00.000Z"
              },
              {
                "amount": "-19.99",
                "createdAt": "2026-02-24T10:00:00.000Z"
              },
              {
                "amount": "-19.99",
                "createdAt": "2026-02-23T10:00:00.000Z"
              },
              {
                "amount": "-19.99",
                "createdAt": "2026-02-22T10:00:00.000Z"
              },
              {
                "amount": "1012.00",
                "createdAt": "2026-02-20T12:00:00.000Z"
              }
            ]
          },
          {
            "id": "104",
            "currency": "GBP",
            "balance": "0.00",
            "available": "0.00",
            "transactions": []
          }
        ],
        "monthlyStats": [
          {
            "month": "2025-12",
            "currency": "USD",
            "income": "2500.10",
            "expense": "0.00",
            "count": 1
          },
          {
            "month": "2026-01",
            "currency": "USD",
            "income": "2550.40",
            "expense": "265.66",
            "count": 7
          },
          {
            "month": "2026-02",
            "currency": "EUR",
            "income": "1012.00",
            "expense": "59.97",
            "count": 4
          },
          {
            "month": "2026-02",
            "currency": "USD",
            "income": "226.77",
            "expense": "1212.33",
            "count": 10
          },
          {
            "month": "2026-03",
            "currency": "EUR",
            "income": "20.69",
            "expense": "0.10",
            "count": 3
          },
          {
            "month": "2026-03",
            "currency": "USD",
            "income": "2500.10",
            "expense": "64.50",
            "count": 2
          },
          {
            "month": "2026-12",
            "currency": "USD",
            "income": "0.00",
            "expense": "9.97",
            "count": 1
          }
        ]
      }
    }
  },
  "Bob": {
    "data": {
      "user": {
        "name": "Bob",
        "accounts": [
          {
            "id": "201",
            "currency": "USD",
            "balance": "620.57",
            "available": "560.57",
            "transactions": [
              {
                "amount": "-400.00",
                "createdAt": "2026-04-20T10:00:00.000Z"
              },
              {
                "amount": "400.00",
                "createdAt": "2026-04-05T10:00:00.000Z"
              },
              {
                "amount": "10.00",
                "createdAt": "2026-03-19T10:00:00.000Z"
              },
              {
                "amount": "-0.10",
                "createdAt": "2026-03-17T10:00:00.000Z"
              },
              {
                "amount": "-0.10",
                "createdAt": "2026-03-16T10:00:00.000Z"
              },
              {
                "amount": "-0.10",
                "createdAt": "2026-03-15T10:00:00.000Z"
              },
              {
                "amount": "-400.00",
                "createdAt": "2026-03-10T10:00:00.000Z"
              },
              {
                "amount": "-88.88",
                "createdAt": "2026-03-01T07:59:59.999Z"
              },
              {
                "amount": "-500.00",
                "createdAt": "2026-02-18T12:00:00.000Z"
              },
              {
                "amount": "-75.25",
                "createdAt": "2026-02-15T10:00:00.000Z"
              },
              {
                "amount": "125.00",
                "createdAt": "2026-02-02T10:00:00.000Z"
              },
              {
                "amount": "-250.00",
                "createdAt": "2026-01-20T10:00:00.000Z"
              },
              {
                "amount": "1800.00",
                "createdAt": "2026-01-15T09:00:00.000Z"
              }
            ]
          },
          {
            "id": "202",
            "currency": "EUR",
            "balance": "309.40",
            "available": "309.40",
            "transactions": [
              {
                "amount": "0.10",
                "createdAt": "2026-03-26T10:00:00.000Z"
              },
              {
                "amount": "-0.70",
                "createdAt": "2026-03-25T10:00:00.000Z"
              },
              {
                "amount": "50.00",
                "createdAt": "2026-03-01T10:00:00.000Z"
              },
              {
                "amount": "-200.00",
                "createdAt": "2026-02-19T10:00:00.000Z"
              },
              {
                "amount": "460.00",
                "createdAt": "2026-02-18T12:00:00.000Z"
              }
            ]
          },
          {
            "id": "203",
            "currency": "EUR",
            "balance": "150.00",
            "available": "116.67",
            "transactions": [
              {
                "amount": "-50.00",
                "createdAt": "2026-03-01T10:00:00.000Z"
              },
              {
                "amount": "200.00",
                "createdAt": "2026-02-19T10:00:00.000Z"
              }
            ]
          }
        ],
        "monthlyStats": [
          {
            "month": "2026-01",
            "currency": "USD",
            "income": "1800.00",
            "expense": "250.00",
            "count": 2
          },
          {
            "month": "2026-02",
            "currency": "EUR",
            "income": "460.00",
            "expense": "0.00",
            "count": 1
          },
          {
            "month": "2026-02",
            "currency": "USD",
            "income": "125.00",
            "expense": "575.25",
            "count": 3
          },
          {
            "month": "2026-03",
            "currency": "EUR",
            "income": "0.10",
            "expense": "0.70",
            "count": 2
          },
          {
            "month": "2026-03",
            "currency": "USD",
            "income": "10.00",
            "expense": "489.18",
            "count": 6
          },
          {
            "month": "2026-04",
            "currency": "USD",
            "income": "400.00",
            "expense": "400.00",
            "count": 2
          }
        ]
      }
    }
  },
  "Charlie": {
    "data": {
      "user": {
        "name": "Charlie",
        "accounts": [
          {
            "id": "301",
            "currency": "USD",
            "balance": "1047.23",
            "available": "1047.23",
            "transactions": [
              {
                "amount": "120.00",
                "createdAt": "2026-03-02T10:00:00.000Z"
              },
              {
                "amount": "-120.00",
                "createdAt": "2026-02-06T10:00:00.000Z"
              },
              {
                "amount": "-125.00",
                "createdAt": "2026-02-02T10:00:00.000Z"
              },
              {
                "amount": "-77.77",
                "createdAt": "2026-01-22T10:00:00.000Z"
              },
              {
                "amount": "250.00",
                "createdAt": "2026-01-20T10:00:00.000Z"
              },
              {
                "amount": "1000.00",
                "createdAt": "2026-01-01T01:00:00.000Z"
              }
            ]
          },
          {
            "id": "302",
            "currency": "GBP",
            "balance": "0.00",
            "available": "0.00",
            "transactions": []
          }
        ],
        "monthlyStats": [
          {
            "month": "2026-01",
            "currency": "USD",
            "income": "1250.00",
            "expense": "77.77",
            "count": 3
          },
          {
            "month": "2026-02",
            "currency": "USD",
            "income": "0.00",
            "expense": "245.00",
            "count": 2
          },
          {
            "month": "2026-03",
            "currency": "USD",
            "income": "120.00",
            "expense": "0.00",
            "count": 1
          }
        ]
      }
    }
  }
}
```

</details>
