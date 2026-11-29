import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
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
import { BlocksService } from './blocks.service.js';
import { BlockByContentDto } from './dto/block.dto.js';

@ApiTags('Blocks')
@Controller('api/blocks')
@UseGuards(AnonymousSessionGuard, CsrfGuard)
export class BlocksController {
  constructor(private readonly blocksService: BlocksService) {}

  @Get()
  @ApiOperation({ summary: 'List anonymous blocks created by the current session (never exposes target user IDs)' })
  listMyBlocks(@CurrentSession() session: ActiveAnonymousSession) {
    return this.blocksService.listMyBlocks(session);
  }

  @Post('by-content')
  @ApiOperation({ summary: 'Block the anonymous author of a specific piece of content without exposing their ID' })
  blockByContent(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: BlockByContentDto,
  ) {
    return this.blocksService.blockByContent(session, dto);
  }

  @Delete(':blockPublicId')
  @ApiOperation({ summary: 'Remove a previously created anonymous block' })
  unblock(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('blockPublicId', ParseUUIDPipe) blockPublicId: string,
  ) {
    return this.blocksService.unblock(session, blockPublicId);
  }
}
