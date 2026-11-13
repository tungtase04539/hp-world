// Small authored flows, with text injected by the test from the existing policy.
export const patterns = {
  positions: `function archBanner(cx,cz,ry,text,size){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(size,2,1));
    mesh.position.set(cx,cz,ry);ctx.fillText(text,0,0);
  } archBanner(baseX+2,baseZ-1,angle,__TEXT__,6);`,
  numeric: `function numberBanner(n,text){ctx.fillText(n.toFixed(1),0,0);ctx.fillText(text,0,0);}
    numberBanner(Math.round(12.25+0.5),__TEXT__);drawSign(2*3);drawSign(Number(true));`,
  collision: `function changeAgeBand(band){return {age:band};}
    changeAgeBand({age:external,label:__TEXT__});`,
  tables: `const labels={rows:[{label:__TEXT__,count:-42}],unused:external};
    function numberOnly(value){external(value);}function tableBanner(row){numberOnly(row.count);remoteBanner(row.label);}
    tableBanner(labels.rows[0]);drawSign(labels.rows[0].label);drawSign(labels.rows[0].count);`,
  helper: `function label(t){return \`\${t}\`;}
    drawSign(label(__TEXT__));`,
  calls: `function render(text){function paint(t){ctx.strokeText(t,0,0);}paint(text);}
    render(__TEXT__);render(__GENERIC__);`,
  async: `async function label(t){return \`\${t}\`;}
    drawSign(await label(__TEXT__));`,
};
export const instantiate=(pattern,expression,generic)=>pattern.replaceAll('__TEXT__',expression).replaceAll('__GENERIC__',JSON.stringify(generic));
