"use strict";
/* ============================================================================
   ui.js —— 渲染、事件、流程串联
   ============================================================================ */

const el = {};
let gameInitialized=false,dayCheckPromise=null;
["app", "planetName", "statsBar", "doneCountLabel", "totalCountLabel", "pendingCountLabel", "oxygenRow", "oxygenLabel", "oxygenText", "oxygenTank", "coinCountLabel", "headerBtns", "pauseBtn", "gearBtn", "lowBankBanner", "layout", "stage", "world3d", "gradeLayer", "viewBtns", "journalBtn", "centerArea", "roundLabel", "meaningBadge", "tileRow", "inputRow", "answerInput", "replayBtn", "submitBtn", "hintText", "coinBurstZone", "starToastEl", "miniCheckEl", "growthBanner", "startScreen", "startBtn", "summaryScreen", "summaryBody", "closeSummaryBtn", "doneScreen", "extendBtn", "gameOverOverlay", "gameOverStats", "restartRunBtn", "askParentOxygenBtn", "oxygenAlertHalo", "confettiCanvas", "sidebar", "closeJournalBtn", "errorEmpty", "errorList", "bankSummary", "parentOverlay", "closeParentBtn", "familySyncStatus", "familyCodeInput", "connectFamilyBtn", "syncNowBtn", "parentOxygenSection", "parentOxygenBtn", "exportProgressBtn", "importText", "previewImportBtn", "importPreview", "customRows", "addRowBtn", "addCustomBtn", "wordTable", "wordTableBody", "ltmEmpty", "ltmList", "resetTodayBtn", "resetAllBtn"].forEach(id => { el[id] = document.getElementById(id); });

function setAnswerDisabled(disabled){
  el.answerInput.disabled=disabled;
  document.getElementById("replayBtn").disabled=disabled;
  const button=document.getElementById("submitBtn");
  button.disabled=disabled && !awaitingHarvest;
  button.textContent=awaitingHarvest?"收获":"提交 ↵";
}

/* ============================================================================
   计时
   ============================================================================ */
let timerHandle=null,timerStartedAt=null,timerTask=null,lastTimerSave=0;
function checkpointOxygen(){
  if(timerStartedAt===null || !timerTask || state?.session?.current!==timerTask)return;
  const now=Date.now();
  timerTask.oxygenRemainingMs=Math.max(0,timerTask.oxygenRemainingMs-Math.max(0,now-timerStartedAt));
  timerTask.oxygenDraft=el.answerInput.value;
  timerStartedAt=now;
  // 切后台、点提交和定时器都可能最先发现耗尽。每一罐只记录一次。
  if(timerTask.oxygenRemainingMs===0 && !dayNeedsUpdate())RunRules.timeout(state);
}
function clearTimer(){
  checkpointOxygen();
  if(timerHandle!==null)clearInterval(timerHandle);
  timerHandle=null;timerStartedAt=null;timerTask=null;
}
function startTimer(){
  clearTimer();
  const t=ensureQuestionOxygen(state.session.current);
  if(!t || isOutOfOxygen()){if(t)handleTimeout();return;}
  RunRules.start(state);
  timerTask=t;timerStartedAt=Date.now();lastTimerSave=Date.now();
  timerHandle=setInterval(()=>{
    if(state.session.current!==t){clearTimer();return;}
    checkpointOxygen();renderOxygen();
    if(t.oxygenRemainingMs<=0){clearTimer();handleTimeout();return;}
    if(Date.now()-lastTimerSave>=5000){lastTimerSave=Date.now();saveState();}
  },100);
}
window.WordGameOxygenClock={checkpoint:checkpointOxygen};
let questionAudioId=0,questionAudioPending=false;
function playQuestionAudio(){
  clearTimer();
  const task=state.session.current,stamp=++questionAudioId,day=state.session.date,round=task.roundIndex;
  questionAudioPending=true;
  const ready=()=>{
    if(stamp!==questionAudioId)return;
    questionAudioPending=false;
    // 农场交易会换成已保存的对象，同一题的朗读仍然有效。
    const now=state.session.current;
    if(!now || state.session.date!==day || now.wordId!==task.wordId || now.type!==task.type ||
       now.roundIndex!==round || isPaused || el.answerInput.disabled || document.hidden || el.parentOverlay.classList.contains("show") || seedModalOpen())return;
    startTimer();
  };
  try{speak(state.wordBank[task.wordId].word,ready);}catch(e){ready();}
}
let isPaused=false,pausedLabelBackup="",pausedHintBackup="",autoPaused=false;
function pauseGame(persist=true){
  if(isPaused || !state.session?.current || el.answerInput.disabled)return;
  if(persist)state.session.current.oxygenDraft=el.answerInput.value;
  clearTimer();
  if(persist && isOutOfOxygen() && !dayNeedsUpdate()){saveState();showGameOver();return;}
  isPaused=true;setAnswerDisabled(true);
  el.pauseBtn.textContent="▶";el.pauseBtn.title="继续计时";
  pausedLabelBackup=el.roundLabel.textContent;pausedHintBackup=el.hintText.textContent;
  el.roundLabel.textContent="⏸ 已暂停";el.hintText.textContent="点右上角 ▶ 继续，氧气已停表";
  renderOxygen();if(persist)saveState();
}
function resumeGame(){
  if(dayNeedsUpdate()){checkDailySession();return;}
  if(!isPaused || dayCheckPromise || shopOpening || shopClosing || seedModalOpen())return;
  if(isOutOfOxygen()){showGameOver();return;}
  isPaused=false;el.pauseBtn.textContent="Ⅱ";el.pauseBtn.title="暂停计时";
  el.roundLabel.textContent=pausedLabelBackup;el.hintText.textContent=pausedHintBackup;
  setAnswerDisabled(false);el.answerInput.focus();if(!questionAudioPending)startTimer();
}
el.pauseBtn.addEventListener("click",()=>{isPaused?resumeGame():pauseGame();});
function pauseForModal(){
  if(isPaused || !state.session?.current || el.answerInput.disabled)return;
  autoPaused=true;pauseGame();
}
function resumeFromModal(){
  if(!autoPaused)return;
  autoPaused=false;
  if(isPaused && !document.hidden)resumeGame();
}
function pauseForBackground(){
  autoPaused=false;pauseGame();
}
function dayNeedsUpdate(){return !!state && (!state.session || state.session.date<todayStr());}
function checkDailySession({wake=false}={}){
  if(!gameInitialized || document.hidden)return Promise.resolve(false);
  if(dayCheckPromise)return dayCheckPromise;
  if(!wake && !dayNeedsUpdate())return Promise.resolve(false);
  if(seedModalOpen()){stopShopForBackground();if(shopOpening || shopClosing || farmBusy)return Promise.resolve(false);}
  const oldSession=state.session,wasOld=dayNeedsUpdate();
  pauseForBackground();clearTimer();
  dayCheckPromise=(async()=>{
    if(typeof CloudSync!=="undefined")await CloudSync.prepareToday({reconnect:wake});
    if(dayNeedsUpdate())ensureTodaySession();
    const changed=oldSession!==state.session || wasOld;
    if(changed)refreshFromFamilyCloud();
    return changed;
  })().catch(error=>{
    console.error("自动准备今日任务失败：",error);
    el.hintText.textContent="今日任务暂未准备完成，学习记录仍在本机，请联网后重新打开。";
    return false;
  }).finally(()=>{dayCheckPromise=null;});
  return dayCheckPromise;
}
document.addEventListener("visibilitychange",()=>{if(document.hidden){pauseForBackground();stopShopForBackground();}else checkDailySession({wake:true});});
if(typeof window.addEventListener==="function"){
  window.addEventListener("blur",()=>{pauseForBackground();stopShopForBackground();});
  window.addEventListener("pagehide",()=>{
    // 暂停时已经保存了正在输入的答案。只补传未提交的改动，空闲退出不再制造新进度。
    pauseForBackground();stopShopForBackground();
    if(typeof CloudSync!=="undefined")return CloudSync.flushOnExit();
  });
  window.addEventListener("focus",()=>checkDailySession({wake:true}));
  window.addEventListener("pageshow",()=>checkDailySession({wake:true}));
}
setInterval(()=>{if(!document.hidden && dayNeedsUpdate())checkDailySession();},15000);

/* ============================================================================
   顶部状态 / 氧气 / 农场缩略带
   ============================================================================ */

function refreshHeaderStats(){
  const s = state.session;
  el.doneCountLabel.textContent = s ? s.doneCount : 0;
  el.totalCountLabel.textContent = s ? s.totalWords : 0;
  el.pendingCountLabel.textContent = s ? s.pendingRecheck.length : 0;
  el.lowBankBanner.style.display = (s && s.totalWords < CONFIG.lowBankWarnAt) ? "block" : "none";
  el.coinCountLabel.textContent = state.base.coins;
  if(el.gameOverOverlay.style.display==="flex")renderOxygenOffer();
  Greenhouse.refresh();
}

