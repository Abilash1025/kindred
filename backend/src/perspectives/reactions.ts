import type { PrismaService } from '../prisma/prisma.service.js';

export async function reactionsFor(prisma: PrismaService, kind: string, items: {publicId:string}[], userId?:number) {
  const result = new Map<string,{mine:string|null; emotions:string[]}>();
  if(!items.length)return result;
  const rows=await prisma.wallReaction.findMany({
    where:{kind,target:{in:items.map(item=>item.publicId)}},
    select:{target:true,emotion:true,userId:true},
  });
  for(const row of rows){
    const group=result.get(row.target)??{mine:null,emotions:[] as string[]};
    if(row.userId===userId)group.mine=row.emotion;
    if(!group.emotions.includes(row.emotion))group.emotions.push(row.emotion);
    result.set(row.target,group);
  }
  return result;
}
