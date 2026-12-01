// A scene that was merely available before restart has no progress row yet.
// The normal restored UI can therefore show the immediately preceding claim.
export function resumeSceneAction(state,expected){
 if(state?.questId===expected)return null;
 const ids=Array.from({length:18},(_,i)=>`story.${Math.floor(i/3)+1}.${i%3+1}`);
 const target=ids.indexOf(expected);
 if(target>0&&state?.status==='claimed'&&state.questId===ids[target-1])return 'next';
 throw Error('Unexpected restored TOUR scene '+JSON.stringify({state,expected}));
}
