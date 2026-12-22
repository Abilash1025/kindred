import { BadRequestException, Body, Controller, ForbiddenException, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ArrayMaxSize, ArrayUnique, IsArray, IsIn, IsInt, IsUUID, Max, Min } from 'class-validator';
import { BlocksService } from '../blocks/blocks.service.js';
import { CurrentSession, type ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import { AnonymousSessionGuard } from '../common/guards/anonymous-session.guard.js';
import { CsrfGuard } from '../common/guards/csrf.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { pollResult } from './poll.js';

class VoteDto {
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(6)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(5, { each: true })
  choices!: number[];
}

class ReactionDto {
  @IsIn(['letter','request','question'])
  kind!: 'letter' | 'request' | 'question';

  @IsUUID()
  target!: string;

  @IsIn(['love','hug','smile','thanks','strength','support','remove'])
  emotion!: string;
}

@Controller('api/wall')
@UseGuards(AnonymousSessionGuard, CsrfGuard)
export class WallController {
  constructor(private readonly prisma: PrismaService, private readonly blocks: BlocksService) {}

  @Post('vote/:publicId')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async vote(@CurrentSession() session: ActiveAnonymousSession, @Param('publicId', ParseUUIDPipe) publicId:string, @Body() dto: VoteDto) {
    const userId=session.anonymousUserId;
    const question=await this.prisma.perspectiveQuestion.findFirst({
      where:{publicId, moderationStatus:'APPROVED', deletedAt:null},
      select:{id:true, authorId:true, poll:true},
    });
    if(!question?.poll || await this.blocks.isBlockedPair(userId,question.authorId)) throw new NotFoundException('Poll unavailable.');
    const poll=pollResult(question.poll,[],userId);
    if(!poll || (!poll.multiple && dto.choices.length>1) || dto.choices.some(i=>i>=poll.options.length)) {
      throw new BadRequestException('Select valid options for this poll.');
    }
    const questionId=question.id;
    const choices=dto.choices.reduce((mask,index)=>mask | (1 << index),0);
    if(choices){
      await this.prisma.$executeRaw`INSERT INTO poll_votes (question_id,user_id,choices)
        VALUES (${questionId},${userId},${choices}) ON DUPLICATE KEY UPDATE choices=VALUES(choices)`;
    } else {
      await this.prisma.pollVote.deleteMany({where:{questionId,userId}});
    }
    const votes=await this.prisma.pollVote.findMany({where:{questionId},select:{choices:true,userId:true}});
    return pollResult(question.poll,votes,userId);
  }

  @Post('reaction')
  @Throttle({ default: { limit: 40, ttl: 60000 } })
  async react(@CurrentSession() session: ActiveAnonymousSession, @Body() dto:ReactionDto) {
    const userId=session.anonymousUserId;
    const {kind,emotion}=dto;
    const target=dto.target.toLowerCase();
    if(emotion==='remove'){
      await this.prisma.wallReaction.deleteMany({where:{userId,kind,target}});
      return {emotion:null};
    }
    const where={publicId:target,deletedAt:null,moderationStatus:'APPROVED' as const};
    let owner:number|undefined;
    if(kind==='letter'){
      owner=(await this.prisma.letter.findFirst({
        where:{...where,visibility:'PUBLIC',status:'PUBLISHED'},select:{authorId:true}
      }))?.authorId;
    }else if(kind==='request'){
      owner=(await this.prisma.kindnessRequest.findFirst({
        where:{...where,status:'OPEN'},select:{requesterId:true}
      }))?.requesterId;
    }else{
      owner=(await this.prisma.perspectiveQuestion.findFirst({where,select:{authorId:true}}))?.authorId;
    }
    if(!owner || await this.blocks.isBlockedPair(userId,owner)) throw new NotFoundException('Post unavailable.');
    if(owner===userId) throw new ForbiddenException('Choose another person’s post.');
    await this.prisma.$executeRaw`INSERT INTO wall_reactions (user_id,kind,target,emotion)
      VALUES (${userId},${kind},${target},${emotion}) ON DUPLICATE KEY UPDATE emotion=VALUES(emotion)`;
    return {emotion};
  }
}
