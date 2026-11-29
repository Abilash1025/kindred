import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type ActiveAnonymousSession,
  CurrentSession,
} from '../common/decorators/current-session.decorator.js';
import { AnonymousSessionGuard } from '../common/guards/anonymous-session.guard.js';
import { CsrfGuard } from '../common/guards/csrf.guard.js';
import { SaveItemDto } from './dto/saved-item.dto.js';
import { InboxService } from './inbox.service.js';

@ApiTags('Inbox & Saved Moments')
@Controller('api')
@UseGuards(AnonymousSessionGuard, CsrfGuard)
export class InboxController {
  constructor(private readonly inboxService: InboxService) {}

  @Get('inbox')
  @ApiOperation({ summary: 'Retrieve private inbox notifications, delivered/sent letters, and kindness' })
  getInbox(@CurrentSession() session: ActiveAnonymousSession) {
    return this.inboxService.getInboxOverview(session);
  }

  @Patch('inbox/notifications/:publicId/read')
  @ApiOperation({ summary: 'Mark a single inbox notification as read' })
  markNotificationRead(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('publicId', ParseUUIDPipe) publicId: string,
  ) {
    return this.inboxService.markNotificationRead(session, publicId);
  }

  @Patch('inbox/notifications/read-all')
  @ApiOperation({ summary: 'Mark all inbox notifications as read' })
  markAllNotificationsRead(@CurrentSession() session: ActiveAnonymousSession) {
    return this.inboxService.markAllNotificationsRead(session);
  }

  @Get('saved')
  @ApiOperation({ summary: 'Retrieve saved letters, perspective questions, and kindness moments' })
  listSaved(@CurrentSession() session: ActiveAnonymousSession) {
    return this.inboxService.listSavedItems(session);
  }

  @Post('saved')
  @ApiOperation({ summary: 'Save a public or delivered moment to the anonymous Saved Moments collection' })
  saveItem(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: SaveItemDto,
  ) {
    return this.inboxService.saveItem(session, dto);
  }

  @Delete('saved/:savedPublicId')
  @ApiOperation({ summary: 'Remove an item from Saved Moments' })
  removeSaved(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('savedPublicId', ParseUUIDPipe) savedPublicId: string,
  ) {
    return this.inboxService.removeSavedItem(session, savedPublicId);
  }
}
