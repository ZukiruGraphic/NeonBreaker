const canvas=document.getElementById('game');
const ctx=canvas.getContext('2d');
const W=800, H=640;
canvas.width=W; canvas.height=H;
const COLORS=['#cba6f7','#f5c2e7','#94e2d5','#fab387','#a6e3a1'];
const GLOW=['rgba(203,166,247,0.35)','rgba(245,194,231,0.35)','rgba(148,226,213,0.35)','rgba(250,179,135,0.35)','rgba(166,227,161,0.35)'];
let state='menu';
let paused=false;
let level=1, score=0, lives=3, highScore=0;
try{ if(window.Game && Game.getHigh) highScore=Game.getHigh(); else highScore=parseInt(localStorage.getItem('neon_high')||'0')||0; }catch(e){}
function saveHigh(){ try{ if(window.Game && Game.saveHigh) Game.saveHigh(highScore); else localStorage.setItem('neon_high',String(highScore)); }catch(e){} }
let audioCtx=null;
function ensureAudio(){ if(!audioCtx){ try{ audioCtx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} } if(audioCtx && audioCtx.state==='suspended') audioCtx.resume(); }
function blip(f,d,ty,v,s){ if(!audioCtx) return; let o=audioCtx.createOscillator(),g=audioCtx.createGain(); o.type=ty||'square'; o.frequency.setValueAtTime(f,audioCtx.currentTime); if(s) o.frequency.exponentialRampToValueAtTime(s,audioCtx.currentTime+d); g.gain.setValueAtTime(v||0.08,audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+d); o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+d); }
function sfxBounce(){ blip(220,0.07,'square',0.06,440); }
function sfxBreak(){ blip(880,0.12,'square',0.08,220); }
function sfxLose(){ blip(400,0.4,'sawtooth',0.08,80); }
function sfxPower(){ blip(520,0.15,'square',0.08,1040); }
let balls=[], paddle={x:400,w:110,wideUntil:0,slowUntil:0,shieldUntil:0};
const SHIELD_Y=608;
let bricks=[], boss=null, lastScore=-1, lastLives=-1, lastLevel=-1;
let particles=[], shake=0, trail=[], powerups=[];
function buildLevel(){
  bricks=[]; boss=null;
  // rows expand every 2 levels: Lv1=5, Lv3=6, Lv5=7, Lv7=8, Lv9+=9
  let rows = Math.min(9, 5 + Math.floor((level-1)/2));
  // HP: top row = min(level,5), each row down -1, min 1. Lv1 all 1, Lv5 top=5
  let topHp = Math.min(level, 5);
  // pattern changes every level
  let pattern = (level-1) % 5; // 0=full, 1=checker, 2=pyramid, 3=stripes, 4=diamond
  for(let r=0;r<rows;r++){
    for(let c=0;c<10;c++){
      let include = true;
      if(pattern===1 && (r+c)%2===1) include=false; // checker holes
      if(pattern===2 && (c < r || c > 9-r)) include=false; // pyramid
      if(pattern===3 && r%2===1 && c%3===0) include=false; // stripes holes
      if(pattern===4 && Math.abs(c-4.5) + Math.abs(r-rows/2) > 5) include=false; // diamond
      if(!include) continue;
      let hp = Math.max(1, topHp - r);
      // bottom rows stay 1 HP so level is always clearable
      if(r>=3) hp = Math.max(1, hp-2);
      bricks.push({x:30+c*74,y:80+r*28,w:68,h:20,color:r%5,alive:true,hp:hp,maxHp:hp});
    }
  }
  // BOSS ONLY every 5 levels
  if(level%5===0){
    let bossHp = 10 + (Math.floor(level/5)-1)*5; // Lv5=10, Lv10=15, Lv15=20
    boss={x:300,y:40,w:200,h:28,hp:bossHp,maxHp:bossHp,alive:true,flash:0};
  }
}
function init(fresh){
  trail=[];
  if(fresh){ score=0; level=1; lives=3; }
  balls=[{x:400,y:500,vx:4.5,vy:-5,r:8}];
  powerups=[]; particles=[]; trail=[]; paddle.w=110; paddle.x=400;
  lastScore=-1; lastLives=-1; lastLevel=-1;
  buildLevel();
  document.getElementById('score').textContent='LV '+level+'  SCORE 0';
  document.getElementById('lives').textContent='♥♥♥';
}
const sprites=COLORS.map((c,i)=>{
  let s=document.createElement('canvas'); s.width=68; s.height=20;
  let g=s.getContext('2d');
  g.fillStyle=GLOW[i]; g.fillRect(0,0,68,20);
  g.fillStyle=c; g.fillRect(2,2,64,16);
  g.fillStyle='rgba(255,255,255,0.35)'; g.fillRect(2,2,64,4);
  return s;
});
function applyPower(type,x){
  sfxPower(); let now=performance.now();
  if(type==='M'){ let b=balls[0]||{x:x,y:500,vx:4,vy:-5,r:8}; balls.push({x:b.x,y:b.y,vx:-4.5,vy:-5,r:8}); balls.push({x:b.x,y:b.y,vx:0,vy:-6.5,r:8}); }
  else if(type==='W'){ paddle.w=200; paddle.wideUntil=now+10000; }
  else if(type==='+'){ if(lives<5) lives++; }
  else if(type==='S'){ paddle.slowUntil=now+8000; }
  else if(type==='D'){ paddle.shieldUntil=now+10000; }
}
function step(dt){
  if(state!=='playing') return;
  let now=performance.now();
  if(now>paddle.wideUntil) paddle.w=110;
  paddle.x=Math.max(paddle.w/2,Math.min(W-paddle.w/2,paddle.x));
  let mul = now<paddle.slowUntil ? 0.6 : 1;
  let shieldOn = now<paddle.shieldUntil;
  // smooth speed: Lv1=1.00, Lv2=1.08, Lv3=1.16 ... Lv15=2.12 max, no jumps at 5/10/15
  let speedMul = 1 + Math.min(14, level-1)*0.08;
  for(let i=powerups.length-1;i>=0;i--){
    let pu=powerups[i]; pu.y+=3;
    if(pu.y>580 && pu.y<596 && pu.x>paddle.x-paddle.w/2 && pu.x<paddle.x+paddle.w/2){ applyPower(pu.type,pu.x); powerups.splice(i,1); continue; }
    // shield catches missed capsules so they are still picked instead of disappearing
    if(shieldOn && pu.y+10>=SHIELD_Y){ applyPower(pu.type,pu.x); powerups.splice(i,1); continue; }
    if(pu.y>640) powerups.splice(i,1);
  }
  for(let bi=balls.length-1;bi>=0;bi--){
    let ball=balls[bi];
    ball.x+=ball.vx*dt*60*mul*speedMul; ball.y+=ball.vy*dt*60*mul*speedMul;
    // anti-stuck: never let vy go flat (horizontal loop) = corner trap
    if(Math.abs(ball.vy)<1.8){ ball.vy = ball.vy>=0 ? 1.8 : -1.8; }
    if(Math.abs(ball.vx)<0.8){ ball.vx = ball.vx>=0 ? 0.8 : -0.8; }
    // corner escape: if jammed in corner, push out diagonally
    if((ball.x<22 && ball.y<22) || (ball.x>778 && ball.y<22)){
      ball.x = ball.x<400 ? 30 : 770;
      ball.y = 30;
      ball.vx = ball.x<400 ? 3 : -3;
      ball.vy = 3;
    }
    // also unstick from wall: clamp inside
    if(ball.x<ball.r) ball.x=ball.r+1;
    if(ball.x>W-ball.r) ball.x=W-ball.r-1;
    if(ball.y<ball.r) ball.y=ball.r+1;
    if(ball.x<10||ball.x>790){ ball.vx*=-1; sfxBounce(); }
    if(ball.y<10){ ball.vy*=-1; sfxBounce(); }
    // shield saves balls that missed the paddle and bounces them back up
    if(shieldOn && ball.vy>0 && ball.y+ball.r>=SHIELD_Y){ ball.y=SHIELD_Y-ball.r; ball.vy=-Math.abs(ball.vy); sfxBounce(); }
    if(ball.y>640){
      balls.splice(bi,1);
      if(balls.length===0){
        lives--; sfxLose();
        if(lives<=0){ gameOver(); return; }
        balls=[{x:400,y:500,vx:4.5,vy:-5,r:8}];
      }
      continue;
    }
    if(ball.y+8>580 && ball.y<596 && ball.x>paddle.x-paddle.w/2 && ball.x<paddle.x+paddle.w/2){
      sfxBounce();
      let hit=(ball.x-paddle.x)/(paddle.w/2); ball.vx=hit*6; ball.vy=-Math.abs(ball.vy);
    }
    for(let b of bricks){
      if(!b.alive) continue;
      if(ball.x>b.x && ball.x<b.x+b.w && ball.y>b.y && ball.y<b.y+b.h){
        b.hp--; ball.vy*=-1; shake=9; sfxBreak();
        if(b.hp<=0){ b.alive=false; score+=100; }
        else score+=50;
        for(let i=0;i<6;i++) particles.push({x:ball.x,y:ball.y,vx:(Math.random()-0.5)*8,vy:(Math.random()-0.5)*8,life:1,color:COLORS[b.color]});
        if(Math.random()<0.22){ let tys=['M','W','+','S','D']; powerups.push({x:b.x+34,y:b.y+10,type:tys[Math.floor(Math.random()*tys.length)]}); }
        break;
      }
    }
    if(boss && boss.alive){
      if(ball.x>boss.x && ball.x<boss.x+boss.w && ball.y>boss.y && ball.y<boss.y+boss.h){
        boss.hp--; boss.flash=8; ball.vy*=-1; score+=200; shake=16; sfxBreak();
        if(boss.hp<=0){ boss.alive=false; score+=500; }
      }
    }
  }
  if(boss && boss.flash>0) boss.flash--;
  if(balls[0]){ trail.push({x:balls[0].x,y:balls[0].y}); if(trail.length>8) trail.shift(); }
  if(bricks.every(b=>!b.alive) && (!boss || !boss.alive)){
    level++;
    state='levelclear';
    document.getElementById('overlayTitle').innerHTML='LEVEL<br>CLEAR!';
    document.getElementById('overlaySub').innerHTML='LEVEL '+level+' UNLOCKED<br>SCORE: '+score;
    document.getElementById('pauseBtn').style.display='none';
    fixStartFont(); document.getElementById('startBtn').textContent='\uF04B NEXT LEVEL';
    document.getElementById('high').textContent='HIGH SCORE: '+highScore;
    document.getElementById('overlay').style.display='flex';
  }
}
function draw(){
  ctx.fillStyle='#1e1e2e'; ctx.fillRect(0,0,W,H);
  ctx.save();
  let shakeDark=0;
  if(shake>0){ shakeDark=Math.min(0.10,shake*0.01); ctx.translate((Math.random()-0.5)*shake,(Math.random()-0.5)*shake); shake*=0.85; }
  if(boss && boss.alive){
    let flash = boss.flash>0 ? '#ffffff' : '#f38ba8';
    ctx.fillStyle='rgba(243,139,168,0.35)'; ctx.fillRect(boss.x-4,boss.y-4,boss.w+8,boss.h+8);
    ctx.fillStyle=flash; ctx.fillRect(boss.x,boss.y,boss.w,boss.h);
    ctx.fillStyle='#1e1e2e'; ctx.font='bold 16px monospace'; ctx.textAlign='center'; ctx.fillText('BOSS '+boss.hp+' HP',boss.x+boss.w/2,boss.y+20);
    ctx.fillStyle='#313244'; ctx.fillRect(boss.x,boss.y+boss.h+4,boss.w,6);
    ctx.fillStyle='#f38ba8'; ctx.fillRect(boss.x,boss.y+boss.h+4,boss.w*(boss.hp/boss.maxHp),6);
  }
  for(let b of bricks) if(b.alive){
    ctx.globalAlpha = b.hp>=b.maxHp ? 1 : (b.hp===2 ? 0.75 : 0.5);
    ctx.drawImage(sprites[b.color],b.x,b.y);
    ctx.globalAlpha=1;
    if(b.hp < b.maxHp){
      ctx.strokeStyle='rgba(0,0,0,0.6)'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(b.x+10,b.y+4); ctx.lineTo(b.x+28,b.y+12); ctx.lineTo(b.x+22,b.y+18); ctx.stroke();
      ctx.fillStyle='#fff'; ctx.font='bold 11px monospace'; ctx.textAlign='center'; ctx.fillText(b.hp,b.x+b.w-10,b.y+14);
    }
  }
  for(let i=0;i<trail.length;i++){ ctx.globalAlpha=i*0.04; ctx.fillStyle='#f5c2e7'; ctx.beginPath(); ctx.arc(trail[i].x,trail[i].y,8,0,Math.PI*2); ctx.fill(); }
  ctx.globalAlpha=1;
  for(let pu of powerups){
    let col = pu.type==='M'?'#cba6f7':pu.type==='W'?'#89b4fa':pu.type==='+'?'#a6e3a1':pu.type==='D'?'#89dceb':'#fab387';
    ctx.fillStyle=col; ctx.fillRect(pu.x-14,pu.y-10,28,20);
    ctx.save();
    ctx.fillStyle='#1e1e2e';
    ctx.strokeStyle='#1e1e2e';
    ctx.lineWidth=1.6;
    ctx.lineCap='round';
    if(pu.type==='D'){
      // shield
      ctx.beginPath(); ctx.moveTo(pu.x,pu.y-7); ctx.lineTo(pu.x+6,pu.y-4);
      ctx.lineTo(pu.x+5,pu.y+2); ctx.quadraticCurveTo(pu.x+4,pu.y+6,pu.x,pu.y+8);
      ctx.quadraticCurveTo(pu.x-4,pu.y+6,pu.x-5,pu.y+2); ctx.lineTo(pu.x-6,pu.y-4);
      ctx.closePath(); ctx.fill();
    } else if(pu.type==='M'){
      // multi-ball: 3 balls
      ctx.beginPath(); ctx.arc(pu.x-4,pu.y-2,2.3,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(pu.x+4,pu.y-2,2.3,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(pu.x,pu.y+4,2.3,0,Math.PI*2); ctx.fill();
    } else if(pu.type==='W'){
      // width: wide bar with outward arrows
      ctx.fillRect(pu.x-6,pu.y-1.5,12,3);
      ctx.beginPath(); ctx.moveTo(pu.x-10,pu.y); ctx.lineTo(pu.x-6,pu.y-3.5); ctx.lineTo(pu.x-6,pu.y+3.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(pu.x+10,pu.y); ctx.lineTo(pu.x+6,pu.y-3.5); ctx.lineTo(pu.x+6,pu.y+3.5); ctx.closePath(); ctx.fill();
    } else if(pu.type==='+'){
      // health: heart
      ctx.beginPath();
      ctx.moveTo(pu.x, pu.y+6);
      ctx.bezierCurveTo(pu.x-9,pu.y-1, pu.x-5,pu.y-8, pu.x,pu.y-3);
      ctx.bezierCurveTo(pu.x+5,pu.y-8, pu.x+9,pu.y-1, pu.x,pu.y+6);
      ctx.fill();
    } else if(pu.type==='S'){
      // slow: clock
      ctx.beginPath(); ctx.arc(pu.x,pu.y,5.5,0,Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pu.x,pu.y+0.5); ctx.lineTo(pu.x,pu.y-3.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pu.x,pu.y+0.5); ctx.lineTo(pu.x+3,pu.y+2); ctx.stroke();
      ctx.fillRect(pu.x-0.8,pu.y-0.8,1.6,1.6);
    }
    ctx.restore();
  }
  ctx.fillStyle='rgba(137,180,250,0.3)'; ctx.fillRect(paddle.x-paddle.w/2-3,577,paddle.w+6,22);
  ctx.fillStyle='#89b4fa'; ctx.fillRect(paddle.x-paddle.w/2,580,paddle.w,16);
  if(performance.now()<paddle.shieldUntil){
    let pulse=0.45+0.25*Math.sin(performance.now()/120);
    let grad=ctx.createLinearGradient(0,SHIELD_Y-14,0,SHIELD_Y+8);
    grad.addColorStop(0,'rgba(137,220,235,0)'); grad.addColorStop(0.7,'rgba(137,220,235,'+(pulse*0.45)+')'); grad.addColorStop(1,'rgba(137,220,235,'+pulse+')');
    ctx.fillStyle=grad; ctx.fillRect(0,SHIELD_Y-14,W,22);
    ctx.fillStyle='rgba(137,220,235,'+Math.min(0.9,pulse+0.25)+')'; ctx.fillRect(0,SHIELD_Y-1,W,2);
  }
  for(let ball of balls){
    ctx.fillStyle='rgba(245,194,231,0.3)'; ctx.beginPath(); ctx.arc(ball.x,ball.y,14,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(ball.x,ball.y,8,0,Math.PI*2); ctx.fill();
  }
  for(let i=particles.length-1;i>=0;i--){ let pt=particles[i]; pt.x+=pt.vx; pt.y+=pt.vy; pt.life-=0.03; if(pt.life<=0){ particles.splice(i,1); continue; } ctx.globalAlpha=pt.life; ctx.fillStyle=pt.color; ctx.fillRect(pt.x,pt.y,4,4); }
  ctx.globalAlpha=1; ctx.restore();
  if(shakeDark>0){ ctx.fillStyle='rgba(0,0,0,'+shakeDark+')'; ctx.fillRect(0,0,W,H); }
  if(score!==lastScore || level!==lastLevel){
    document.getElementById('score').textContent='LV '+level+'  SCORE '+score;
    lastScore=score; lastLevel=level;
    if(score>highScore){ highScore=score; saveHigh(); document.getElementById('high').textContent='HIGH SCORE: '+highScore; }
  }
  if(lives!==lastLives){ document.getElementById('lives').textContent='♥ '.repeat(Math.max(0,lives)); lastLives=lives; }
}
function togglePause(){
  if(state!=='playing' && state!=='paused') return;
  if(state==='playing'){ state='paused'; document.getElementById('pauseBtn').style.display='inline-block'; paused=true; document.getElementById('pauseBtn').textContent='\uF04B'; document.getElementById('overlayTitle').innerHTML='PAUSED'; document.getElementById('overlaySub').innerHTML='TAKE A BREATH<br>SCORE: '+score; fixStartFont(); document.getElementById('startBtn').textContent='\uF04B RESUME'; document.getElementById('overlay').style.display='flex'; }
  else if(state==='paused'){ state='playing'; paused=false; document.getElementById('pauseBtn').style.display='inline-block'; document.getElementById('pauseBtn').textContent='\uF04C'; document.getElementById('overlay').style.display='none'; }
}
function fixStartFont(){ var b=document.getElementById('startBtn'); if(b){ b.style.fontFamily="'Nerd',monospace"; } }
function showMenu(){
  document.getElementById('pauseBtn').style.display='none';
  state='menu';
  document.getElementById('overlayTitle').innerHTML='NEON<br>BREAKER';
  document.getElementById('overlaySub').innerHTML='CLASSIC ARCADE<br>WITH MODERN NEON';
  fixStartFont(); document.getElementById('startBtn').textContent='\uF04B TAP TO START';
  document.getElementById('high').textContent='HIGH SCORE: '+highScore;
  document.getElementById('overlay').style.display='flex';
}
function gameOver(){
  document.getElementById('pauseBtn').style.display='none';
  state='gameover';
  if(score>highScore){ highScore=score; saveHigh(); }
  document.getElementById('overlayTitle').innerHTML='GAME<br>OVER';
  document.getElementById('overlaySub').innerHTML='SCORE: '+score+'<br>NICE RUN';
  fixStartFont(); document.getElementById('startBtn').textContent='\uF01E PLAY AGAIN';
  document.getElementById('high').textContent='HIGH SCORE: '+highScore;
  document.getElementById('overlay').style.display='flex';
}
function normalStart(){
  paused=false;
  document.getElementById('pauseBtn').style.display='inline-block'; document.getElementById('pauseBtn').textContent='\uF04C';
  ensureAudio();
  if(state==='levelclear'){
    init(false);
    state='playing';
    document.getElementById('overlay').style.display='none';
    return;
  }
  init(true); fixStartFont();
  state='playing';
  document.getElementById('overlay').style.display='none';
}
window.startGame = normalStart;
let last=performance.now();
function loop(now){
  let dt=Math.min(0.033,(now-last)/1000); last=now;
  if(state==='playing' && !paused) step(dt);
  draw();
  requestAnimationFrame(loop);
}
let dragOffset=0, dragging=false, lastTouchX=null, lastTouchT=0;
function setPaddle(cx){
  if(state!=='playing') return;
  let r=canvas.getBoundingClientRect();
  let gameX=(cx-r.left)*(W/r.width);
  let now=performance.now();
  if(!dragging || lastTouchX===null){
    dragOffset = gameX - paddle.x;
    lastTouchX = gameX;
    lastTouchT = now;
    dragging=true;
    return;
  }
  let dx = gameX - lastTouchX;
  let dt = Math.max(1, now - lastTouchT);
  let speed = Math.abs(dx) / dt;
  let accel = 1 + Math.min(0.85, speed * 0.06);
  let sens = 1.35 * accel;
  paddle.x += dx * sens;
  paddle.x = Math.max(paddle.w/2, Math.min(W-paddle.w/2, paddle.x));
  lastTouchX = gameX;
  lastTouchT = now;
}
function endDrag(){ dragging=false; lastTouchX=null; }
// control from ANYWHERE on screen - canvas + below it
canvas.addEventListener('touchstart',ensureAudio,{passive:true});
document.addEventListener('touchstart',ensureAudio,{passive:true});
function handleTouch(e){
  if(e.target && e.target.closest && (e.target.closest('#pauseBtn') || e.target.closest('#overlay'))) return;
  if(e.touches && e.touches[0]){ e.preventDefault(); setPaddle(e.touches[0].clientX); }
}
document.addEventListener('touchmove',handleTouch,{passive:false});
document.addEventListener('mousemove',e=>{ if(e.target && e.target.closest && e.target.closest('#pauseBtn')) return; setPaddle(e.clientX); });
document.addEventListener('touchend',endDrag);
document.addEventListener('mouseup',endDrag);
document.addEventListener('touchstart',function(e){ if(e.target && e.target.closest && e.target.closest('#pauseBtn')) return; dragging=false; },{passive:true});
document.getElementById('pauseBtn').addEventListener('click', function(e){ e.stopPropagation(); ensureAudio(); togglePause(); });
document.addEventListener('visibilitychange', function(){ if(document.hidden && state==='playing' && !paused) togglePause(); });
document.getElementById('startBtn').addEventListener('click',function(e){
  e.stopPropagation();
  if(state==='paused'){ togglePause(); return; }
  window.startGame();
});
document.getElementById('overlay').addEventListener('click',function(){
  if(state==='paused'){ togglePause(); return; }
  window.startGame();
});
init(true); fixStartFont();
showMenu();
requestAnimationFrame(loop);
