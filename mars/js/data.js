"use strict";
/* ============================================================================
   data.js —— 可调教学数值与词库
   改这个文件就能改游戏手感，不用碰任何逻辑代码。
   ============================================================================ */

const CONFIG = {

  /* ---------- 一局的规模 ---------- */
  wordsPerSession: 15,      // 一局几个词
  extendCount: 5,           // 「再练几个」一次加几个
  lowBankWarnAt: 15,        // 今日词数少于这个值就提示「词库快空啦」

  /* ---------- 氧气：每次出题按需填写的字母计时 ---------- */
  secsPerLetter: 3,
  oxygenCanCost: 10,      // 前两次缺氧可买罐，可用余额不足由家长确认补给
  oxygenLowSeconds: 5,

  /* ---------- 🪙 经济 ---------- */
  coinPerCorrect: 1,        // 试玩起始值：无植物生长的正确动作立即给币，可按试玩调整
  coinPerHarvest: 10,       // 试玩沿用原收获数额，可按试玩调整

  /* ---------- ⏱️ 答题 ---------- */
  wrongStreakLimit: 3,      // 普通轮次连错几次判「需要讲解」
  ltmStreakLimit: 1,        // 长时记忆抽查只给几次机会
  recheckGap: 2,            // 隔词复查要隔开几个别的任务
};

// 给孩子看的植物介绍；价格与概率仍从种子配置读取。
const SEED_STORIES = {
  chocolate_tree:{description:"紫色的长荚里，藏着一块块巧克力。轻轻含一口，果实就在舌尖融化，甜香悄悄装满嘴巴。",wish:"愿你收获满满的甜！"},
  happy_fruit:{description:"弯弯的果荚像一张偷笑的嘴。熟透时啪地张开，露出一排粉金色果仁，据说吃过的人会忍不住咯咯笑。",wish:"看看你的笑荚值多少！"},
  ginseng_doll:{description:"这位小家伙平时把脚埋在土里装植物，收获时却可能拔腿就跑。要是它肯乖乖留下，或许还能发现藏着的金根！",wish:"盯紧它的小脚丫！"},
  yaya_seed:{description:"花朵会对着风唱歌，有时唱跑调，有时憋了半天，只噗地喷出一口果浆。采收时可要躲快一点！",wish:"祝你听到一首好歌！"},
  money_tree:{description:"金色小籽一串串压弯了穗头。轻轻摇一摇，多多钱便叮叮当当地落下来，连剩下的植株也能卖钱。",wish:"摇一摇，试试手气！"},
  bomb_grass:{description:"贴着地面的小果壳里，藏着一股憋不住的劲儿。平安摘下能卖个好价钱；要是砰地炸开，就得修修自己的花盆了。",wish:"祝你平安大丰收！"}
};

