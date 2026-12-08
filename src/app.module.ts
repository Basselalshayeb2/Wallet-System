import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Logger, Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { WalletService } from './wallet.service.js';
import {
  AppResolver,
  WalletUserResolver,
  WalletAccountResolver,
} from './app.resolver.js';
import { PrismaModule } from './prisma/prisma.module.js';

const logger = new Logger('GraphQL');

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: true,
      playground: false,
      includeStacktraceInErrorResponses: false,
      formatError: (formatted, error) => {
        if (formatted.extensions?.code !== 'INTERNAL_SERVER_ERROR') {
          return formatted;
        }
        logger.error(error instanceof Error ? error.stack : 'Resolver failed');
        return {
          ...formatted,
          message: 'Internal server error',
          extensions: { code: 'INTERNAL_SERVER_ERROR' },
        };
      },
      plugins: [ApolloServerPluginLandingPageLocalDefault()],
    }),
    PrismaModule,
  ],
  providers: [
    AppResolver,
    WalletUserResolver,
    WalletAccountResolver,
    WalletService,
  ],
})
export class AppModule {}
