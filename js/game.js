/* Original fan-made skeleton boss battle. No original game dialogue, art, or music. */
(function () {
  "use strict";
  const root = document.getElementById("window_game");
  if (!root) return;
  root.innerHTML = '<canvas id="battle_canvas" width="640" height="480" aria-label="Boss battle game"></canvas>';
  const canvas = document.getElementById("battle_canvas");
  const ctx = canvas.getContext("2d");
  const W = 640, H = 480;
  const keys = Object.create(null);
  const state = {
    mode: "intro", menu: 0, sub: 0, soul: {x:320,y:330}, hp:92, maxHp:92,
    turn:0, acts:0, spared:false, flee:false, message:["* A quiet challenger blocks your path."],
    line:0, tick:0, invuln:0, projectiles:[], attackTime:0, attackLength:0,
    pattern:0, fightPos:0, fightDir:1, fightLocked:false, shake:0, nextSpawn:0, audioCtx:null, musicStarted:false, musicStep:0, musicTimer:null,
    items:3, ending:"", music:false, audio:null, last:0
  };
  const menuNames=["FIGHT","ACT","ITEM","MERCY"];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function say(lines, next){ state.message=Array.isArray(lines)?lines:[lines]; state.line=0; state.mode="dialogue"; state.afterDialogue=next||"menu"; state.tick=0; }
  function currentLine(){ return state.message[Math.min(state.line,state.message.length-1)] || ""; }
  function advance(){
    if(state.mode==="dialogue"){
      if(state.line < state.message.length-1) state.line++;
      else { const n=state.afterDialogue; state.mode=n; state.tick=0; if(n==="attack") startAttack(); }
    } else if(state.mode==="menu"){
      if(state.menu===0) { state.mode="fight"; state.fightPos=0; state.fightDir=1; state.fightLocked=false; }
      if(state.menu===1) { state.mode="act"; state.sub=0; }
      if(state.menu===2) { state.mode="item"; state.sub=0; }
      if(state.menu===3) { state.mode="mercy"; state.sub=0; }
    } else if(state.mode==="act") chooseAct();
    else if(state.mode==="item") chooseItem();
    else if(state.mode==="mercy") chooseMercy();
    else if(state.mode==="fight") lockFight();
    else if(state.mode==="result") { if(state.ending==="win"||state.ending==="flee") resetGame(); else { state.mode="menu"; } }
  }
  function back(){
    if(state.mode==="act"||state.mode==="item"||state.mode==="mercy") state.mode="menu";
    else if(state.mode==="dialogue" && state.line<state.message.length-1) state.line=state.message.length-1;
  }
  function chooseAct(){
    const choices=["Study stance","Offer a kind word","Tell a terrible joke"];
    const choice=choices[state.sub];
    state.acts++;
    const lines=[
      "* You watch the challenger carefully.",
      "* You offer a kind word. The challenger seems less guarded.",
      "* You tell a truly terrible joke. A tiny grin appears."
    ];
    say([lines[state.sub], "* The air grows a little calmer."], "attack");
  }
  function chooseItem(){
    if(state.items<=0){ say("* Your bag is empty.", "menu"); return; }
    state.items--; state.hp=Math.min(state.maxHp,state.hp+24);
    say(["* You use a star-shaped snack.","* You feel steadier. HP restored."], "attack");
  }
  function chooseMercy(){
    if(state.sub===0){
      if(state.acts>=3){ state.spared=true; state.ending="win"; say(["* The challenger lowers their guard.","* You both decide this battle has said enough.","* YOU WIN"], "result"); }
      else say(["* The challenger is not ready to stop.","* Try understanding them a little more first."], "attack");
    } else { state.flee=true; state.ending="flee"; say(["* You step away from the challenge.","* Sometimes walking away is its own kind of courage."], "result"); }
  }
  function lockFight(){
    if(state.fightLocked)return;
    state.fightLocked=true;
    const accuracy=1-Math.min(1,Math.abs(state.fightPos-320)/320);
    const damage=Math.round(4+accuracy*20);
    state.enemyHp=Math.max(0,(state.enemyHp??100)-damage);
    if(state.enemyHp===0){ state.ending="win"; say(["* Your timing was excellent.","* The challenger nods with respect.","* YOU WIN"],"result"); }
    else say(["* You make your move.","* The challenger prepares a response."],"attack");
  }
  function startTheme(){
    if(state.musicStarted) return;
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC) return;
    try {
      state.audioCtx=state.audioCtx||new AC();
      const ac=state.audioCtx;
      if(ac.state==="suspended") ac.resume();
      state.musicStarted=true;
      // Original synthesized battle loop; it starts only after the opening dialogue.
      const melody=[392,392,523,587,523,440,392,330,349,392,440,523,440,392,330,294];
      const bass=[98,98,130.8,146.8,130.8,110,98,82.4];
      function note(freq,duration,when,volume,wave){
        const o=ac.createOscillator(),g=ac.createGain();
        o.type=wave||"square";o.frequency.setValueAtTime(freq,when);
        g.gain.setValueAtTime(0.0001,when);g.gain.exponentialRampToValueAtTime(volume,when+0.012);
        g.gain.exponentialRampToValueAtTime(0.0001,when+duration);
        o.connect(g);g.connect(ac.destination);o.start(when);o.stop(when+duration+0.03);
      }
      function beat(){
        if(!state.musicStarted||!state.audioCtx)return;
        const i=state.musicStep++%melody.length,now=ac.currentTime;
        note(melody[i],0.13,now,0.045,"square");
        if(i%2===0)note(bass[Math.floor(i/2)%bass.length],0.22,now,0.065,"triangle");
      }
      beat();state.musicTimer=setInterval(beat,155);
    } catch(e) { state.musicStarted=false; }
  }
  function startAttack(){
    state.mode="attack"; state.attackTime=0;
    state.attackLength=Math.min(15000,9000+state.turn*650);
    state.projectiles=[];state.nextSpawn=120;
    state.pattern=state.turn%4;state.soul={x:320,y:340};state.invuln=0;
    state.enemyHp=state.enemyHp??100;
    startTheme();
  }
  function spawn(){
    const t=state.attackTime,p=state.pattern;
    const interval=Math.max(82,285-state.turn*23);
    if(t<state.nextSpawn)return;
    state.nextSpawn=t+interval;
    const base=3.7+Math.min(4.2,state.turn*0.34);
    const add=(x,y,vx,vy,r,kind)=>state.projectiles.push({x,y,vx,vy,r,kind});
    if(p===0){
      const lane=(Math.floor(t/interval)%3);
      for(let j=0;j<3;j++)if(j!==lane)add(205+j*82,248,-0.12,base+(j%2)*0.35,9,"bone");
    } else if(p===1){
      const x=state.soul.x;
      for(let j=-3;j<=3;j++)add(clamp(x+j*20,190,450),248,j*0.78,base+0.45,8,"spark");
    } else if(p===2){
      const side=(Math.floor(t/interval)%2===0)?0:1;
      for(let j=0;j<6;j++)add(side?445-j*15:195+j*15,250,side?-1.05:1.05,base+0.7,8,"bone");
    } else {
      for(let j=0;j<9;j++){const x=190+j*32;add(x,245,(320-x)*0.0045,base+Math.abs(4-j)*0.18,7,"spark");}
    }
    if(state.turn>=3 && Math.floor(t/interval)%3===1){
      add(195,250,1.35,base+0.8,8,"bone");add(445,250,-1.35,base+0.8,8,"bone");
    }
  }
  function update(dt){
    state.tick+=dt; if(state.invuln>0) state.invuln-=dt;
    if(state.mode==="fight"&&!state.fightLocked){ state.fightPos+=state.fightDir*dt*.65; if(state.fightPos>620||state.fightPos<20) state.fightDir*=-1; }
    if(state.mode==="attack"){
      state.attackTime+=dt; spawn();
      const speed=(dt/16.67)*(1.18+Math.min(1.65,state.turn*0.16));
      if(keys.ArrowLeft||keys.a) state.soul.x-=4.2*speed;
      if(keys.ArrowRight||keys.d) state.soul.x+=4.2*speed;
      if(keys.ArrowUp||keys.w) state.soul.y-=4.2*speed;
      if(keys.ArrowDown||keys.s) state.soul.y+=4.2*speed;
      state.soul.x=clamp(state.soul.x,185,455); state.soul.y=clamp(state.soul.y,255,420);
      state.projectiles.forEach(o=>{o.x+=o.vx*speed;o.y+=o.vy*speed;});
      state.projectiles=state.projectiles.filter(o=>o.y<455&&o.x>165&&o.x<475);
      if(state.invuln<=0) for(const o of state.projectiles){
        if(Math.hypot(o.x-state.soul.x,o.y-state.soul.y)<o.r+8){
          state.hp=Math.max(0,state.hp-9); state.invuln=620; state.shake=8;
          if(state.hp===0){ state.ending="lose"; say(["* You need a breather.","* Take a moment, then try again."],"result"); }
          break;
        }
      }
      if(state.attackTime>=state.attackLength){ state.turn++; state.mode="dialogue"; state.message=["* The challenger pauses.","* Your turn. Choose carefully."]; state.line=0; state.afterDialogue="menu"; }
    }
    if(state.shake>0) state.shake=Math.max(0,state.shake-dt*.04);
  }
  function text(str,x,y,size=20,color="#fff",align="left"){
    ctx.fillStyle=color;ctx.font=size+"px monospace";ctx.textAlign=align;ctx.fillText(str,x,y);
  }
  function box(x,y,w,h,fill="#050505",stroke="#fff",lw=4){
    ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.strokeRect(x,y,w,h);
  }
  function heart(x,y,color="#ff4055"){
    ctx.save();ctx.translate(x,y);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,7);ctx.bezierCurveTo(-22,-7,-13,-19,0,-8);ctx.bezierCurveTo(13,-19,22,-7,0,7);ctx.fill();ctx.restore();
  }
  function draw(){
    ctx.clearRect(0,0,W,H); ctx.save();
    if(state.shake>0)ctx.translate((Math.random()-.5)*state.shake,(Math.random()-.5)*state.shake);
    ctx.fillStyle="#000";ctx.fillRect(0,0,W,H);
    // Original placeholder character artwork, drawn from simple shapes.
    ctx.fillStyle="#d9e5ef";ctx.beginPath();ctx.arc(320,105,38,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#17202a";ctx.fillRect(282,92,76,25);
    ctx.fillStyle="#9de7ff";ctx.fillRect(300,105,8,7);ctx.fillRect(332,105,8,7);
    ctx.fillStyle="#d9e5ef";ctx.fillRect(290,140,60,54);
    text("THE QUIET CHALLENGER",320,34,16,"#b9c9d8","center");
    if(state.mode==="attack"){
      box(180,245,280,190,"#050505","#fff",4);
      state.projectiles.forEach(o=>{ctx.fillStyle=o.kind==="spark"?"#f3d58a":"#e8eef5";ctx.fillRect(o.x-o.r/2,o.y-o.r/2,o.r,o.r*1.8);});
      if(state.invuln<=0||Math.floor(state.tick/90)%2===0)heart(state.soul.x,state.soul.y);
      text("HARD MODE  •  DODGE!",320,225,17,"#ff6b6b","center");
      text("WAVE "+(state.turn+1)+"  •  "+(Math.max(0,(state.attackLength-state.attackTime)/1000)).toFixed(1)+"s",320,463,12,"#aaa","center");
    } else if(state.mode==="fight"){
      box(55,255,530,130);
      ctx.fillStyle="#333";ctx.fillRect(75,310,490,12);
      ctx.fillStyle="#f4d35e";ctx.fillRect(75+state.fightPos-5,292,10,48);
      ctx.fillStyle="#e84a5f";ctx.fillRect(315,285,10,62);
      text("PRESS OK NEAR THE CENTER",320,275,16,"#fff","center");
    } else if(state.mode==="dialogue"||state.mode==="intro"||state.mode==="result"){
      box(40,255,560,145);
      text(currentLine(),65,310,18);
      text("OK  •  CONTINUE",575,380,13,"#aaa","right");
    } else {
      box(40,255,560,145);
      if(state.mode==="menu"){
        menuNames.forEach((n,i)=>text((i===state.menu?"♥ ":"  ")+n,85+i*137,330,17,i===state.menu?"#ffd45e":"#fff"));
        text("ARROWS: SELECT     OK: CONFIRM     X: BACK",320,380,13,"#aaa","center");
      } else {
        let choices=state.mode==="act"?["Study stance","Kind word","Terrible joke"]:state.mode==="item"?["Star snack ("+state.items+" left)"]:["Spare","Flee"];
        choices.forEach((c,i)=>text((i===state.sub?"♥ ":"  ")+c,90,310+i*35,18,i===state.sub?"#ffd45e":"#fff"));
        text("OK: CHOOSE     X: BACK",575,380,13,"#aaa","right");
      }
    }
    // Status strip
    ctx.fillStyle="#000";ctx.fillRect(35,415,570,55);
    text("PLAYER",45,445,16);text("LV 19",145,445,16);
    text("HP",235,445,16);ctx.fillStyle="#7a2525";ctx.fillRect(275,429,120,18);
    ctx.fillStyle="#f3d34a";ctx.fillRect(275,429,120*state.hp/state.maxHp,18);
    text(state.hp+" / "+state.maxHp,410,445,16);
    ctx.restore();
    requestAnimationFrame(loop);
  }
  let prev=0;
  function loop(t){const dt=Math.min(40,t-prev||16.67);prev=t;update(dt);draw();}
  function keyDown(e){
    const k=e.key===" "?"Enter":e.key;
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," ","Enter","Escape"].includes(k))e.preventDefault();
    keys[k]=true;
    if(e.repeat)return;
    if(k==="ArrowLeft"||k==="ArrowRight"){
      if(state.mode==="menu")state.menu=(state.menu+(k==="ArrowRight"?1:3))%4;
      else if(["act","item","mercy"].includes(state.mode))state.sub=0;
    }
    if(k==="ArrowUp"||k==="ArrowDown"){
      if(["act","item","mercy"].includes(state.mode)){const max=state.mode==="act"?2:state.mode==="mercy"?1:0;state.sub=clamp(state.sub+(k==="ArrowDown"?1:-1),0,max);}
    }
    if(k==="Enter"||k==="z"||k==="Z")advance();
    if(k==="Escape"||k==="x"||k==="X")back();
  }
  function keyUp(e){keys[e.key]=false;}
  document.addEventListener("keydown",keyDown,{passive:false});
  document.addEventListener("keyup",keyUp);
  document.querySelectorAll("#mobile_controls [data-key]").forEach(btn=>{
    const code=Number(btn.dataset.key);
    const map={13:"Enter",88:"x",37:"ArrowLeft",38:"ArrowUp",39:"ArrowRight",40:"ArrowDown"};
    const k=map[code];
    const down=e=>{e.preventDefault();btn.classList.add("pressed");if(code===13||code===88)keyDown({key:k,repeat:false,preventDefault(){}});else{keys[k]=true;if(state.mode==="menu"&&(code===37||code===39)){state.menu=(state.menu+(code===39?1:3))%4;} if(["act","item","mercy"].includes(state.mode)&&(code===38||code===40))state.sub=clamp(state.sub+(code===40?1:-1),0,state.mode==="act"?2:state.mode==="mercy"?1:0);}};
    const up=e=>{e.preventDefault();btn.classList.remove("pressed");keys[k]=false;};
    btn.addEventListener("pointerdown",down);btn.addEventListener("pointerup",up);btn.addEventListener("pointercancel",up);btn.addEventListener("lostpointercapture",up);
  });
  const musicButton=document.getElementById("music_toggle");
  if(musicButton) musicButton.style.display="none"; // No original soundtrack or replacement audio is bundled.
  function resetGame(){state.mode="intro";state.menu=0;state.sub=0;state.hp=92;state.turn=0;state.acts=0;state.items=3;state.enemyHp=100;state.ending="";state.projectiles=[];state.musicStarted=false;if(state.musicTimer){clearInterval(state.musicTimer);state.musicTimer=null;}say(["* A quiet challenger blocks your path.","* Find a way through without losing your cool."],"menu");}
  state.enemyHp=100;
  say(["* A quiet challenger blocks your path.","* This is a test of patience, timing, and kindness."],"menu");
  requestAnimationFrame(loop);
})();