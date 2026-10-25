// Self-authored, lightweight canvas games. Local score is cosmetic; server owns prize odds and payment.
export function playArcade(host,id,onFinish){
 const en=document.documentElement?.lang==='en';
 const section=document.createElement('section');section.className='interiorArcade';const canvas=document.createElement('canvas');canvas.width=420;canvas.height=180;canvas.style.cssText='width:100%;max-width:420px;touch-action:none;border-radius:8px';canvas.setAttribute('aria-label',id==='basketball'?(en?'Shoot the ball into the hoop':'Ném bóng vào rổ'):id==='racing'?(en?'Change lanes to avoid cones':'Đổi làn tránh cọc'):(en?'Time the claw machine':'Canh máy gắp thú'));section.append(canvas);host.append(section);
 const hint=document.createElement('p');hint.textContent=id==='basketball'?(en?'Tap to shoot. Time it as the ball reaches the hoop.':'Chạm để ném, canh khi bóng tới rổ.'):id==='racing'?(en?'Tap to change lanes and avoid the cones for 5 seconds.':'Chạm để đổi làn, tránh cọc trong 5 giây.'):(en?'Tap to lower the claw.':'Chạm để hạ càng gắp.');section.append(hint);const odds=document.createElement('p');odds.textContent=(en?'Prizes are random, with the odds shown on the machine. Your actions do not change the odds.':'Quà ngẫu nhiên theo tỷ lệ ghi trên máy; thao tác không làm đổi tỷ lệ.');section.append(odds);
 const cancel=document.createElement('button');cancel.className='pc-btn';cancel.textContent=(en?'Close (does not count as a play)':'Đóng (chưa tính lượt)');section.append(cancel);
 const c=canvas.getContext('2d'),start=performance.now();let frame,finished=false,actionAt=null,lane=0,score=0;
 function stop(){cancelAnimationFrame(frame);section.remove();finished=true;}
 function finish(){if(finished)return;stop();onFinish().catch(err=>{const n=document.createElement('p');n.textContent=err.message;host.append(n);});}
 cancel.onclick=stop;
 canvas.onclick=()=>{if(id==='racing'){lane=1-lane;score++;}else if(actionAt===null)actionAt=performance.now();};
 function draw(t){if(!section.isConnected){stop();return;}const elapsed=(t-start)/1000;c.fillStyle='#193d49';c.fillRect(0,0,420,180);c.strokeStyle='#f3d398';c.fillStyle='#f3d398';c.lineWidth=3;
  if(id==='basketball'){c.fillRect(330,30,5,90);c.strokeRect(305,60,47,8);const k=actionAt===null?0:Math.min(1,(t-actionAt)/900);const x=actionAt===null?50:50+275*k,y=actionAt===null?125:125-190*k+130*k*k;c.beginPath();c.arc(x,y,11,0,Math.PI*2);c.fillStyle='#e7a15f';c.fill();if(k===1)finish();}
  else if(id==='racing'){c.fillStyle='#46717b';c.fillRect(100,0,220,180);c.fillStyle='#efdca9';for(let z=0;z<200;z+=36)c.fillRect(208,(z+elapsed*90)%200-20,4,18);c.fillStyle='#db8e69';c.fillRect(133+lane*110,125,34,45);for(let i=0;i<3;i++){const z=(elapsed*80+i*70)%250-50;c.fillStyle='#e5b46e';c.beginPath();c.moveTo(145+(i%2)*110,z);c.lineTo(134+(i%2)*110,z+22);c.lineTo(156+(i%2)*110,z+22);c.fill();}if(elapsed>5)finish();}
  else{const x=actionAt===null?210+Math.sin(elapsed*2)*150:210+Math.sin((actionAt-start)/1000*2)*150,y=actionAt===null?35:Math.min(115,35+(t-actionAt)/9);c.beginPath();c.moveTo(x,0);c.lineTo(x,y);c.lineTo(x-15,y+15);c.moveTo(x,y);c.lineTo(x+15,y+15);c.stroke();for(let i=0;i<6;i++){c.fillStyle=['#c69776','#83b6b1','#dec28b'][i%3];c.beginPath();c.arc(70+i*55,145,17,0,Math.PI*2);c.fill();}if(y===115)finish();}
  if(!finished)frame=requestAnimationFrame(draw);
 }
 frame=requestAnimationFrame(draw);
 return stop;
}
