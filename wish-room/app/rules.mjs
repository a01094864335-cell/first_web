export const actions=['pray','bow','thumb','dab'];
export const effects={
  giant:{cost:3,ms:8000},rain:{cost:2,ms:2600},rocket:{cost:3,ms:1500,action:'thumb'},
  confetti:{cost:2,ms:3600},spotlight:{cost:2,ms:3800},halo:{cost:1,ms:3400},
  trail:{cost:2,ms:4200},hearts:{cost:1,ms:2500},echo:{cost:2,ms:2200,action:'dab'},
  wave:{cost:2,ms:1800,action:'bow'}
};

export const themes=['paper','grass','sunset','night'];

export const centerpieces=['none','tree','star','moon','box'];
const roomDirectoryFields='id,title,theme,centerpiece,closed,visits,pray+bow+thumb+dab AS total';
export const publicRoomsQuery=`SELECT ${roomDirectoryFields}
  FROM rooms WHERE listed=1 AND closed=0 ORDER BY total DESC,rowid DESC LIMIT 30`;
export const recentRoomsQuery=count=>`SELECT ${roomDirectoryFields} FROM rooms WHERE id IN (${Array(count).fill('?').join(',')})`;
export function recentRoomIds(params){
  return [...new Set(params.getAll('recent').filter(id=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)))].slice(0,25);
}

export const chatRetentionMs=30*60*1000;
export const chatPageSize=50;

export const specialRewardMs=180000;
export const enhancedEffectMs={giant:8000,rain:4200,rocket:4800,confetti:4400,spotlight:5400,halo:4800,trail:5200,hearts:4800,echo:4200,wave:8400};
export function specialStatus(visitor,now=Date.now()){
  return {uses:visitor.effect_uses||0,until:visitor.special_until||0,now,adAvailable:false};
}

export function roomMilestone(scores){
  const total=actions.reduce((sum,action)=>sum+scores[action],0);
  return [25,50,100,500,1000,2500,5000].includes(total)?total:null;
}
