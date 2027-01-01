"use strict";

// 一关从队列里的第一道题开始。每日计划、每次加练和单独安排的抽查都按队列结算。
// 多多钱仍即时到账，未通过本关前暂时不能花。旧存档没有关卡记录，不反推已得收入。
const RunRules=(()=>{
  function active(data){
    const run=data.session?.run;
    return run && !run.closed?run:null;
  }
  function info(data){
    const run=active(data);
    return {earned:run?.earned||0,strikes:run?.strikes||0,failed:!!run?.failed,lost:run?.lost||0};
  }
  function available(data){
    return Math.max(0,data.base.coins-info(data).earned);
  }
  function begin(session){
    const number=(session.run?.number||0)+1;
    session.run={number,earned:0,strikes:0,failed:false,lost:0,closed:false,waiting:false,harvestKeys:[]};
    return session.run;
  }
  function start(data){
    if(!data.session)return null;
    return active(data)||begin(data.session);
  }
  function finish(data){
    const s=data.session,run=active(data);
    if(!run || run.failed || s.current || s.learnQueue?.length || s.pendingRecheck?.length ||
      s.ltmQueue?.length || data.harvestRewards?.some(r=>!r.claimed))return false;
    // 钱已经记入钱包，结算只解锁，绝不发第二次。
    run.closed=true;
    return true;
  }
  function credit(data,amount){
    const run=active(data);
    data.base.coins+=amount;
    if(run && !run.failed)run.earned+=amount;
  }
  function markHarvest(data,reward){
    const run=active(data);
    if(run)run.harvestKeys.push(reward.key);
  }
  function creditHarvest(data,reward,payout){
    // 上一日未领取的作物和升级前的待收作物直接进存款，修盆备用金由调用方单独退还。
    const keys=active(data)?.harvestKeys;
    if(keys?.includes(reward.key)){
      keys.splice(keys.indexOf(reward.key),1);
      credit(data,payout);
    }else data.base.coins+=payout;
    finish(data);
  }
  function timeout(data){
    const s=data.session,t=s?.current,run=active(data);
    if(!t || !run || run.waiting || run.failed || t.oxygenRemainingMs!==0)return false;
    run.waiting=true;
    run.strikes++;
    if(run.strikes>=3){
      run.failed=true;
      run.lost=Math.min(run.earned,Math.max(0,data.base.coins));
      data.base.coins-=run.lost;
      run.earned=0;
    }
    const events=s.oxygenEvents||(s.oxygenEvents=[]);
    events.push({wordId:t.wordId,type:t.type,roundIndex:t.roundIndex||0,letters:oxygenLetters(t),
      allowedMs:t.oxygenDurationMs,typedLetters:(String(t.oxygenDraft||"").match(/[a-z]/gi)||[]).length,at:Date.now()});
    if(events.length>200)events.shift();
    return true;
  }
  function rescue(data){
    const task=data.session?.current;
    if(!active(data)?.failed || !task || task.oxygenRemainingMs!==0)return false;
    begin(data.session);
    task.oxygenRemainingMs=task.oxygenDurationMs;
    return true;
  }
  return {available,info,start,finish,credit,markHarvest,creditHarvest,timeout,rescue};
})();