function renderOxygen(){
  const t=ensureQuestionOxygen(state.session?.current);
  const left=t?t.oxygenRemainingMs:0,ratio=t?left/t.oxygenDurationMs:1;
  el.oxygenText.textContent=t?Math.ceil(left/1000)+"秒":"待答题";
  el.oxygenTank.style.setProperty("--oxygen-left",(ratio*100)+"%");
  el.oxygenRow.classList.toggle("low",!!t && left>0 && left<=CONFIG.oxygenLowSeconds*1000);
  el.oxygenRow.classList.toggle("empty",!!t && left<=0);
  el.oxygenTank.setAttribute("role","progressbar");
  el.oxygenTank.setAttribute("aria-label","本题剩余氧气时间");
  el.oxygenTank.setAttribute("aria-valuemin","0");
  el.oxygenTank.setAttribute("aria-valuemax",t?Math.ceil(t.oxygenDurationMs/1000):0);
  el.oxygenTank.setAttribute("aria-valuenow",Math.ceil(left/1000));
}

/* 田地读取星级和本轮收获记录。动画仅作用于刚刚答对的那个词。 */
function renderFarmStrip(anim){
  if(!World.isReady()) return;
  const s=state.session;
  const statuses=s.plan.map(id=>plotStatusFor(id));
  const growId=anim && (anim.grow!=null?anim.grow:anim.sprout);
  const growIdx=growId!=null?s.plan.indexOf(growId):-1;
  if(World.setWords)World.setWords(s.plan.map(id=>{const planting=state.farm?.plants?.[id];return {meaning:state.wordBank[id]?.meaning||"",issue:Habitat.issue(state,id),seedId:planting && !planting.harvested?planting.seed.id:null};}));
  World.syncPlots(statuses,{animatedIndex:growIdx});
  if(growIdx>=0)World.grow(growIdx,statuses[growIdx]);
  const curId=s.current?s.current.wordId:null;
  World.focusPlot(curId!=null?s.plan.indexOf(curId):-1,s.plan.length);
  if(World.forceRender)World.forceRender();
}

/* 🎨 时段：3D 光照 + 画面色调 + 环境音，三样一起切。
   氛围不是单一手段做出来的，是这三层叠出来的。 */
function applyTimeOfDay(key){
  World.setTime(key);
  el.stage.className = el.stage.className.replace(/\bt-\w+\b/g, "").trim();
  el.stage.classList.add("t-" + key);
  try{ setAmbienceNight(key === "night"); }catch(e){}
}

/* 视角按钮 */
if(el.viewBtns){
  el.viewBtns.addEventListener("click", e => {
    const v = e.target.dataset.view;
    if(v) World.setView(v);
  });
}

function pulse(node){
  node.classList.remove("pulse");
  void node.offsetWidth;
  node.classList.add("pulse");
}

/* ============================================================================
   题目渲染
   ============================================================================ */

function renderTiles(groups, revealAll, wrongSet){
  el.tileRow.innerHTML = "";
  let charIndex = 0;
  groups.forEach(g=>{
    const gEl = document.createElement("div");
    gEl.className = "tile-group";
    for(const ch of g.chunk){
      const t = document.createElement("div");
      const isHidden = !revealAll && g.hidden;
      const isWrong = revealAll && wrongSet && wrongSet.has(charIndex);
      t.className = "tile " + (isWrong ? "revealWrong" : revealAll ? "reveal" : (isHidden ? "blank" : "filled"));
      t.textContent = isHidden ? "" : ch;
      gEl.appendChild(t);
      charIndex++;
    }
    el.tileRow.appendChild(gEl);
  });
}

function clearSentenceHint(){
  const tag=document.getElementById("sentenceTag"),hint=document.getElementById("sentenceFormatHint"),area=document.getElementById("promptArea");
  if(tag)tag.hidden=true;
  if(hint){hint.hidden=true;hint.textContent="";}
  if(area)area.dataset.sentence="false";
  el.stage.dataset.sentence="false";
}
function renderSentenceHint(info,partial){
  if(!info)return;
  const tag=document.getElementById("sentenceTag"),hint=document.getElementById("sentenceFormatHint"),area=document.getElementById("promptArea");
  if(!tag || !hint || !area)return; // 兼容浏览器短暂保留旧版页面结构。
  tag.hidden=false;hint.hidden=false;hint.textContent=partial?"本轮只填缺少的部分":info.format;
  area.dataset.sentence="true";
  el.stage.dataset.sentence="true";
}
function hideAllOverlays(){
  clearSentenceHint();
  el.startScreen.style.display = "none";
  el.summaryScreen.style.display = "none";
  el.doneScreen.style.display = "none";

  el.gameOverOverlay.style.display = "none";
  el.stage.classList.remove("oxygenEmpty");
  if(isPaused){
    isPaused = false;
    el.pauseBtn.textContent = "⏸";
    el.pauseBtn.title = "暂停计时";
  }
  el.pauseBtn.disabled = true;
}

function renderRound(fromCloud=false){
  const s = state.session;
  const task = s.current;
  const word = state.wordBank[task.wordId];
  if(!practiceEnabled(word)){
    // 已留档的原句与不存在的词不再出题 —— 别为一个坏词把整页搞崩，跳过就是
    console.warn("跳过一个找不到的单词任务：", task);
    s.current = null;
    saveState();
    const next = pickNextTask(s);
    if(next) startTask(next); else finishOrRest();
    return;
  }
  const partial = isPartialRound(task);
  const sentence=sentenceInfoFor(word);
  hideAllOverlays();
  el.roundLabel.textContent = sentence?roundLabelFor(task).replace(/整词/g,"整句"):roundLabelFor(task);
  el.meaningBadge.textContent = word.meaning;
  renderSentenceHint(sentence,partial);
  renderTiles(tileGroupsFor(task, false), false);
  setAnswerDisabled(false);
  const oxygen=ensureQuestionOxygen(task);
  el.answerInput.value=oxygen.oxygenDraft||"";
  el.answerInput.placeholder = partial ? "输入缺少的字母" : sentence?"输入完整句子":"输入完整单词";
  el.hintText.textContent = partial
    ? "✏️ 只输入缺少的字母（注意大小写）　|　Enter 提交　|　留空 Enter 重听"
    : sentence?"✏️ 请输入完整句子，注意上方的大小写和标点提示　|　Enter 提交　|　留空 Enter 重听":"✏️ 这一关请输入完整单词（注意大小写）　|　Enter 提交　|　留空 Enter 重听";
  el.answerInput.focus();
  el.pauseBtn.disabled = false;
  refreshHeaderStats();
  renderOxygen();
  renderFarmStrip();
  if(isOutOfOxygen()){showGameOver();return;}
  if(fromCloud || document.hidden || (el.parentOverlay.classList.contains("show") || seedModalOpen())){pauseGame(!fromCloud);}
  else{playQuestionAudio();}
}

function startTask(task){
  RunRules.start(state);
  state.session.started=true;
  task.roundIndex = 0;
  task.wrongStreak = 0;
  // 这一遍有没有出过错（任何一轮）—— 用来判断能不能走「零失误直达掌握」
  task.hadMistake = false;
  state.session.current = task;
  saveState();
  renderRound();
}

// 缺肥或断网时允许先做余下的题。暂缓只在本页生效，待领金额和骰面始终保存在原记录中。
const postponedHarvests=new Set();
function hasMoreTasks(){
  const s=state.session;
  return !!(s.learnQueue.length || s.pendingRecheck.length || s.ltmQueue.length);
}
function postponeHarvest(key){
  if(!awaitingHarvest || harvestRewardKey!==key || farmBusy || seedModalOpen() || state.session.current || !hasMoreTasks())return;
  if(dayNeedsUpdate()){checkDailySession();return;}
  postponedHarvests.add(key);awaitingHarvest=false;harvestRewardKey=null;
  el.growthBanner.style.display="none";setAnswerDisabled(true);
  goNextOrFinish();
}
function goNextOrFinish(){
  if(Greenhouse.isOpen())return;
  const reward=(state.harvestRewards||[]).find(r=>!r.claimed && !postponedHarvests.has(r.key));
  if(reward){armHarvest(reward.wordId);return;}
  state.session.current = null;
  saveState();
  renderSidebar();
  renderFarmStrip();
  if(Greenhouse.checkWeather())return;
  const next = pickNextTask(state.session);
  if(next) startTask(next);
  else if(pendingHarvest())armHarvest(pendingHarvest().wordId);
  else finishOrRest();
}

/* ============================================================================
   答题判定
   ============================================================================ */

function revealFullWord(wrongVal, callback, snapshot){
  const task = snapshot || state.session.current;
  const word = state.wordBank[task.wordId];
  const expected = expectedAnswerFor(task);
  const offset = expectedOffsetFor(task);
  const wrongSet = new Set();
  const typed = (wrongVal || "");
  for(let i=0;i<expected.length;i++){
    if(typed[i] !== expected[i]) wrongSet.add(offset + i);
  }
  setAnswerDisabled(true);
  el.roundLabel.textContent = "正确答案是：";
  renderTiles([{chunk:word.word, hidden:false}], true, wrongSet);
  speak(word.word);
  // 错得越多看得越久，一个字母的手滑不该跟整个瞎猜占用一样长的屏幕时间
  setTimeout(callback, Math.max(1, wrongSet.size) * 2000);
}

function showToast(text){
  el.starToastEl.textContent = text;
  el.starToastEl.classList.remove("show");
  void el.starToastEl.offsetWidth;
  el.starToastEl.classList.add("show");
}

