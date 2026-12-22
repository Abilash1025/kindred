import type { Prisma } from '@prisma/client';

export function pollResult(value: Prisma.JsonValue, votes: {userId:number;choices:number}[], userId:number|null) {
  if(!value || typeof value!=='object' || Array.isArray(value) || !Array.isArray(value.options)) return null;
  const options=value.options.map(String);
  // Each bit represents one of the up to six choices in this immutable ballot.
  const own=votes.find(v=>v.userId===userId)?.choices ?? 0;
  return {
    multiple: value.multiple===true,
    options,
    voters:votes.length,
    counts:options.map((_,i)=>votes.reduce((n,v)=>n+((v.choices >> i)&1),0)),
    selected:options.flatMap((_,i)=>(own & (1<<i)) ? [i]:[]),
  };
}
