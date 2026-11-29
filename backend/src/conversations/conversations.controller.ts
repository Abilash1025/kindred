import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  type ActiveAnonymousSession,
  CurrentSession,
} from '../common/decorators/current-session.decorator.js';
import { AnonymousSessionGuard } from '../common/guards/anonymous-session.guard.js';
import { CsrfGuard } from '../common/guards/csrf.guard.js';
import { ConversationsService } from './conversations.service.js';
import {
  RequestConversationDto,
  RespondConversationDto,
  SendConversationMessageDto,
} from './dto/conversation.dto.js';

@ApiTags('Mutual-Consent Conversations')
@Controller('api/conversations')
@UseGuards(AnonymousSessionGuard, CsrfGuard)
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  @ApiOperation({ summary: 'List anonymous conversations for the current session' })
  listConversations(@CurrentSession() session: ActiveAnonymousSession) {
    return this.conversationsService.listConversations(session);
  }

  @Post('request')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Send a mutual-consent conversation invitation from a letter or perspective' })
  requestConversation(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: RequestConversationDto,
  ) {
    return this.conversationsService.requestConversation(session, dto);
  }

  @Post(':publicId/respond')
  @ApiOperation({ summary: 'Accept or decline a private conversation invitation' })
  respondToInvitation(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('publicId', ParseUUIDPipe) publicId: string,
    @Body() dto: RespondConversationDto,
  ) {
    return this.conversationsService.respondToInvitation(session, publicId, dto);
  }

  @Get(':publicId')
  @ApiOperation({ summary: 'Get conversation metadata and messages (participant-only)' })
  getConversationDetail(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('publicId', ParseUUIDPipe) publicId: string,
  ) {
    return this.conversationsService.getConversationDetail(session, publicId);
  }

  @Post(':publicId/messages')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Send a message inside an active mutually consented conversation' })
  sendMessage(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('publicId', ParseUUIDPipe) publicId: string,
    @Body() dto: SendConversationMessageDto,
  ) {
    return this.conversationsService.sendMessage(session, publicId, dto);
  }

  @Post(':publicId/close')
  @ApiOperation({ summary: 'Close a private conversation permanently' })
  closeConversation(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('publicId', ParseUUIDPipe) publicId: string,
  ) {
    return this.conversationsService.closeConversation(session, publicId);
  }
}