function playMiniCheck(){
  const stageRect = el.stage.getBoundingClientRect();
  const tilesRect = el.tileRow.getBoundingClientRect();
  el.miniCheckEl.style.left = (tilesRect.right - stageRect.left + 36) + "px";
  el.miniCheckEl.style.top = (tilesRect.top + tilesRect.height / 2 - stageRect.top) + "px";
  el.miniCheckEl.classList.remove("show");
  void el.miniCheckEl.offsetWidth;
  el.miniCheckEl.classList.add("show");
  el.tileRow.querySelectorAll(".tile-group").forEach(g=>{
    g.classList.remove("pulse"); void g.offsetWidth; g.classList.add("pulse");
  });
}

function requeueCurrentTask(){ returnCurrentToQueue(); saveState(); }

function correctCoinAmount(){return CONFIG.coinPerCorrect;}
function showCoinFeedback(amount, text){
  refreshHeaderStats();pulse(el.coinCountLabel);spawnCoinBurst();
  showToast(`🪙 +${amount} ${text || "答对了！"}`);
}

function submitAnswer(rawVal,isTimeout){
  if(dayNeedsUpdate()){checkDailySession();return;}
  if(dayCheckPromise)return;
  const s=state.session,t=s.current;
  if(!t || el.answerInput.disabled) return;
  RunRules.start(state);
  // 按实际提交时刻结算剩余时间，不能踩在最后一次计时回调前绕过缺氧。
  clearTimer();
  if(isTimeout || isOutOfOxygen()){handleTimeout();return;}
  const val=String(rawVal || "").trim();
  if(!val){playQuestionAudio();return;}
  el.answerInput.value="";t.oxygenDraft="";setAnswerDisabled(true);
  const expected=expectedAnswerFor(t),offset=expectedOffsetFor(t);
  const later=(fn,ms)=>setTimeout(()=>{if(state.session===s) fn();},ms);
  if(val===expected){
    const w=state.wordBank[t.wordId];
    t.wrongStreak=0;
    let growth=null,amount=0;
    if(t.type==="test") growth=completeFirstTestPass(t.wordId);
    if(!growth || !growth.grew){amount=correctCoinAmount();RunRules.credit(state,amount);}
    if(t.type==="learn" && t.roundIndex<totalRoundsFor(t)-1){
      t.roundIndex++;saveState();
      playCorrectSound();playMiniCheck();showCoinFeedback(amount);
      later(renderRound,650);return;
    }
    if(t.type==="learn") completeLearnPass(t.wordId);
    else if(t.type==="ltm") completeLtmPass(t.wordId);
    else if(!growth || !growth.grew) completeRecheckPass(t.wordId);
    s.current=null;RunRules.finish(state);saveState();clearSentenceHint();
    playCorrectSound();playMiniCheck();refreshHeaderStats();renderSidebar();
    if(growth && growth.grew){
      renderFarmStrip({grow:t.wordId});
      if(growth.progress===3){
        armHarvest(t.wordId);
      }else armGrowth(growth.progress===1?"sown":"sprout");
    }else{
      renderFarmStrip();
      showCoinFeedback(amount,t.type==="learn"?"练好了，稍后再试一次":t.type==="ltm"?"抽查通过":"今天练好了");
      later(goNextOrFinish,1100);
    }
    return;
  }
  const revealTask={...t},originalType=t.type;
  t.wrongStreak=(t.wrongStreak || 0)+1;t.hadMistake=true;
  recordWrong(t.wordId,t.wrongStreak,val,expected,offset);
  const w=state.wordBank[t.wordId],failed=t.wrongStreak>=CONFIG.wrongStreakLimit;
  if(originalType==="ltm") completeLtmFail(t.wordId);
  if(failed){completeLearnFail(t.wordId);s.current=null;RunRules.finish(state);}
  else if(originalType==="test" || originalType==="ltm"){
    w.taughtDate=todayStr();
    s.current={wordId:t.wordId,type:"learn",roundIndex:0,hadMistake:true,
      wrongStreak:(w.syllables || []).length>1?0:t.wrongStreak};
  }
  resetQuestionOxygen(s.current);saveState();renderFarmStrip();renderSidebar();
  playWrongSound();renderOxygen();
  revealFullWord(val,()=>{
    if(state.session!==s) return;
    if(failed) goNextOrFinish();else renderRound();
  },revealTask);
}
function handleTimeout(){
  const t=state.session?.current;
  if(!t)return;
  if(dayNeedsUpdate()){checkDailySession();return;}
  clearTimer();ensureQuestionOxygen(t);t.oxygenRemainingMs=0;t.oxygenDraft=el.answerInput.value;
  RunRules.timeout(state);
  saveState();showGameOver(true);
}

let awaitingHarvest=false,harvestRewardKey=null;
let growthBannerStamp=0;
function playGrowSound(big){
  const now=getAudioCtx().currentTime,seq=big?[392,523.25,659.25,783.99]:[330,415.3,523.25];
  seq.forEach((f,i)=>playTone(f,now+i*0.09,0.2,"triangle",0.17));
}
function armGrowth(stage){
  const s=state.session;clearTimer();setAnswerDisabled(true);
  const sown=stage==="sown";
  el.roundLabel.textContent=sown?"🌰 播种了！":"🌱 长出小苗了！";
  el.hintText.textContent="下个练习日，再独立试一次";
  el.growthBanner.className="harvest";
  el.growthBanner.textContent=sown?"🌰 播种了！下次练习再测":"🌱 长出小苗了！";
  el.growthBanner.style.display="block";const stamp=++growthBannerStamp;
  playGrowSound(!sown);
  setTimeout(()=>{if(state.session!==s) return;if(stamp===growthBannerStamp) el.growthBanner.style.display="none";goNextOrFinish();},1800);
}
function armHarvest(wordId){
  const reward=(state.harvestRewards || []).find(r=>r.wordId===wordId && !r.claimed);
  if(!reward){goNextOrFinish();return;}
  awaitingHarvest=true;harvestRewardKey=reward.key;clearTimer();hideAllOverlays();
  setAnswerDisabled(true);el.roundLabel.textContent="🌾 成熟了！";
  el.meaningBadge.textContent=state.wordBank[wordId]?.meaning||"作物成熟";
  el.tileRow.innerHTML="";el.answerInput.value="";
  if(World.isReady())World.focusPlot(state.session.plan.indexOf(wordId),state.session.plan.length);
  el.hintText.textContent="点击收获，或按 Enter";
  el.growthBanner.className="harvest";el.growthBanner.innerHTML="";
  const label=document.createElement("span");label.textContent="🌾 成熟了！ ";
  const button=document.createElement("button");button.className="marioBtn small";
  const issue=Habitat.issue(state,wordId);
  if(issue){label.textContent="收获前需要救治 ";el.hintText.textContent="打开温室救治，成熟和收益都会保留。";}
  button.textContent=issue?"去救治":reward.seed?`收获${reward.seed.name} · 掷骰子`:`收获 +${reward.coins} 多多钱`;button.addEventListener("click",collectHarvest);
  el.growthBanner.append(label,button);
  if((issue || reward.seed) && hasMoreTasks()){
    const later=document.createElement("button");later.className="marioBtn small ghLater";
    later.textContent="稍后收，先答题";later.addEventListener("click",()=>postponeHarvest(reward.key));
    el.growthBanner.append(later);
  }
  el.growthBanner.style.display="block";growthBannerStamp++;
}
function spawnCoinBurst(){
  const zone=el.coinBurstZone;
  for(let i=0;i<5;i++){
    const coin=document.createElement("div");coin.className="burstCoin";
    coin.style.setProperty("--bx",Math.round(Math.random()*140-70)+"px");coin.style.animationDelay=(i*80)+"ms";
    zone.appendChild(coin);setTimeout(()=>coin.remove(),1300);
  }
  playCoinJingle(5);
}
function collectHarvest(){
  if(!awaitingHarvest) return;
  const pending=(state.harvestRewards||[]).find(reward=>reward.key===harvestRewardKey && !reward.claimed);
  if(pending && Habitat.issue(state,pending.wordId)){Greenhouse.open("Clinic");return;}
  if(pending?.seed){collectSeedHarvest(pending);return;}
  awaitingHarvest=false;setAnswerDisabled(true);const amount=claimHarvest(harvestRewardKey);harvestRewardKey=null;
  el.growthBanner.style.display="none";
  if(amount) showCoinFeedback(amount,"收获到账！");
  renderFarmStrip();const s=state.session;
  setTimeout(()=>{if(state.session===s) goNextOrFinish();},1000);
}


