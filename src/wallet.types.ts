import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class WalletUser {
  id!: number;

  @Field()
  name!: string;
}

@ObjectType()
export class AccountTransaction {
  @Field()
  amount!: string;

  @Field(() => Date)
  createdAt!: Date;
}

@ObjectType()
export class WalletAccount {
  @Field(() => ID)
  id!: string;

  @Field()
  currency!: string;

  @Field()
  balance!: string;

  @Field()
  available!: string;

  loadHistory!: () => Promise<AccountTransaction[]>;
}

@ObjectType()
export class MonthlyStat {
  @Field()
  month!: string;

  @Field()
  currency!: string;

  @Field()
  income!: string;

  @Field()
  expense!: string;

  @Field(() => Int)
  count!: number;
}

@InputType()
export class AccountOperationInput {
  @Field(() => ID)
  accountId!: string;

  @Field()
  amount!: string;

  @Field()
  idempotencyKey!: string;
}

@InputType()
export class TransferInput {
  @Field(() => ID)
  fromAccountId!: string;

  @Field(() => ID)
  toAccountId!: string;

  @Field()
  amount!: string;

  @Field()
  idempotencyKey!: string;
}

@ObjectType()
export class OperationReceipt {
  @Field(() => ID)
  id!: string;

  @Field()
  amount!: string;

  @Field(() => Date)
  createdAt!: Date;
}
