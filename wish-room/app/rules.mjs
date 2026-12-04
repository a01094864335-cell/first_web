export const actions=['pray','bow','thumb','dab'];
export const effects={
  giant:{cost:3,ms:8000},rain:{cost:2,ms:2600},rocket:{cost:3,ms:1500,action:'thumb'},
  confetti:{cost:2,ms:1600},spotlight:{cost:2,ms:3800},halo:{cost:1,ms:3400},
  trail:{cost:2,ms:4200},hearts:{cost:1,ms:2500},echo:{cost:2,ms:2200,action:'dab'},
  wave:{cost:2,ms:1800,action:'bow'}
};

export const themes=['paper','grass','sunset','night'];

export const centerpieces=['none','tree','star','moon','box'];
export const publicRoomsQuery=`SELECT id,title,theme,centerpiece,pray+bow+thumb+dab AS total
  FROM rooms WHERE listed=1 AND closed=0 ORDER BY total DESC,rowid DESC LIMIT 30`;