function playOxygenAlert(){
  try{
    const now=getAudioCtx().currentTime;
    for(let i=0;i<4;i++)playTone(i%2?620:520,now+i*0.25,0.13,"sine",0.12);
  }catch(e){console.warn("氧气提示音暂不可用",e);}
}
function renderOxygenOffer(){
  const {strikes,failed,lost,earned}=RunRules.info(state),available=RunRules.available(state);
  const canBuy=available>=CONFIG.oxygenCanCost;
  document.getElementById("oxygenTitle").textContent=failed?"第三次缺氧，队员阵亡":"氧气耗尽，暂停作业";
  document.getElementById("oxygenDetails").textContent=failed
    ?"本关损失 "+lost+" 多多钱。存款、植物和学习进度都保留。"
    :strikes?"本关缺氧 "+strikes+"/3 次。第三次将失去本关收入。":"本次缺氧发生在升级前，不计入新关卡。";
  el.gameOverStats.textContent=failed?"免费救援后，保留已输入的内容，从这道题重新出发。"
    :"可用 "+available+" 多多钱，本关暂存 "+earned+"。"+(canBuy?"补氧后继续这一题。":"请家长确认补氧。");
  el.restartRunBtn.textContent=failed?"免费救援，继续本题":"买氧气罐（"+CONFIG.oxygenCanCost+" 多多钱）";
  el.restartRunBtn.disabled=!failed && !canBuy;
  el.askParentOxygenBtn.style.display=failed || canBuy?"none":"";
}
function showGameOver(sound=false){
  clearTimer();hideAllOverlays();setAnswerDisabled(true);
  el.stage.classList.add("oxygenEmpty");
  el.gameOverOverlay.style.display="flex";refreshHeaderStats();renderOxygen();renderParentOxygen();
  if(sound)playOxygenAlert();
}
function continueWithOxygen(){
  isPaused=false;autoPaused=false;
  el.stage.classList.remove("oxygenEmpty");el.gameOverOverlay.style.display="none";
  renderRound();refreshHeaderStats();renderParentOxygen();
}
el.restartRunBtn.addEventListener("click",()=>{
  if(dayNeedsUpdate()){checkDailySession();return;}
  if(dayCheckPromise)return;
  if(RunRules.rescue(state)){saveState();continueWithOxygen();return;}
  if(!buyQuestionOxygen())return;
  continueWithOxygen();
  try{playCoinJingle(1);}catch(e){console.warn("补给提示音暂不可用",e);}
});
el.askParentOxygenBtn.addEventListener("click",openParentSettings);
function renderParentOxygen(){
  const needed=!!state.session?.current && isOutOfOxygen() && !RunRules.info(state).failed && RunRules.available(state)<CONFIG.oxygenCanCost;
  el.parentOxygenSection.style.display=needed?"":"none";
}
el.parentOxygenBtn.addEventListener("click",()=>{
  if(dayNeedsUpdate()){checkDailySession();return;}
  if(dayCheckPromise || RunRules.info(state).failed)return;
  if(!confirm("请家长确认：余额不足，为当前题补一罐氧气？这不会增加或扣除多多钱。"))return;
  if(!parentSupplyOxygen())return;
  el.parentOverlay.classList.remove("show");continueWithOxygen();
});

/* ============================================================================
   键盘：收获 都是「没东西可打，只按 Enter」的时刻。
   挂在 document 上 —— 手一滑点走了焦点，也不能把孩子困在没反应的屏幕上。
   ============================================================================ */
document.addEventListener("keydown", (e)=>{
  if(e.key !== "Enter") return;
  if(el.parentOverlay.classList.contains("show") || seedModalOpen()) return;
  if(awaitingHarvest){ e.preventDefault(); collectHarvest(); }
});

el.answerInput.addEventListener("keydown", (e)=>{
  if(e.key !== "Enter") return;
  if(awaitingHarvest) return;
  // 这次回车只提交答案。若刚好成熟，不能再冒泡到页面的收获快捷键。
  e.preventDefault?.();e.stopPropagation?.();
  submitAnswer(el.answerInput.value,false);
});

/* 鼠标操作与键盘提交共用同一个答题入口。 */
document.getElementById("submitBtn").addEventListener("click",()=>{
  if(awaitingHarvest){collectHarvest();return;}
  submitAnswer(el.answerInput.value,false);
});
document.getElementById("replayBtn").addEventListener("click",()=>{
  if(!state.session?.current || el.answerInput.disabled)return;
  submitAnswer("",false);el.answerInput.focus();
});
const journalBtn=document.getElementById("journalBtn");
function toggleJournal(open){
  document.getElementById("sidebar").classList.toggle("open",open);
  journalBtn.setAttribute("aria-expanded",String(open));
}
journalBtn.addEventListener("click",()=>toggleJournal(!document.getElementById("sidebar").classList.contains("open")));
document.getElementById("closeJournalBtn").addEventListener("click",()=>toggleJournal(false));
document.addEventListener("keydown",e=>{if(e.key==="Escape")toggleJournal(false);});

/* ============================================================================
   开始 / 结算 / 休息
   ============================================================================ */

function showStartScreen(){
  const s = state.session;
  el.startBtn.textContent=s.started?"继续学习":"开始学习";
  hideAllOverlays();
  el.startScreen.style.display = "flex";
  el.hintText.textContent="";
  refreshHeaderStats();
  renderOxygen();
  renderFarmStrip();
}

function showSummary(){
  const s = state.session;
  const wordOf = id => state.wordBank[id] ? state.wordBank[id].word : id;
  const passed   = s.log.filter(l=>l.result==="passed").map(l=>wordOf(l.wordId));
  const needsHelp= s.log.filter(l=>l.result==="needsExplanation").map(l=>wordOf(l.wordId));
  const retry    = s.log.filter(l=>l.result==="retryTomorrow").map(l=>wordOf(l.wordId));
  el.summaryBody.innerHTML = `
    <p>🌾 今日完成 <b>${s.doneCount}</b> / ${s.totalWords}</p>
    <p>✅ 今日独立答对：${passed.length ? passed.join("、") : "无"}</p>
    <p>✏️ 今日练习完成：${s.log.filter(l=>l.result==="practiced").map(l=>wordOf(l.wordId)).join("、") || "无"}</p>
    <p>📦 新进记忆箱：${s.log.filter(l=>l.result==="passed" && state.wordBank[l.wordId].progress===3).map(l=>wordOf(l.wordId)).join("、") || "无"}</p>
    
    <p>需要家长讲解：${needsHelp.length ? needsHelp.join("、") : "无"}</p>`;

  hideAllOverlays();
  el.summaryScreen.style.display = "flex";

  if(!s.summarized){
    s.summarized = true;
    saveState();
    fireConfetti();
  }
  renderSidebar();
}

// 队列空了就走这里：大庆祝一天只放一次（s.summarized 把着），
// 之后再打开、或者加练完，落到安静的「还想再来点吗」休息态
function finishOrRest(){
  if(RunRules.finish(state))saveState();
  if(!state.session.summarized) showSummary();
  else renderDoneState();
}

function renderDoneState(){
  hideAllOverlays();
  clearTimer();
  el.roundLabel.textContent = "今天完成啦";
  el.tileRow.innerHTML = "";
  el.meaningBadge.textContent = "";
  setAnswerDisabled(true);
  el.answerInput.value = "";
  el.doneScreen.style.display = "flex";
  refreshHeaderStats();
  renderFarmStrip();
}

el.startBtn.addEventListener("click", ()=>{
  if(dayNeedsUpdate()){checkDailySession();return;}
  if(dayCheckPromise)return;
  getAudioCtx();   // 借这次真实点击解锁音频
  try{ startAmbience(); }catch(e){}   // 环境音也只能在这一刻起（浏览器不许自动播）
  state.session.started = true;
  saveState();
  el.startScreen.style.display = "none";
  if(Greenhouse.checkWeather())return;
  const next = pickNextTask(state.session);
  if(next) startTask(next); else finishOrRest();
});
el.closeSummaryBtn.addEventListener("click", ()=>{
  el.summaryScreen.style.display = "none";
  renderDoneState();
});
// 按钮上的数字跟着 CONFIG 走，别写死 —— 改了配置按钮还骗人就尴尬了
el.extendBtn.textContent = `再练 ${CONFIG.extendCount} 个词`;
el.extendBtn.addEventListener("click", ()=>{
  if(dayNeedsUpdate()){checkDailySession();return;}
  if(dayCheckPromise || state.session.current || pendingHarvest())return;
  if(!extendSession(CONFIG.extendCount)){
    alert("词库里能练的词都练过啦，让家长在设置里批量导入几个新词吧！");
    return;
  }
  hideAllOverlays();
  renderFarmStrip();
  const next = pickNextTask(state.session);
  if(next) startTask(next); else finishOrRest();
});

/* ============================================================================
   侧边栏
   ============================================================================ */

function renderSidebar(){
  const list = Object.values(state.wordBank).filter(w=>practiceEnabled(w) && w.needsExplanation);
  el.errorList.innerHTML = "";
  el.errorEmpty.style.display = list.length ? "none" : "block";
  list.forEach(w=>{
    const li = document.createElement("li");
    li.innerHTML = `<span>${w.word}（${w.meaning}）</span>`;
    const btn = document.createElement("button");
    btn.textContent = "已讲解，重新学";
    btn.addEventListener("click", ()=>{
      w.needsExplanation = false;
      // 错误账本不清零：一个需要现实中重新讲解的词，
      // 绝不可能再被算成「本来就会」而跳过教学。
      saveState();
      renderSidebar();
      renderParentTable();
    });
    li.appendChild(btn);
    el.errorList.appendChild(li);
  });
  const st = bankStats();
  el.bankSummary.innerHTML =
    `共 <b>${st.total}</b> 个词　已掌握 <b>${st.mastered}</b> 个<br>` +
    `还能练的：<b>${st.available}</b> 个` +
    (st.available < CONFIG.wordsPerSession ? `　<span style="color:#c62828;">（不够明天用了）</span>` : "");
  renderLtmBox();
}

