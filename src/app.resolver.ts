import { createHash, timingSafeEqual } from 'node:crypto';
import {
  Args,
  Context,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { GraphQLError } from 'graphql';
import { PrismaService } from './prisma/prisma.service.js';
import { WalletService } from './wallet.service.js';
import {
  AccountOperationInput,
  AccountTransaction,
  MonthlyStat,
  OperationReceipt,
  TransferInput,
  WalletAccount,
  WalletUser,
} from './wallet.types.js';

type RequestContext = { req: { headers: { authorization?: string } } };

function authorize({ req }: RequestContext) {
  const token = process.env.WALLET_OPERATOR_TOKEN;
  const authorization = req.headers.authorization;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  if (
    !token ||
    !authorization ||
    !timingSafeEqual(digest(authorization), digest(`Bearer ${token}`))
  ) {
    throw new GraphQLError('Operator authentication required', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
}

@Resolver('Query')
export class AppResolver {
  constructor(
    private readonly wallet: WalletService,
    private readonly db: PrismaService,
  ) {}

  @Query(() => String)
  async ping() {
    await this.db.$queryRaw`SELECT 1`;
    return 'pong';
  }

  @Query(() => WalletUser, { nullable: true })
  user(@Args('name') name: string) {
    return this.wallet.user(name);
  }

  @Mutation(() => OperationReceipt)
  deposit(
    @Args('input') input: AccountOperationInput,
    @Context() context: RequestContext,
  ) {
    authorize(context);
    return this.wallet.post(
      null,
      input.accountId,
      input.amount,
      input.idempotencyKey,
    );
  }

  @Mutation(() => OperationReceipt)
  withdraw(
    @Args('input') input: AccountOperationInput,
    @Context() context: RequestContext,
  ) {
    authorize(context);
    return this.wallet.post(
      input.accountId,
      null,
      input.amount,
      input.idempotencyKey,
    );
  }

  @Mutation(() => OperationReceipt)
  transfer(
    @Args('input') input: TransferInput,
    @Context() context: RequestContext,
  ) {
    authorize(context);
    return this.wallet.post(
      input.fromAccountId,
      input.toAccountId,
      input.amount,
      input.idempotencyKey,
    );
  }
}

@Resolver(() => WalletUser)
export class WalletUserResolver {
  constructor(private readonly wallet: WalletService) {}

  @ResolveField(() => [WalletAccount])
  accounts(@Parent() user: WalletUser) {
    return this.wallet.accounts(user.id);
  }

  @ResolveField(() => [MonthlyStat])
  monthlyStats(@Parent() user: WalletUser) {
    return this.wallet.monthlyStats(user.id);
  }
}

@Resolver(() => WalletAccount)
export class WalletAccountResolver {
  @ResolveField(() => [AccountTransaction])
  transactions(@Parent() account: WalletAccount) {
    return account.loadHistory();
  }
}
