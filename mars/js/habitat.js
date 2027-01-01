"use strict";
// 温室损伤与学习星级彼此独立。每天只结算一次预报。设备和宠物只在完成新词时消耗。
const Habitat=(()=>{
  const prices={shield:12,storm:4,peck:6,refill:8,filter:8,jam:12,adopt:60,feed:5,clean:3};
  const initial=()=>({steps:0,feed:30,filter:90,damage:[],weather:null,pet:null,latest:null});
  function read(data){return data.farm?.habitat||initial();}
  function ensure(data){
    if(!data.farm)data.farm={plants:{},receipts:[]};
    if(!data.farm.habitat)data.farm.habitat=initial();
    if(!Array.isArray(data.farm.receipts))data.farm.receipts=[];
    if(!data.farm.plants)data.farm.plants={};
    return data.farm.habitat;
  }
  function issue(data,id){
    const h=read(data);
    if(h.feed<=0)return "refill";
    if(h.filter<=0)return "filter";
    return h.damage.find(d=>d.id===id)?.cause||"";
  }
  function living(data){
    const h=read(data);
    if(h.feed<=0 || h.filter<=0)return [];
    const picked=new Set((data.harvestRewards||[]).filter(r=>r.claimed).map(r=>r.key));
    const hurt=new Set(h.damage.map(row=>row.id));
    return [...new Set(data.session?.plan||[])].filter(id=>{
      const w=data.wordBank[id],crop=data.farm?.plants?.[id];
      return practiceEnabled(w) && w.progress>0 && !hurt.has(id) &&
        !(w.progress===3 && (picked.has(id+":"+w.harvestCycle) || (crop?.harvested && crop.cycle===w.harvestCycle)));
    });
  }
  function forecast(data){
    const date=data.session.date,h=read(data),done=h.weather?.date===date?h.weather:null;
    const chance=[25,50,75][Math.abs(Math.floor(Date.parse(date+"T00:00:00Z")/86400000))%3]||50;
    const ids=living(data),due=data.session.doneCount>=5;
    return {chance,done,ids,due:!!(due && !done && ids.length),bill:ids.length*prices.storm};
  }
  function mood(p){
    if(!p)return "happy";
    if(p.hungry && (p.hug || p.kiss || p.mess))return "grumpy";
    if(p.hungry)return "hungry";
    if(p.hug || p.kiss || p.mess)return "lonely";
    return "happy";
  }
  function step(data){
    const h=ensure(data);h.steps++;
    h.feed=Math.max(0,h.feed-1);h.filter=Math.max(0,h.filter-1);
    const p=h.pet;
    if(p){
      p.age++;
      if(p.age%15===5)p.hug=true;
      if(p.age%15===10)p.kiss=true;
      if(p.age%15===0){
        if(mood(p)!=="happy"){
          const ids=living(data);
          if(ids.length){
            const id=ids[Math.floor(p.age/15)%ids.length];
            h.damage.push({id,cause:"peck"});p.lastPeck=id;
          }
        }
        p.hungry=true;p.mess=Math.min(3,p.mess+1);
      }
    }
  }
  function quote(data,action,id){
    const h=read(data),p=h.pet;
    switch(action){
      case "shield":case "risk":return forecast(data).due?(action==="shield"?prices.shield:0):null;
      case "repair":{const d=h.damage.find(row=>row.id===id);return d?prices[d.cause]:null;}
      case "all":return h.damage.length?h.damage.reduce((n,row)=>n+prices[row.cause],0):null;
      case "refill":return h.feed<=5?prices.refill:null;
      case "filter":return h.filter<=15?(h.filter?prices.filter:prices.jam):null;
      case "adopt":return p?null:prices.adopt;
      case "feed":return p?.hungry?prices.feed:null;
      case "clean":return p?.mess?prices.clean*p.mess:null;
      case "hug":case "kiss":return p?0:null;
      default:return null;
    }
  }
  function emergency(data){
    const h=read(data),cash=RunRules.available(data),id=pendingId(data);
    for(const action of ["refill","filter","repair"]){
      if(action==="refill" && h.feed>0 || action==="filter" && h.filter>0 || action==="repair" && !id)continue;
      const cost=quote(data,action,id);
      if(cost && cost>cash)return {action,id:id||null};
    }
    return null;
  }
  function pendingId(data){return data.harvestRewards?.find(r=>!r.claimed)?.wordId;}
  function apply(data,cmd){
    const fail=message=>({ok:false,message});
    const {action,id}=cmd;
    const prev=data.farm?.receipts?.find(r=>r.id===cmd.opId);
    if(cmd.opId && prev)return {...prev.result,repeated:true};
    if(!data.session || cmd.date!==data.session.date || cmd.date!==todayStr(data))return fail("日期已更新，请重新打开温室。");
    const cost=quote(data,action,id);
    if(!Number.isSafeInteger(cost) || cost<0 || cost!==cmd.cost)return fail("温室情况有变化，请重新核对。");
    const aid=cmd.aid && emergency(data);
    if(cmd.aid && (!aid || aid.action!==action || aid.id!==id))return fail("当前无需应急支援。");
    const spent=aid?0:cost;
    if(RunRules.available(data)<spent)return fail("可用多多钱不足，本关收入过关后可用。");
    const storm=action==="shield" || action==="risk";
    if(storm && (!Number.isInteger(cmd.roll) || cmd.roll<1 || cmd.roll>100))return fail("预报数据无效，请重试。");
    const h=ensure(data),p=h.pet;
    let message="";
    if(storm){
      const f=forecast(data),hit=cmd.roll<=f.chance,protectedNow=action==="shield";
      const victims=hit && !protectedNow?f.ids:[];
      for(const word of victims)h.damage.push({id:word,cause:"storm"});
      h.weather={date:cmd.date,hit,protected:protectedNow,count:f.ids.length,lost:victims.length,chance:f.chance};
      message=!hit?(protectedNow?"风暴转向了，电帘已消耗。":"风暴绕过了温室。"):protectedNow?"电帘挡住了沙尘！":victims.length+" 株枯死，根系已保存。";
    }else if(action==="repair" || action==="all"){
      h.damage=action==="all"?[]:h.damage.filter(row=>row.id!==id);message=action==="all"?"受损植物已全部修复。":"这株植物已修复。";
    }else if(action==="refill"){h.feed+=30;message="补入了 30 个词的养分。";}
    else if(action==="filter"){h.filter+=90;message="循环滤芯已更换。";}
    else if(action==="adopt"){
      h.pet={age:0,hug:false,kiss:false,hungry:false,mess:0,lastPeck:null};message="多多鸟把脑袋钻进了你的袖口。";
    }else if(action==="feed"){p.hungry=false;message="它把最后一粒谷子也舔干净了。";}
    else if(action==="clean"){p.mess=0;message="种植区清理干净了。";}
    else if(action==="hug"){p.hug=false;message="它把下巴搁在了你肩上。";}
    else if(action==="kiss"){p.kiss=false;message="它用大嘴轻轻碰了一下你的鼻尖。";}
    data.base.coins-=spent;
    const result={ok:true,spent,message};
    h.latest={date:cmd.date,action,spent};
    if(cmd.opId){data.farm.receipts.push({id:cmd.opId,result:{...result}});data.farm.receipts=data.farm.receipts.slice(-100);}
    return result;
  }
  return {prices,read,issue,living,forecast,mood,step,quote,emergency,apply};
})();