// 长时记忆箱：确认掌握过 3 天的词。家长点「安排抽查」会插一道单次抽查。
function renderLtmBox(){
  const list = Object.values(state.wordBank).filter(w=>practiceEnabled(w) && w.progress>=3)
                     .sort((a,b)=>a.word.localeCompare(b.word));
  el.ltmList.innerHTML = "";
  el.ltmEmpty.style.display = list.length ? "none" : "block";
  const queue = (state.session && state.session.ltmQueue) || [];
  list.forEach(w=>{
    const li = document.createElement("li");
    li.innerHTML = `<span>${w.word}（${w.meaning}）</span>`;
    const btn = document.createElement("button");
    const queued = queue.includes(w.id);
    btn.textContent = queued ? "已排队" : "安排抽查";
    btn.disabled = queued;
    btn.addEventListener("click", ()=>{
      if(!state.session.ltmQueue) state.session.ltmQueue = [];
      if(!state.session.ltmQueue.includes(w.id)){
        state.session.ltmQueue.push(w.id);
        saveState();
        renderLtmBox();
      }
    });
    li.appendChild(btn);
    el.ltmList.appendChild(li);
  });
}

/* ============================================================================
   ⚙ 家长设置
   ============================================================================ */

function renderSeedCatalog(){
  const catalog=SeedCatalog.current(state),list=document.getElementById("seedCatalogList");
  list.innerHTML="";
  for(const item of catalog.items){
    const card=document.createElement("article");card.className="seedConfigCard";
    const heading=document.createElement("h4");heading.textContent=item.name;
    const price=document.createElement("p");price.className="seedPrice";
    price.textContent="买价 "+item.price+" · 平均净收益 "+Number(SeedCatalog.expectedNet(item).toFixed(2));
    const outcomes=document.createElement("ul");
    for(const outcome of item.outcomes){
      const row=document.createElement("li"),probability=outcome.weight/catalog.diceSides*100;
      let text=outcome.label+"："+outcome.payout;
      if(item.id==="money_tree")text="掉钱 "+outcome.moneyDrop+"＋卖树 "+outcome.treeSale+"＝"+outcome.payout;
      if(outcome.repairCost)text+="，修盆扣 "+outcome.repairCost;
      row.textContent=text+"（"+probability+"%）";outcomes.appendChild(row);
    }
    card.append(heading,price,outcomes);
    if(item.note){const note=document.createElement("p");note.className="seedNote";note.textContent=item.note;card.appendChild(note);}
    list.appendChild(card);
  }
}