// 种子价格与20面骰子权重；已种下的作物保存当时配置，不随后续调价变化。
const SeedCatalog = (()=>{
  const defaults = {
    schemaVersion: 1, purchaseEnabled: true, diceSides: 20,
    items: [
      {id:"chocolate_tree",name:"巧克力树",price:20,outcomes:[
        {label:"收获",payout:10,weight:2},{label:"收获",payout:20,weight:4},
        {label:"收获",payout:30,weight:6},{label:"收获",payout:40,weight:8}]},
      {id:"happy_fruit",name:"开心果",price:40,outcomes:[
        {label:"收获",payout:20,weight:2},{label:"收获",payout:40,weight:8},
        {label:"收获",payout:60,weight:8},{label:"收获",payout:80,weight:2}]},
      {id:"ginseng_doll",name:"人参娃娃",price:100,outcomes:[
        {label:"逃跑",payout:0,weight:8},{label:"收获",payout:50,weight:4},
        {label:"收获",payout:100,weight:4},{label:"收获",payout:150,weight:2},
        {label:"收获",payout:300,weight:1},{label:"金根大奖",payout:1000,weight:1}]},
      {id:"yaya_seed",name:"呀呀籽",price:60,outcomes:[
        {label:"喷浆",payout:0,weight:4},{label:"唱跑调",payout:50,weight:4},
        {label:"唱出歌",payout:100,weight:12}]},
      {id:"money_tree",name:"摇钱树",price:80,outcomes:[
        {label:"收获",payout:50,moneyDrop:30,treeSale:20,weight:4},
        {label:"收获",payout:90,moneyDrop:70,treeSale:20,weight:10},
        {label:"收获",payout:110,moneyDrop:90,treeSale:20,weight:4},
        {label:"收获",payout:130,moneyDrop:110,treeSale:20,weight:2}],
        note:"每轮只摇一次；掉钱与卖树合计为收获收入。"},
      {id:"bomb_grass",name:"炸弹草",price:50,outcomes:[
        {label:"安全卖出",payout:100,weight:15},
        {label:"爆炸",payout:0,repairCost:60,weight:5}],
        note:"种植时暂存60修盆备用金；安全收获退回，爆炸用于修复自己的花盆。"}
    ]
  };
  const ids=defaults.items.map(item=>item.id);
  const nonnegative=value=>Number.isSafeInteger(value)&&value>=0;
  function valid(catalog){
    return !!catalog && catalog.schemaVersion===1 && typeof catalog.purchaseEnabled==="boolean" && catalog.diceSides===20 &&
      Array.isArray(catalog.items) && catalog.items.length===ids.length &&
      new Set(catalog.items.map(item=>item?.id)).size===ids.length &&
      catalog.items.every(item=>item && ids.includes(item.id) && typeof item.name==="string" && item.name.length>0 && item.name.length<=30 &&
        nonnegative(item.price) && (item.note===undefined || (typeof item.note==="string" && item.note.length<=200)) &&
        Array.isArray(item.outcomes) && item.outcomes.length>0 && item.outcomes.length<=20 &&
        item.outcomes.every(outcome=>outcome && typeof outcome.label==="string" && outcome.label.length>0 && outcome.label.length<=30 &&
          nonnegative(outcome.payout) && nonnegative(outcome.repairCost??0) &&
          Number.isSafeInteger(outcome.weight) && outcome.weight>0 && outcome.weight<=20 &&
          (item.id!=="money_tree" || (nonnegative(outcome.moneyDrop) && nonnegative(outcome.treeSale) && outcome.moneyDrop+outcome.treeSale===outcome.payout))) &&
        item.outcomes.reduce((sum,outcome)=>sum+outcome.weight,0)===20);
  }
  const copy=value=>JSON.parse(JSON.stringify(value));
  function current(save){return copy(valid(save?.seedCatalog)?save.seedCatalog:defaults);}
  function expectedNet(item){return item.outcomes.reduce((sum,outcome)=>sum+(outcome.payout-(outcome.repairCost||0))*outcome.weight,0)/20-item.price;}
  return {current,valid,expectedNet};
})();

/* ============================================================================
   📖 默认词库
   格式：[英文, 中文, [音节]]
   ⚠️ 大小写原样保留（May 是专有名词，首字母必须大写）
   ============================================================================ */

const DEFAULT_WORDS = [
  // —— 家长提供的真实词表 ——
  ["friend","朋友",["fr","iend"]],
  ["May","五月",["M","ay"]],
  ["kitchen","厨房",["kit","chen"]],
  ["ride","骑",["r","ide"]],
  ["skip","跳绳",["sk","ip"]],
  ["button","纽扣",["but","ton"]],
  ["pupil","小学生",["pu","pil"]],
  ["guest","客人",["gu","est"]],
  ["neck","脖子",["n","eck"]],
  ["dream","梦想",["dr","eam"]],
  ["pencil","铅笔",["pen","cil"]],
  ["spring","春天",["spr","ing"]],
  ["face","脸",["f","ace"]],
  ["puppets","玩偶",["pup","pets"]],
  ["family","家庭",["fa","mi","ly"]],
  ["butter","黄油",["but","ter"]],
  // —— 内置示例词 ——
  ["teacher","老师",["tea","cher"]],
  ["student","学生",["stu","dent"]],
  ["mother","妈妈",["mo","ther"]],
  ["father","爸爸",["fa","ther"]],
  ["sister","姐妹",["sis","ter"]],
  ["brother","兄弟",["bro","ther"]],
  ["apple","苹果",["ap","ple"]],
  ["orange","橙子",["or","ange"]],
  ["banana","香蕉",["ba","na","na"]],
  ["grape","葡萄",["gr","ape"]],
  ["water","水",["wa","ter"]],
  ["flower","花",["flow","er"]],
  ["happy","开心的",["hap","py"]],
  ["sunny","晴朗的",["sun","ny"]],
  ["rainy","下雨的",["rain","y"]],
  ["cloudy","多云的",["cloud","y"]],
  ["windy","有风的",["win","dy"]],
  ["school","学校",["sch","ool"]],
  ["book","书",["bo","ok"]],
  ["cloud","云",["cl","oud"]]
];

const STORAGE_KEY = "planet_state_v1";

// 旧版《单词默写闯关》的存档键。两个键不一样，所以新旧两个游戏可以并存，
// 孩子继续玩旧版、家长同时测新版，谁也覆盖不了谁。
// 家长设置里的「从旧版搬家」会读这个键，把单词连同掌握进度一起搬过来。
const LEGACY_STORAGE_KEY = "wdg_state_v2";
