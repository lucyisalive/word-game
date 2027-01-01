"use strict";
const Greenhouse=(()=>{
  const $=id=>document.getElementById(id);
  const overlay=$("ghOverlay"),tabs=["Weather","Soil","Pet","Clinic"];
  let tab="Weather",busy=false,between=false,skip="",notice="",canLeave=false,anim=null;
  const isOpen=()=>overlay.classList.contains("show");
  const text=(id,value)=>{$(id).textContent=value;};
  const readout=(label,value,level)=>{
    const row=document.createElement("div"),name=document.createElement("span"),number=document.createElement("b");
    row.className="ghMeter";name.textContent=label;number.textContent=value;row.append(name,number);
    if(level!=null){
      const track=document.createElement("i"),bar=document.createElement("i");
      bar.style.width=Math.min(100,Math.max(0,level*100))+"%";
      if(level<0.25)bar.style.background="#fa9468";track.appendChild(bar);row.appendChild(track);
    }
    $("ghReadings").appendChild(row);
  };
  function button(label,fn,primary=false,disabled=false){
    const b=document.createElement("button");b.type="button";b.textContent=label;
    b.className=primary?"ghGo":"ghAlt";b.disabled=disabled||busy;
    b.addEventListener("click",fn);$("ghActions").appendChild(b);return b;
  }
  function option(action,label,id=null,primary=false){
    const cost=Habitat.quote(state,action,id);if(cost===null)return;
    const short=RunRules.available(state)<cost;
    return button(label+(cost?" · "+cost:""),()=>act(action,id,cost),primary,short);
  }
  function refresh(){
    if(!state?.session)return;
    const run=RunRules.info(state),h=Habitat.read(state),f=Habitat.forecast(state);
    text("strikeLabel","缺氧 "+run.strikes+"/3");
    $("strikeLabel").dataset.danger=String(run.strikes>=2);
    text("runCash",run.earned?"本关暂存 "+run.earned:"");
    text("weatherLabel",f.done?(f.done.hit?"风暴已过":"今日晴"):"沙尘 "+f.chance+"%");
    $("openWeather").classList.toggle("attention",f.due);
    $("openSoil").classList.toggle("attention",h.feed<=5||h.filter<=15);
    $("openBird").classList.toggle("attention",!!h.pet && Habitat.mood(h.pet)!=="happy");
    $("openClinic").hidden=!h.damage.length;
    text("openClinic","救治 "+h.damage.length);
    const bird=$("dodoPerch"),mood=Habitat.mood(h.pet);
    bird.hidden=!h.pet;
    const peck=h.pet?.lastPeck;
    const damaged=peck && h.damage.some(r=>r.id===peck && r.cause==="peck");
    if(h.pet && (bird.dataset.mood!==mood || bird.dataset.peck!==(damaged?peck:""))){
      bird.dataset.mood=mood;bird.dataset.peck=damaged?peck:"";
      bird.innerHTML=DodoArt.svg(mood,damaged && mood!=="happy"?"peck":"idle");
    }
    $("birdMess").hidden=!h.pet?.mess;
  }
  function parent(){
    const help=Habitat.emergency(state),run=RunRules.info(state),h=Habitat.read(state);
    $("ghAidSection").hidden=!help;
    if(help)text("ghAidReason","可用多多钱不足。家长可以免费"+({filter:"换一次滤芯",refill:"补一次肥",repair:"救治待收获的植物"})[help.action]+"。");
    text("ghLedger","缺氧 "+run.strikes+"/3 次 · 可用 "+RunRules.available(state)+" · 本关暂存 "+run.earned+
      (run.failed?" · 已损失 "+run.lost:"")+" · 待救治 "+h.damage.length+" 株");
  }
  function heading(title,detail,svg){
    text("ghHeading",title);text("ghText",detail);$("ghArt").innerHTML=svg;
  }
  function showWeather(f){
    const w=f.done;
    if(w){
      const title=w.hit?(w.protected?"电帘挡住了沙尘":"风暴过境"):"风暴转向了";
      const msg=w.hit?(w.protected?w.count+" 株植物全部安全。":w.lost+" 株植物被沙尘埋住了。救活后按原来的星级继续。"):
        (w.protected?"沙尘没有到达温室，已启动的电帘消耗了 12 多多钱。":"今天没有刮起沙尘暴，省下了 12 多多钱。");
      heading(title,msg,HabitatArt.shield(w.protected));
      readout("今日预报",w.chance+"%");readout("防护花费",w.protected?"12":"0");
      if(Habitat.read(state).damage.length)button("去救治",()=>select("Clinic"),true);
      button(between?"继续学习":"返回田地",close,!Habitat.read(state).damage.length);return;
    }
    heading("沙尘暴概率 "+f.chance+"%",f.due?
      "电帘能护住整片田，风暴转向也不退款。不开电帘，风暴一来，田里的植物会全部枯死。每株花 4 就能救活。":
      (state.session.doneCount<5?"今天完成 5 个词后决定是否开电帘。电帘 12 多多钱，风暴后救活一株要 4。":"当前没有需要保护的植物。等植物长出来再决定。"),HabitatArt.shield(false));
    readout("在田植物",f.ids.length+" 株");readout("若全被埋，救活共需",f.bill+" 多多钱");
    if(f.due){
      option("shield","建电帘穹顶",null,true);option("risk","不建，等风暴");
      if(RunRules.available(state)<12)notice=notice||"可用余额不足 12，多多钱够时才能建电帘。";
    }else button("返回田地",close,true);
  }
  function showSoil(h){
    const blocked=!h.feed||!h.filter;
    heading(blocked?"养分循环已停":"沤肥池",blocked?
      "植物正在枯萎。补足肥料、疏通滤芯后恢复生长，单词进度保留。":
      "每完成 1 个词，用 1 份养分和 1 格滤芯。养分剩 5 份时，花 8 补 30 份。滤芯剩 15 格时，花 8 加 90 格，堵住再修要 12。",HabitatArt.tank(!blocked));
    readout("养分",h.feed+" 份",h.feed/30);readout("循环滤芯",h.filter+" 格",h.filter/90);
    option("refill","补 30 份肥料",null,true);option("filter",h.filter?"预换滤芯":"疏通并换芯",null,true);
    if(h.feed>5 && h.filter>15)button("返回田地",close,true);
  }
  function showPet(p,action){
    if(!p){
      heading("领养多多鸟","它只陪你玩，不会帮你赚钱。每练完 15 个词，要喂它、清理便便。它想要抱抱和亲亲，没哄好会啄伤一株植物。",DodoArt.svg());
      readout("喂食 / 清理一堆","5 / 3");readout("修复啄伤","6 / 株");option("adopt","领养",null,true);
      if(RunRules.available(state)<60)notice=notice||"攒够 60 多多钱再来吧。";
      return;
    }
    const mood=Habitat.mood(p),needs=[p.hug?"抱抱":"",p.kiss?"亲亲":"",p.hungry?"喂食":"",p.mess?"清理鸟粪":""].filter(Boolean);
    heading(({happy:"多多鸟很开心",hungry:"肚子咕咕叫",lonely:"多多鸟想你了",grumpy:"多多鸟生气了"})[mood],
      needs.length?"它正在等你"+needs.join("、")+"。下次检查时还不开心，就会啄伤一株植物。":"下次检查前记得来看看。抱抱和亲亲都免费。",DodoArt.svg(mood,action));
    readout("下次心情检查","再完成 "+(15-p.age%15)+" 个词");
    readout("鸟粪",p.mess+" 堆");
    const pecks=Habitat.read(state).damage.filter(r=>r.cause==="peck");
    if(pecks.length)readout("被它啄伤的植物",pecks.length+" 株待救治");
    option("hug",p.hug?"想要抱抱":"抱抱",null,p.hug);option("kiss",p.kiss?"想要亲亲":"亲亲",null,p.kiss);
    if(p.hungry)option("feed","喂食",null,true);else button("已吃饱",()=>{},false,true);
    if(p.mess)option("clean","清理",null,true);else button("已清理",()=>{},false,true);
  }
  function showClinic(h){
    const waiting=pendingHarvest()?.wordId,sorted=h.damage.slice().sort((a,b)=>Number(b.id===waiting)-Number(a.id===waiting));
    if(!h.feed||!h.filter){showSoil(h);return;}
    if(!sorted.length){
      heading("植物状态正常","没有需要修复的植物。",HabitatArt.tank(true));button(waiting?"回去收获":"返回田地",close,true);return;
    }
    const storms=sorted.filter(row=>row.cause==="storm").length;
    heading(sorted.length+" 株等待救治","救治只修复植物，学习星级和收获结果不变。",HabitatArt.tank(true));
    readout("风暴枯死 · 每株 4",storms+" 株");readout("多多鸟啄伤 · 每株 6",sorted.length-storms+" 株");
    if(sorted.length>1)option("all","全部救治",null,true);
    for(const row of sorted){
      const idx=state.session.plan.indexOf(row.id);
      const label=row.id===waiting?"救治待收作物":idx<0?"救治 "+(state.wordBank[row.id]?.meaning||"往日作物"):"救治 "+(idx+1)+" 号盆";
      option("repair",label,row.id,row.id===waiting||sorted.length===1);
    }
  }
  function render(action="idle"){
    if(!isOpen())return;
    const h=Habitat.read(state),f=Habitat.forecast(state),forced=between && f.due && !canLeave;
    if(forced)tab="Weather";
    for(const key of tabs){
      $("gh"+key).setAttribute("aria-pressed",String(tab===key));$("gh"+key).disabled=busy || (forced && key!=="Weather");
    }
    text("ghMoney","可用 "+RunRules.available(state)+" 多多钱");
    $("ghClose").disabled=busy||forced;
    $("ghReadings").innerHTML="";$("ghActions").innerHTML="";
    if(tab==="Weather")showWeather(f);
    if(tab==="Soil")showSoil(h);
    if(tab==="Pet")showPet(h.pet,action);
    if(tab==="Clinic")showClinic(h);
    const help=Habitat.emergency(state);
    if(help && (tab==="Clinic"||tab==="Soil"))button("余额不足，请家长支援",()=>{
      between=false;overlay.classList.remove("show");el.app.inert=false;autoPaused=false;openParentSettings();
    });
    if(!notice && (tab==="Soil" || tab==="Clinic" || tab==="Pet")){
      const short=Array.from($("ghActions").children).some(b=>b.disabled && b.textContent.includes(" · "));
      if(short && !busy)notice=help && tab!=="Pet"?"多多钱不足，家长可以帮忙。":"可用多多钱不足。";
    }
    const entered=RunRules.info(state).earned;
    text("ghFeedback",busy?"正在保存…":notice||(entered?"本关的 "+entered+" 多多钱过关后可用。":""));
    if(action!=="idle" && tab==="Pet"){
      clearTimeout(anim);anim=setTimeout(()=>{if(isOpen()&&tab==="Pet"&&!busy)render();},1250);
    }
  }
  function select(next){if(busy)return;notice="";tab=next;render();}
  function open(next,interrupt=false){
    if(!gameInitialized || farmBusy || dayCheckPromise || shopOpening || shopClosing || seedModalOpen() ||
       el.parentOverlay.classList.contains("show") || isOutOfOxygen())return;
    if(dayNeedsUpdate()){checkDailySession();return;}
    if(!interrupt && !awaitingHarvest && el.answerInput.disabled && !isPaused &&
       el.startScreen.style.display!=="flex" && el.doneScreen.style.display!=="flex")return;
    pauseForModal();if(isOutOfOxygen())return;
    between=interrupt;canLeave=false;overlay.classList.add("show");el.app.inert=true;select(next);
    $("gh"+tab).focus();
  }
  function key(){return state.session.date+"-"+state.session.doneCount;}
  function checkWeather(){
    if(!Habitat.forecast(state).due || skip===key() || isOpen())return false;
    open("Weather",true);return isOpen();
  }
  function close(){
    if(!isOpen()||busy||$("ghClose").disabled)return;
    const onward=between;between=false;overlay.classList.remove("show");el.app.inert=false;clearTimeout(anim);
    if(dayNeedsUpdate()){checkDailySession();return;}
    if(!state.session.current && pendingHarvest() && !onward){armHarvest(pendingHarvest().wordId);return;}
    if(onward && !state.session.current){if(canLeave)skip=key();goNextOrFinish();return;}
    resumeFromModal();
  }
  async function act(action,id,cost,aid=false){
    if(busy || dayCheckPromise || farmBusy)return;
    if(dayNeedsUpdate()){if(isOpen()){canLeave=true;render();close();}else checkDailySession();return;}
    const cmd={type:"habitat",action,id,cost,aid,date:state.session.date};
    if(action==="risk" || action==="shield")cmd.roll=Math.floor(Math.random()*100)+1;
    busy=true;farmBusy=true;render();let result;
    try{result=await farmCommand(cmd);}catch{result={ok:false,message:"未能确认保存，请先检查同步。"};}
    busy=false;farmBusy=false;
    if(!result.ok)canLeave=true;
    notice=result.message||"请先核对家庭同步。";
    if(result.ok && (action==="shield"||action==="risk")){
      notice=""; // 结算区已写明风暴结果。
      const fx=$("ghWeatherFX"),w=Habitat.read(state).weather;
      if(w?.hit){fx.className=w.protected?"ghDeflect":"ghDust";setTimeout(()=>fx.className="",2400);}
    }
    refreshHeaderStats();renderFarmStrip();render(action);
    if(aid){
      parent();text("ghAidResult",notice);
      if(!state.session.current && pendingHarvest())armHarvest(pendingHarvest().wordId);
    }
  }
  function remote(){
    if(!isOpen())return;
    between=false;canLeave=true;notice="温室已更新。";render();
  }
  for(const name of tabs)$("gh"+name).addEventListener("click",()=>select(name));
  for(const [id,name] of Object.entries({openWeather:"Weather",openSoil:"Soil",openBird:"Pet",openClinic:"Clinic",dodoPerch:"Pet",birdMess:"Pet"})){
    $(id).addEventListener("click",()=>open(name));
  }
  $("ghClose").addEventListener("click",close);
  $("ghParentAid").addEventListener("click",()=>{
    const help=Habitat.emergency(state);
    if(!help || !confirm("家长确认免费支援这一次？不会发放多多钱。"))return;
    return act(help.action,help.id,Habitat.quote(state,help.action,help.id),true);
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&isOpen())close();});
  return {open,refresh,close,isOpen,checkWeather,parent,remote};
})();