let selectedSeedId=null,farmBusy=false,farmFeedback=null,farmActiveSeedId=null;
let shopVisitId=null,shopOpening=false,shopClosing=false,shopClock=null,shopHeartbeatBusy=false,shopStopAt=null;
const SHOP_CLOSE_KEY="planet_shop_close_v1";
const seedNode=id=>document.getElementById(id);
function seedModalOpen(){return Greenhouse.isOpen() || seedNode("seedShopOverlay").classList.contains("show") || seedNode("seedResultOverlay").classList.contains("show");}
function shopFamily(){return typeof CloudSync!=="undefined" && CloudSync.getPasscode()?CloudSync.documentId(CloudSync.getPasscode()):"local";}
function shopAccess(){const info=ShopTime.info(state);return !shopOpening && !shopClosing && info.live && info.active.id===shopVisitId;}
function renderShopClock(){
  const left=Math.ceil(ShopTime.info(state).remainingMs/1000);
  seedNode("shopTimeLabel").textContent="今日采购剩余 "+String(Math.floor(left/60)).padStart(2,"0")+":"+String(left%60).padStart(2,"0")+" · 每天00:00重置";
}
function readShopClose(){try{return JSON.parse(localStorage.getItem(SHOP_CLOSE_KEY)||"null");}catch{return null;}}
async function retryShopClose(){
  const pending=readShopClose();if(!pending || pending.family!==shopFamily())return true;
  const result=await farmCommand({type:"shopClose",visitId:pending.visitId,at:pending.at});
  if(result.ok && readShopClose()?.visitId===pending.visitId)localStorage.removeItem(SHOP_CLOSE_KEY);
  return result.ok;
}
function stopShopForBackground(){
  if(!seedNode("seedShopOverlay").classList.contains("show"))return;
  // 先记下离开时刻；即使页面立即关闭，下次也按这个时刻结算。
  closeSeedShop("采购已暂停，重新打开商店可继续。",false);
}
function startShopClock(){
  clearInterval(shopClock);let lastHeartbeat=Date.now();
  shopClock=setInterval(()=>{
    renderShopClock();
    if(!shopAccess()){
      const exhausted=ShopTime.info(state).remainingMs<=0;
      closeSeedShop(exhausted?"今天的8分钟采购时间已用完，明天再来。":"采购连接已暂停，请重新打开商店。",false,true);return;
    }
    if(Date.now()-lastHeartbeat>=5000 && !shopHeartbeatBusy){
      lastHeartbeat=Date.now();shopHeartbeatBusy=true;
      farmCommand({type:"shopHeartbeat",visitId:shopVisitId,at:Date.now()}).then(result=>{
        if(!result.ok || !result.allowed)closeSeedShop(result.message||"采购连接已暂停，请重新打开商店。",false,true);
      }).catch(()=>closeSeedShop("采购连接已暂停，请重新打开商店。",false,true)).finally(()=>{shopHeartbeatBusy=false;});
    }
  },1000);
}
function seedImage(id){const img=document.createElement("img");img.src="assets/mars/seeds/"+id+".svg?v=farm-20261203-1";img.alt="";return img;}
function renderSeedShop(){
  const catalog=SeedCatalog.current(state),grid=seedNode("seedShopGrid");grid.innerHTML="";
  const allowed=shopAccess();renderShopClock();
  grid.hidden=!allowed;seedNode("seedHarvestHistory").hidden=!allowed;
  seedNode("closeSeedShopBtn").disabled=farmBusy || shopOpening || shopClosing;
  if(!allowed){seedNode("seedPlantSection").hidden=true;seedNode("seedPlotChoices").innerHTML="";return;}
  seedNode("seedWallet").textContent="可用多多钱 "+RunRules.available(state);
  for(const seed of catalog.items){
    const card=document.createElement("article");card.className="seedShopCard";
    const art=seedImage(seed.id),name=document.createElement("h3");name.textContent=seed.name;
    const story=SEED_STORIES[seed.id],description=document.createElement("p");description.className="seedDescription";
    description.textContent=story?.description||"";
    const info=document.createElement("p"),payouts=seed.outcomes.map(row=>row.payout);info.className="seedSaleRange";
    info.textContent="收获可得 "+Math.min(...payouts)+"～"+Math.max(...payouts)+" 多多钱。"+(story?.wish||"");
    const cost=Farm.quote(state,seed.id);
    const buy=document.createElement("button");buy.className="marioBtn small";buy.textContent=cost.prepaid?(cost.total?"种植已购种子 · "+cost.total:"种植已购种子"):"购买并种植 · "+cost.total;
    buy.disabled=farmBusy || !catalog.purchaseEnabled || RunRules.available(state)<cost.total;
    if(!catalog.purchaseEnabled)buy.textContent="暂未开放";
    else if(RunRules.available(state)<cost.total)buy.textContent="还差 "+(cost.total-RunRules.available(state))+" 多多钱";
    else if(farmBusy && farmActiveSeedId===seed.id)buy.textContent="正在保存…";
    buy.addEventListener("click",()=>{selectedSeedId=seed.id;renderSeedShop();seedNode("seedPlantTitle").scrollIntoView?.({block:"nearest",behavior:"smooth"});});
    const actions=document.createElement("div");actions.className="rowBtns";actions.appendChild(buy);
    if(seed.id==="bomb_grass"){const note=document.createElement("p");note.className="seedDepositNote";note.textContent=cost.prepaid?"种子已付过钱，本次只暂存60修盆备用金；安全收获退回。":"种子50＋暂存60修盆备用金；安全收获退回备用金。";card.appendChild(note);}
    card.append(art,name,description,info,actions);
    if(farmFeedback?.seedId===seed.id){
      const feedback=document.createElement("p");feedback.className="seedCardFeedback";feedback.setAttribute("role","status");feedback.dataset.ok=String(farmFeedback.ok);feedback.textContent=farmFeedback.message;card.appendChild(feedback);
    }
    grid.appendChild(card);
  }
  seedNode("closeSeedShopBtn").disabled=farmBusy;
  const selected=catalog.items.find(seed=>seed.id===selectedSeedId),choices=seedNode("seedPlotChoices");choices.innerHTML="";
  seedNode("seedPlantSection").hidden=!selected;
  if(selected){
    const cost=Farm.quote(state,selected.id);
    seedNode("seedPlantTitle").textContent="把"+selected.name+"种到哪个花盆？";
    let eligible=0;
    (state.session?.plan||[]).forEach((id,index)=>{
      const word=state.wordBank[id],planted=state.farm?.plants?.[id];
      if(!practiceEnabled(word) || word.progress>=2 || (planted && !planted.harvested))return;
      eligible++;const button=document.createElement("button");button.className="smallBtn";button.textContent=String(index+1).padStart(2,"0")+"号花盆 · "+cost.total+" 多多钱";button.disabled=farmBusy || RunRules.available(state)<cost.total;
      button.addEventListener("click",()=>performSeedAction({type:"plant",wordId:id,seedId:selected.id}));choices.appendChild(button);
    });
    if(!eligible){const text=document.createElement("p");text.textContent="今天没有可种的花盆，还未扣钱。可以继续练习增加新田。";choices.appendChild(text);}
  }
  const history=seedNode("seedHarvestHistory");history.innerHTML="";
  for(const reward of (state.harvestRewards||[]).filter(row=>row.seed && row.claimed && row.result).slice(-3).reverse()){
    const p=document.createElement("p");p.textContent=reward.seed.name+" · "+reward.result.label+" · 收获收入 "+reward.result.payout+(reward.result.repairCost?" · 修盆 "+reward.result.repairCost:"");history.appendChild(p);
  }
}
async function openSeedShop(){
  if(dayNeedsUpdate()){await checkDailySession();if(dayNeedsUpdate())return;}
  if(shopOpening || shopClosing || farmBusy || shopVisitId)return;
  pauseForModal();shopOpening=true;shopStopAt=null;selectedSeedId=null;farmFeedback=null;
  seedNode("seedShopOverlay").classList.add("show");seedNode("seedShopStatus").textContent="正在核对今日采购时间…";renderSeedShop();
  let result;
  try{
    if(!await retryShopClose())throw Error("pending-close");
    if(shopStopAt!==null || document.hidden){shopOpening=false;await closeSeedShop("采购已暂停，重新打开商店可继续。",false);return;}
    shopVisitId=Date.now().toString(36)+Math.random().toString(36).slice(2);
    result=await farmCommand({type:"shopOpen",visitId:shopVisitId,timeZone:ShopTime.localZone()});
  }catch(error){result={ok:false,message:"请先完成同步，再打开种子商店。"};}
  shopOpening=false;
  if(shopStopAt!==null || document.hidden){await closeSeedShop("采购已暂停，重新打开商店可继续。",false);return;}
  if(!result.ok || !result.allowed){
    shopVisitId=null;seedNode("seedShopStatus").textContent=result.message||"今天的8分钟采购时间已用完，明天再来。";
  }else{seedNode("seedShopStatus").textContent="";startShopClock();}
  renderSeedShop();
}
seedNode("seedShopBtn").addEventListener("click",openSeedShop);
async function closeSeedShop(message="",resume=true,notice=false){
  if(shopClosing)return;
  if(shopStopAt===null)shopStopAt=Date.now();
  // 打开请求可能仍在途中，立即隐藏货架，等请求完成后按离开时刻停表。
  if(shopOpening){
    seedNode("seedShopGrid").hidden=true;seedNode("seedPlantSection").hidden=true;seedNode("seedHarvestHistory").hidden=true;
    if(shopVisitId)try{localStorage.setItem(SHOP_CLOSE_KEY,JSON.stringify({visitId:shopVisitId,at:shopStopAt,family:shopFamily()}));}catch(error){}
    return;
  }
  shopClosing=true;clearInterval(shopClock);shopClock=null;
  seedNode("seedShopOverlay").classList.remove("show");
  const visitId=shopVisitId;shopVisitId=null;
  if(visitId){
    const pending={visitId,at:shopStopAt,family:shopFamily()};
    try{localStorage.setItem(SHOP_CLOSE_KEY,JSON.stringify(pending));}catch(error){}
    try{
      const result=await farmCommand({type:"shopClose",visitId,at:pending.at});
      if(result.ok && readShopClose()?.visitId===visitId)localStorage.removeItem(SHOP_CLOSE_KEY);
    }catch(error){}
  }
  shopClosing=false;shopStopAt=null;
  if(message){el.hintText.textContent=message;pausedHintBackup=message;}
  if(notice && !document.hidden){seedNode("seedShopOverlay").classList.add("show");seedNode("seedShopStatus").textContent=message;renderSeedShop();}
  if(!resume){autoPaused=false;return;}
  if(!state.session?.current && state.session?.started){autoPaused=false;goNextOrFinish();}
  else if(state.session?.current && !isPaused && el.answerInput.disabled && !isOutOfOxygen()){renderRound(true);}
  else resumeFromModal();
}
seedNode("closeSeedShopBtn").addEventListener("click",()=>{if(!farmBusy && !shopOpening)closeSeedShop();});
async function farmCommand(command){
  command.opId=Date.now().toString(36)+Math.random().toString(36).slice(2);
  return typeof CloudSync!=="undefined"?CloudSync.farmAction(command):Farm.localAction(command);
}
async function performSeedAction(command){
  if(farmBusy || !shopAccess())return;
  if(command.type==="plant"){command.shopVisitId=shopVisitId;command.shopAt=Date.now();}
  farmBusy=true;farmActiveSeedId=command.seedId;
  farmFeedback={seedId:command.seedId,ok:true,message:"正在保存，请稍候…"};renderSeedShop();
  seedNode("seedShopStatus").textContent="正在保存…";
  let result;
  try{result=await farmCommand(command);}catch(error){result={ok:false,message:"操作未完成，请先检查同步状态。"};}
  farmBusy=false;farmActiveSeedId=null;if(result.ok && command.type==="plant")selectedSeedId=null;
  let message=result.message;
  farmFeedback={seedId:command.seedId,ok:result.ok,message};
  seedNode("seedShopStatus").textContent=message;refreshHeaderStats();renderFarmStrip();renderSeedShop();
}
async function collectSeedHarvest(reward){
  if(farmBusy)return;farmBusy=true;awaitingHarvest=false;setAnswerDisabled(true);
  el.growthBanner.textContent="正在保存收获…";
  let result;
  try{result=await farmCommand({type:"harvest",key:reward.key,roll:Farm.roll()});}catch(error){result={ok:false};}
  farmBusy=false;
  if(!result.ok){armHarvest(reward.wordId);el.hintText.textContent=result.message||"未确认收获，请先检查同步状态再试";return;}
  harvestRewardKey=null;el.growthBanner.style.display="none";refreshHeaderStats();renderFarmStrip();
  const overlay=seedNode("seedResultOverlay");overlay.dataset.effect=result.label==="爆炸"?"explode":result.label==="逃跑"?"escape":result.label==="喷浆"?"splash":result.seedId==="yaya_seed"?"sing":"harvest";
  seedNode("seedResultTitle").textContent=result.seedName+" · "+result.label;
  seedNode("seedResultArt").src="assets/mars/seeds/"+result.seedId+".svg?v=farm-20261203-1";
  seedNode("seedDice").textContent=result.roll+" / 20";
  seedNode("seedResultText").textContent="收获收入 "+result.payout+" 多多钱"+(result.refund?"；另退回修盆备用金 "+result.refund:"")+(result.repairCost?"；备用金已付修盆费 "+result.repairCost+"，花盆已修好":"");
  overlay.classList.add("show");
  try{if(result.seedId==="yaya_seed" && result.label!=="喷浆")playGrowSound(true);else if(result.credit)playCoinJingle(5);else playTone(160,getAudioCtx().currentTime,.25,"triangle",.1);}catch(error){}
}
seedNode("closeSeedResultBtn").addEventListener("click",()=>{
  seedNode("seedResultOverlay").classList.remove("show");
  if(state.session?.current)renderRound(true);else goNextOrFinish();
});

let changingFamily=false;
function openParentSettings(){
  document.getElementById("ghAidResult").textContent="";
  Greenhouse.parent();
  pauseForModal();
  renderSeedCatalog();
  renderParentTable();
  renderLtmBox();
  renderParentOxygen();
  changingFamily=false;
  if(typeof CloudSync!=="undefined")renderFamilySyncStatus(CloudSync.info());
  if(!el.customRows.children.length){ addCustomRow(); addCustomRow(); addCustomRow(); }
  renderParentOxygen();el.parentOverlay.classList.add("show");
}
el.gearBtn.addEventListener("click", openParentSettings);
document.getElementById("cloudStateBtn").addEventListener("click",openParentSettings);
el.closeParentBtn.addEventListener("click", ()=>{ el.parentOverlay.classList.remove("show"); resumeFromModal(); });

