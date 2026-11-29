import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConversationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { ModerationService } from '../moderation/moderation.service.js';
import { sanitizePlainText } from '../common/utils/sanitize.util.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import type { BlockByContentDto } from './dto/block.dto.js';

@Injectable()
export class BlocksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderationService: ModerationService,
  ) {}

  async getExcludedUserIds(anonymousUserId: number): Promise<number[]> {
    const blocks = await this.prisma.userBlock.findMany({
      where: {
        OR: [{ blockerId: anonymousUserId }, { blockedId: anonymousUserId }],
      },
      select: { blockerId: true, blockedId: true },
    });

    const ids = new Set<number>();
    for (const block of blocks) {
      if (block.blockerId !== anonymousUserId) {
        ids.add(block.blockerId);
      }
      if (block.blockedId !== anonymousUserId) {
        ids.add(block.blockedId);
      }
    }
    return Array.from(ids);
  }

  async isBlockedPair(userA: number, userB: number): Promise<boolean> {
    if (userA === userB) {
      return false;
    }
    const found = await this.prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: userA, blockedId: userB },
          { blockerId: userB, blockedId: userA },
        ],
      },
      select: { id: true },
    });
    return Boolean(found);
  }

  async blockByContent(session: ActiveAnonymousSession, dto: BlockByContentDto) {
    const resolved = await this.moderationService.resolveTargetOwner(
      dto.targetType,
      dto.targetPublicId,
    );
    if (!resolved) {
      throw new NotFoundException('Content item could not be found.');
    }
    if (resolved.ownerId === session.anonymousUserId) {
      throw new BadRequestException('You cannot block your own anonymous identity.');
    }

    const reason = dto.reason ? sanitizePlainText(dto.reason).slice(0, 160) : null;

    const record = await this.prisma.$transaction(async (tx) => {
      const block = await tx.userBlock.upsert({
        where: {
          blockerId_blockedId: {
            blockerId: session.anonymousUserId,
            blockedId: resolved.ownerId,
          },
        },
        update: { reason },
        create: {
          blockerId: session.anonymousUserId,
          blockedId: resolved.ownerId,
          reason,
        },
        select: {
          publicId: true,
          reason: true,
          createdAt: true,
        },
      });

      // Automatically close any shared active or pending conversation between these two users
      const sharedConversations = await tx.conversation.findMany({
        where: {
          status: { in: [ConversationStatus.PENDING_CONSENT, ConversationStatus.ACTIVE] },
          AND: [
            { participants: { some: { anonymousUserId: session.anonymousUserId } } },
            { participants: { some: { anonymousUserId: resolved.ownerId } } },
          ],
        },
        select: { id: true },
      });

      if (sharedConversations.length > 0) {
        await tx.conversation.updateMany({
          where: { id: { in: sharedConversations.map((c) => c.id) } },
          data: { status: ConversationStatus.CLOSED, closedAt: new Date() },
        });
      }

      return block;
    });

    return {
      blockPublicId: record.publicId,
      reason: record.reason,
      createdAt: record.createdAt.toISOString(),
    };
  }

  async listMyBlocks(session: ActiveAnonymousSession) {
    const rows = await this.prisma.userBlock.findMany({
      where: { blockerId: session.anonymousUserId },
      orderBy: { createdAt: 'desc' },
      select: {
        publicId: true,
        reason: true,
        createdAt: true,
      },
    });

    return rows.map((row) => ({
      blockPublicId: row.publicId,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async unblock(session: ActiveAnonymousSession, blockPublicId: string) {
    const deleted = await this.prisma.userBlock.deleteMany({
      where: {
        publicId: blockPublicId,
        blockerId: session.anonymousUserId,
      },
    });

    if (deleted.count === 0) {
      throw new NotFoundException('Block entry not found.');
    }

    return { unblocked: true };
  }
}
