import { Global, Module } from '@nestjs/common';
import { AnonymousSessionGuard } from '../common/guards/anonymous-session.guard.js';
import { CsrfGuard } from '../common/guards/csrf.guard.js';
import { OptionalAnonymousSessionGuard } from '../common/guards/optional-anonymous-session.guard.js';
import { AnonymousSessionController } from './anonymous-session.controller.js';
import { AnonymousSessionService } from './anonymous-session.service.js';

@Global()
@Module({
  controllers: [AnonymousSessionController],
  providers: [
    AnonymousSessionService,
    AnonymousSessionGuard,
    OptionalAnonymousSessionGuard,
    CsrfGuard,
  ],
  exports: [
    AnonymousSessionService,
    AnonymousSessionGuard,
    OptionalAnonymousSessionGuard,
    CsrfGuard,
  ],
})
export class AnonymousSessionModule {}