function renderFamilySyncStatus(info){
  const badge=document.getElementById("cloudStateBtn");
  const labels={synced:"已同步",local:"仅本机",connecting:"连接中",pending:"待同步",saving:"同步中",conflict:"需核对",offline:"未同步",error:"未同步","storage-error":"未同步","unlinked-local":"需核对"};
  badge.textContent=labels[info.phase]||"未同步";badge.title=info.text;badge.dataset.synced=String(info.phase==="synced");
  badge.setAttribute("aria-label","家庭同步状态："+badge.textContent);
  const working=["connecting","saving"].includes(info.phase);
  const linked=info.connected || !!CloudSync.getPasscode(),conflict=info.phase==="conflict";
  if(conflict)changingFamily=false;
  const input=!linked || changingFamily,swap=document.getElementById("changeFamilyBtn");
  // 已连接的设备始终使用内部保存的家庭码，避免浏览器自动填入别的密码。
  el.familyCodeInput.style.display=el.connectFamilyBtn.style.display=input?"":"none";
  el.familyCodeInput.disabled=el.connectFamilyBtn.disabled=!input || working;
  if(!input)el.familyCodeInput.value="";
  el.connectFamilyBtn.textContent=working?"连接中…":"连接家庭码";
  swap.style.display=linked && !conflict?"":"none";
  swap.disabled=working;swap.textContent=changingFamily?"取消更换":"更换家庭码";
  const comparison=document.getElementById("familyComparison");
  comparison.style.display=info.review?"":"none";
  comparison.textContent=info.review?"本机　"+info.review.local+"\n云端　"+info.review.cloud:"";
  const canChoose=info.phase==="unlinked-local" || (conflict && info.review);
  document.getElementById("useCloudRecordBtn").style.display=canChoose?"":"none";
  document.getElementById("exportConflictBtn").style.display=canChoose?"":"none";
  el.familySyncStatus.textContent=info.text;
  el.syncNowBtn.style.display=(linked || info.phase==="storage-error") && !changingFamily?"":"none";
  el.syncNowBtn.disabled=working;
  el.syncNowBtn.textContent=working?"同步中…":conflict?"重新核对":info.phase==="storage-error"?"重试保存":info.phase==="offline" || info.phase==="error"?"重试同步":"立即同步";
}
function refreshFromFamilyCloud(){
  if(dayNeedsUpdate()){
    clearTimer();setAnswerDisabled(true);el.hintText.textContent="正在自动准备今天的任务…";
    checkDailySession();return;
  }
  const parentOpen=el.parentOverlay.classList.contains("show");
  const shopOpen=seedNode("seedShopOverlay").classList.contains("show");
  clearTimer();isPaused=false;autoPaused=false;
  awaitingHarvest=false;
  el.growthBanner.style.display="none";
  const s=state.session;
  if(!s){safeInit();}
  else if(s.current && isOutOfOxygen()){showGameOver();}
  else if(s.current){renderRound(true);}
  else if(pendingHarvest()){armHarvest(pendingHarvest().wordId);}
  else{showStartScreen();el.startBtn.textContent=s.started?"继续学习":"开始学习";}
  renderOxygen();renderFarmStrip();renderSidebar();refreshHeaderStats();
  renderParentTable();renderLtmBox();renderSeedCatalog();
  Greenhouse.remote();
  if(shopOpen){renderSeedShop();pauseForModal();if(!shopOpening && !shopAccess())closeSeedShop("采购窗口已在其他设备打开或已结束。",false);}
  if(parentOpen){pauseForModal();el.parentOverlay.classList.add("show");}
}
if(typeof CloudSync!=="undefined"){
  CloudSync.onStatus(renderFamilySyncStatus);
  CloudSync.onRemote(refreshFromFamilyCloud);
}
document.getElementById("changeFamilyBtn").addEventListener("click",()=>{
  changingFamily=!changingFamily;el.familyCodeInput.value="";
  renderFamilySyncStatus(CloudSync.info());
  if(changingFamily){el.familySyncStatus.textContent="请输入要切换到的家庭码。";el.familyCodeInput.focus();}
});
document.getElementById("exportConflictBtn").addEventListener("click",()=>el.exportProgressBtn.click());
el.familyCodeInput.addEventListener("keydown",event=>{
  if(event.key==="Enter" && !event.isComposing){event.preventDefault();el.connectFamilyBtn.click();}
});
document.getElementById("connectFamilyBtn").addEventListener("click",async()=>{
  if(typeof CloudSync==="undefined")return;
  const field=document.getElementById("familyCodeInput");
  if(field.disabled)return;
  if(!field.value.trim()){document.getElementById("familySyncStatus").textContent="请输入原来的家庭码。";field.focus();return;}
  const connected=await CloudSync.connect(field.value,{confirmNew:true});
  if(connected){changingFamily=false;field.value="";renderFamilySyncStatus(CloudSync.info());}
});
document.getElementById("useCloudRecordBtn").addEventListener("click",async()=>{
  const field=el.familyCodeInput,info=CloudSync.info();
  if(info.phase==="unlinked-local" && !field.value.trim()){el.familySyncStatus.textContent="请先输入家庭码。";field.focus();return;}
  if(!confirm("要改用云端进度吗？本机未同步的答题、录词和多多钱只保留在本机备份中，不会合并到云端。"))return;
  if(info.phase==="conflict")await CloudSync.useReviewedCloud();
  else if(info.phase==="unlinked-local" && await CloudSync.connect(field.value,{allowReplace:true,confirmNew:true}))field.value="";
});
document.getElementById("syncNowBtn").addEventListener("click",async()=>{
  if(typeof CloudSync!=="undefined")await CloudSync.syncNow();
});

/* ---- 学习备份 ---- */

document.getElementById("exportProgressBtn").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download=`多多星_学习存档_${Date.now()}.json`;
  document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
