// Episode 1A keeps its approved cut times. Role names refer to the shot, so the
// peers on the quay can keep their previous bodies while the boat is recast.
export const players = {
  vendor: {name:'ban_ca', height:1.57, clip:'sit_stall'},
  elder: {name:'ong', height:1.64, clip:'sit_down'},
  mother: {name:'me', height:1.58, clip:'idle_still'},
  caller: {name:'so_mi', height:1.68, clip:'phone_talk'},
  worker: {name:'cong_nhan', height:1.70, clip:'turn_to_horn'},
  worker2: {name:'cong_nhan', height:1.70, clip:'turn_to_horn'},
  kidA: {name:'be_trai', height:1.38, clip:'wave_big'},
  kidB: {name:'be_gai', height:1.42, clip:'wave_big'},
  kidC: {name:'be_trai', height:1.38, clip:'wave_big', tint:true},
};

export function rolesFor(shot) {
  return shot.cast.filter(id=>players[id] && shot.key!=='6');
}

export function recastCut(shots) {
  // Lower the sightline to leave the actors' shoes above the caption area.
  // The extra field of view on the close seats keeps hats in frame as well.
  const lens={
    '2':[51,.32,.32], '4':[50,.44,.44], '5':[41,.31,.31],
    '7b':[42,.60,.61], '13':[40,.21,.21], '13b':[49,.55,.95],
  };
  return shots.map(s=>{
    if(s.key==='12')return {...s,cast:['kidA','kidB','kidC']};
    if(s.key==='15'){
      // Centre the joined hands between the two sleeves and keep both faces in view.
      const look=[-24.03,2.48,-1009.31];
      return {...s,eye0:[-19.155,3.14,-1012.859],eye1:[-19.244,3.12,-1012.794],look0:look,look1:look};
    }
    if(!lens[s.key])return s;
    const [fov,start,end]=lens[s.key],lower=(p,d)=>[p[0],p[1]-d,p[2]];
    return {...s,fov,look0:lower(s.look0,start),look1:lower(s.look1,end)};
  });
}