document.getElementById("exportSyncBackupsBtn").addEventListener("click",async()=>{
  let bundle;
  try{bundle=await CloudSync.backupBundle();}catch(error){document.getElementById("familySyncStatus").textContent="同步备份暂未导出，请先点「导出当前学习存档」保存当前进度。";return;}
  const blob=new Blob([JSON.stringify(bundle,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download=`多多星_同步备份_${Date.now()}.json`;
  document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});

/* ---- 批量粘贴导入 ---- */
let pendingImport = null;

el.previewImportBtn.addEventListener("click", ()=>{
  const res = parseWordList(el.importText.value);
  pendingImport = res.ok;
  if(!res.ok.length && !res.bad.length){
    el.importPreview.innerHTML = `<p class="subtle">还没粘进来东西呢。</p>`;
    return;
  }
  const rows = res.ok.map(it=>
    `<div class="pvRow pvOk">✅ <b>${it.word}</b> — ${it.meaning} <span style="color:#999;">（${it.syllables.join("-")}）</span></div>`
  ).join("");
  const badRows = res.bad.map(l=>`<div class="pvRow pvBad">❌ 没认出来：${l}</div>`).join("");
  el.importPreview.innerHTML = `
    <p>识别出 <b>${res.ok.length}</b> 个词${res.bad.length ? `，<span style="color:#c62828;">${res.bad.length} 行没认出来</span>` : ""}。
       音节是自动拆的，导入后可以在下面的表格里单独调整。</p>
    <div class="previewBox">${rows}${badRows}</div>
    <div class="rowBtns">
      <button class="marioBtn small" id="confirmImportBtn">确认导入这 ${res.ok.length} 个词</button>
    </div>`;
  const btn = document.getElementById("confirmImportBtn");
  if(btn) btn.addEventListener("click", doImport);
});

function doImport(){
  if(!pendingImport || !pendingImport.length) return;
  const r = importWords(pendingImport);
  pendingImport = null;
  el.importText.value = "";
  el.importPreview.innerHTML =
    `<p style="color:#2e7d32;font-weight:800;">✅ 导入完成：新增 ${r.added} 个词` +
    (r.skipped ? `，跳过 ${r.skipped} 个已存在的（它们的掌握进度没被动过）` : "") + `。</p>`;
  renderParentTable();
  renderSidebar();
  refreshHeaderStats();
}

/* ---- 一个一个加 ---- */
function addCustomRow(){
  const row = document.createElement("div");
  row.className = "customRow";
  row.innerHTML = `
    <input class="cwEnglish" placeholder="英文单词">
    <input class="cwChinese" placeholder="中文意思">
    <input class="cwSyll" placeholder="音节（自动）">
    <button class="smallBtn cwRemove" type="button">×</button>`;
  const eng = row.querySelector(".cwEnglish");
  const syll = row.querySelector(".cwSyll");
  eng.addEventListener("input", ()=>{
    if(syll.dataset.touched === "1") return;
    const word = eng.value.trim();
    syll.value = word ? autoSplitSyllables(word).join("-") : "";
  });
  syll.addEventListener("input", ()=>{ syll.dataset.touched = "1"; });
  row.querySelector(".cwRemove").addEventListener("click", ()=> row.remove());
  el.customRows.appendChild(row);
}
el.addRowBtn.addEventListener("click", ()=> addCustomRow());

el.addCustomBtn.addEventListener("click", ()=>{
  const today = todayStr();
  let savedCount = 0;
  el.customRows.querySelectorAll(".customRow").forEach(row=>{
    const rawWordOriginal = row.querySelector(".cwEnglish").value.trim();
    const meaning = row.querySelector(".cwChinese").value.trim();
    const syllStr = row.querySelector(".cwSyll").value.trim().toLowerCase();
    if(!rawWordOriginal || !meaning) return;
    const rawWord = rawWordOriginal.toLowerCase();
    let syllables = [rawWord];
    if(syllStr){
      const chunks = syllStr.split("-").map(s=>s.trim()).filter(Boolean);
      if(chunks.join("") === rawWord) syllables = chunks;
    }
    // 大小写完全按家长打的来，不做任何自动纠正
    syllables = applyWordCasing(rawWordOriginal, syllables);
    const existing = Object.values(state.wordBank).find(w=>w.word.toLowerCase()===rawWord);
    if(existing){
      existing.meaning = meaning;
      if(syllables.length>1) existing.syllables = syllables;
      existing.word = rawWordOriginal;
      existing.priorityDate = today;
    }else{
      const id = "w_"+rawWord.replace(/[^a-z0-9]/g,"")+"_"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
      state.wordBank[id] = {
        id, word: rawWordOriginal, meaning, syllables, source:"custom",
        progress:0, needsExplanation:false, lastPracticed:null,
        addedDate: today, priorityDate: today
      };
    }
    savedCount++;
  });
  if(savedCount === 0){ alert("每行至少要填英文和中文意思才能保存。"); return; }
  el.customRows.innerHTML = "";
  addCustomRow(); addCustomRow(); addCustomRow();
  saveState();
  renderParentTable();
  renderSidebar();
  alert(`已保存 ${savedCount} 个词，会在下次生成今日任务时优先安排。\n（如果今天的任务已经开始了，用「重置今日进度」重新生成）`);
});

/* ---- 词表 ---- */
// 让家长改坏掉的自动拆分，而不用删了重加（重加会把进度清零）
function adjustSyllables(wordId){
  const w = state.wordBank[wordId];
  if(!w) return;
  const current = (w.syllables && w.syllables.length ? w.syllables : [w.word]).join("-");
  const input = prompt(`重新划分「${w.word}」的音节，用 - 分隔（比如 doc-tor）：`, current);
  if(input === null) return;
  const chunks = input.split("-").map(s=>s.trim()).filter(Boolean);
  if(!chunks.length || chunks.join("").toLowerCase() !== w.word.toLowerCase()){
    alert("音节拼起来必须正好是这个词本身，请检查后重试。");
    return;
  }
  w.syllables = applyWordCasing(w.word, chunks.map(c=>c.toLowerCase()));
  saveState();
  renderParentTable();
}

function renderPracticeArchive(){
  const list=document.getElementById("practiceArchiveList"),summary=document.getElementById("practiceArchiveSummary");
  if(!list || !summary)return;
  list.innerHTML="";
  const archived=Object.values(state.wordBank).filter(w=>w.practiceArchive).sort((a,b)=>a.word.localeCompare(b.word));
  summary.textContent="已整理原文（"+archived.length+"）";
  for(const word of archived){
    const li=document.createElement("li"),text=document.createElement("p");
    text.textContent=word.word+"（"+word.meaning+"） · 原进度 "+word.progress+"星";
    const units=document.createElement("p");units.textContent="现在练："+word.practiceArchive.replacements.map(id=>state.wordBank[id]).filter(Boolean).map(w=>w.word+"（"+w.meaning+"）").join("；");
    li.append(text,units);
    if(word.practiceArchive.plantTransferredTo){const note=document.createElement("p");note.textContent="原种子已转到："+(state.wordBank[word.practiceArchive.plantTransferredTo]?.word||"");li.appendChild(note);}
    if(word.practiceArchive.seedRefund){const note=document.createElement("p");note.textContent="原种子款和备用金已退回 "+word.practiceArchive.seedRefund.amount+" 多多钱。";li.appendChild(note);}
    list.appendChild(li);
  }
}

function renderParentTable(){
  renderPracticeArchive();
  el.wordTableBody.innerHTML = "";
  // 已掌握的词在「长时记忆箱子」那一节，这张表专门放还在进行中的
  Object.values(state.wordBank).filter(w=>practiceEnabled(w) && w.progress<3)
    .sort((a,b)=>(b.wrongTotal||0)-(a.wrongTotal||0) || a.word.localeCompare(b.word)).forEach(w=>{
    const tr = document.createElement("tr");
    const dots = [0,1,2].map(i=>`<span class="dot ${i<w.progress?"on":""}"></span>`).join("");
    const total = w.wrongTotal || 0, worst = w.wrongWorst || 0;
    tr.innerHTML = `
      <td>${w.word}</td><td>${w.meaning}</td>
      <td>${w.source==="custom"?"自定义":"内置"}</td>
      <td>${w.progress}星 ${dots}</td>
      <td style="white-space:nowrap;">${total ? `错 <b>${total}</b> 次<br>本题最多 <b>${worst}</b> 连错` : "—"}</td>
      <td>${w.needsExplanation ? "🧪 需讲解" : "—"}</td><td></td>`;
    const btn = document.createElement("button");
    btn.className = "smallBtn";
    btn.textContent = "调整音节";
    btn.addEventListener("click", ()=> adjustSyllables(w.id));
    tr.lastElementChild.appendChild(btn);
    el.wordTableBody.appendChild(tr);
  });
}

el.resetTodayBtn.addEventListener("click", ()=>{
  if(dayNeedsUpdate()){checkDailySession();return;}
  if(dayCheckPromise)return;
  if(isOutOfOxygen()){alert("请先完成补氧或救援，再重置今日任务。");return;}
  if(!confirm("确定要重置今天的任务吗？（保留星级、当天首测和错误记录，不会同日重复加星）")) return;
  const previousRun=state.session.run;
  state.session = buildDailySession();
  if(previousRun)state.session.run=previousRun;
  saveState();
  clearTimer();
  el.parentOverlay.classList.remove("show");
  safeInit();
});
el.resetAllBtn.addEventListener("click", ()=>{
  if(!confirm("这会清空所有学习记录、自定义单词和多多钱。确定吗？")) return;
  localStorage.removeItem(STORAGE_KEY);
  clearTimer();
  el.parentOverlay.classList.remove("show");
  loadState();
  ensureTodaySession();
  safeInit();
});

/* ============================================================================
   彩带
   ============================================================================ */
function fireConfetti(){
  const canvas = el.confettiCanvas;
  canvas.width = el.stage.clientWidth;
  canvas.height = el.stage.clientHeight;
  const ctx = canvas.getContext("2d");
  const colors = ["#ff7043","#ffd54f","#4caf50","#42a5f5","#ab47bc","#ffffff"];
  const confetti = Array.from({length:160}, ()=>({
    x: Math.random()*canvas.width,
    y: -20 - Math.random()*canvas.height*0.5,
    r: 3+Math.random()*4,
    c: colors[Math.floor(Math.random()*colors.length)],
    vy: 2+Math.random()*3, vx: -1.5+Math.random()*3, rot: Math.random()*360
  }));
  function makeBurst(cx, cy){
    return Array.from({length:40}, ()=>{
      const angle = Math.random()*Math.PI*2, speed = 2+Math.random()*5;
      return { x:cx, y:cy, r:2+Math.random()*2.5,
        c: colors[Math.floor(Math.random()*colors.length)],
        vx: Math.cos(angle)*speed, vy: Math.sin(angle)*speed, life: 1 };
    });
  }
  let bursts = [...makeBurst(canvas.width*0.3, canvas.height*0.35), ...makeBurst(canvas.width*0.7, canvas.height*0.3)];
  let frames = 0;
  function tick(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    confetti.forEach(p=>{
      p.x += p.vx; p.y += p.vy; p.rot += 6;
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot*Math.PI/180);
      ctx.fillStyle = p.c; ctx.fillRect(-p.r,-p.r,p.r*2,p.r*2); ctx.restore();
    });
    bursts.forEach(p=>{
      p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life -= 0.018;
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2); ctx.fill(); ctx.restore();
    });
    frames++;
    if(frames === 45) bursts = bursts.concat(makeBurst(canvas.width*0.5, canvas.height*0.25));
    if(frames < 170) requestAnimationFrame(tick);
    else ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  tick();
}

/* ============================================================================
   启动
   ============================================================================ */

function init(){
  awaitingHarvest=false;setAnswerDisabled(true);
  el.growthBanner.style.display="none";
  ensureTodaySession();
  // 温室只初始化一次；素材或场景异常不阻塞答题。
  if(!World.isReady()){
    try{
      if(World.init(el.world3d)) applyTimeOfDay(World.timeOfDayPreset());
    }catch(err){
      console.error("温室场景加载异常，答题仍可继续：", err);
    }
  }
  World.resize();
  refreshHeaderStats();
  renderOxygen();
  renderFarmStrip();
  renderSidebar();
  const s = state.session;
  if(!s.current && pendingHarvest()){
    armHarvest(pendingHarvest().wordId);
  }else if(!s.started){
    showStartScreen();
  }else if(s.current && isOutOfOxygen()){
    showGameOver();
  }else if(s.current){
    renderRound(true);
  }else{
    showStartScreen();el.startBtn.textContent="继续学习";
  }
}

// 别让一个意外的 bug 把页面永远冻住：启动抛错就丢掉当前那道题再试一次，
// 还不行就给一句看得懂、能操作的提示，而不是一片死屏
function safeInit(){
  try{
    init();
  }catch(err){
    console.error("初始化失败，尝试自动恢复：", err);
    try{
      if(state && state.session) state.session.current = null;
      saveState();
      init();
    }catch(err2){
      console.error("自动恢复也失败了：", err2);
      setAnswerDisabled(false);
      el.roundLabel.textContent = "遇到问题了";
      el.hintText.textContent = "请点右上角 ⚙ 打开家长设置，点「重置今日进度」";
    }
  }
}

async function launchGame(){
  loadState();
  if(typeof CloudSync!=="undefined"){
    el.hintText.textContent="正在读取学习进度…";
    await CloudSync.start();
    await CloudSync.prepareToday();
  }
  if(readShopClose())await retryShopClose().catch(()=>false);
  safeInit();
  gameInitialized=true;
  // 新设备第一次打开线上版时，直接把家庭码入口放到家长面前。
  if(typeof CloudSync!=="undefined" && !CloudSync.getPasscode() && typeof location!=="undefined" && !["localhost","127.0.0.1"].includes(location.hostname)){
    openParentSettings();
  }
}
launchGame();
