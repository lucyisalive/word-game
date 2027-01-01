"use strict";
// 存档只在云端传输时拆开。这里不填默认值、不做迁移，也不修改输入对象。
const SaveParts=(()=>{
  const GROUPS=4,PAGE=200;
  const fixed=["today","words","history","legacy","farm","shop","config"];
  for(let i=0;i<GROUPS;i++)fixed.push("progress"+i,"errors"+i);
  const top=new Map([
    ["session","today"],["updatedAt","today"],["base","farm"],["farm","farm"],
    ["shopTime","shop"],["dailyHistory","history"],["legacyImport","legacy"],["syncRecovery","legacy"]
  ]);
  const changes=new Set([
    "progress","wrongTotal","wrongWorst","errorSignatures","repeatedError","needsExplanation",
    "firstTestDate","failedDate","taughtDate","lastPracticed","lastAttemptDate","priorityDate",
    "harvestCycle","oreAwarded","legacyWrongCount","legacyPartialProgress","legacyErrorHistoryUnknown"
  ]);
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const record=o=>o!==null && typeof o==="object" && !Array.isArray(o);
  const safeKey=k=>k!=="__proto__" && k!=="prototype" && k!=="constructor";
  function requireValid(ok){if(!ok)throw new Error("invalid-cloud-save");}
  function exact(o,keys){
    requireValid(record(o) && Object.keys(o).length===keys.length && keys.every(k=>own(o,k)));
  }
  // 仅接受 JSON 数据。拒绝原型键、访问器、稀疏数组及 JSON 序列化会默默丢失的值。
  function copy(value,parents=new Set()){
    if(value===null || typeof value==="string" || typeof value==="boolean" || Number.isFinite(value))return value;
    requireValid(typeof value==="object" && !parents.has(value));
    const array=Array.isArray(value),proto=Object.getPrototypeOf(value);
    requireValid(array || proto===null || (Object.getPrototypeOf(proto)===null &&
      Object.getOwnPropertyDescriptor(proto,"constructor")?.value?.name==="Object"));
    const out=array?[]:{},keys=Reflect.ownKeys(value);
    if(array)requireValid(keys.length===value.length+1);
    parents.add(value);
    for(const key of keys){
      if(array && key==="length")continue;
      requireValid(typeof key==="string" && safeKey(key));
      if(array)requireValid(key===String(out.length));
      const descriptor=Object.getOwnPropertyDescriptor(value,key);
      requireValid(descriptor.enumerable && own(descriptor,"value"));
      out[key]=copy(descriptor.value,parents);
    }
    parents.delete(value);
    return out;
  }
  // 按词 ID 固定分组，插入或删除别的词不会改变这个词及其错题的归属。
  function group(id){
    let n=0;
    for(let i=0;i<id.length;i++)n=(n*31+id.charCodeAt(i))>>>0;
    return n%GROUPS;
  }
  const wordPart=k=>k==="errorHistory"?"errors":changes.has(k)?"progress":"words";
  function checkState(s){
    requireValid(record(s) && s.rulesVersion===3 && record(s.base) && record(s.wordBank));
    if(s.session!=null)requireValid(record(s.session));
    if(s.farm!=null)requireValid(record(s.farm));
    if(s.shopTime!=null)requireValid(record(s.shopTime));
    if(own(s,"dailyHistory"))requireValid(Array.isArray(s.dailyHistory));
    if(own(s,"harvestRewards"))requireValid(Array.isArray(s.harvestRewards) && s.harvestRewards.every(record));
    for(const [id,w] of Object.entries(s.wordBank)){
      requireValid(id.length>0 && record(w) && (!own(w,"id") || id===w.id));
      if(own(w,"errorHistory"))requireValid(Array.isArray(w.errorHistory));
      if(own(w,"errorSignatures"))requireValid(record(w.errorSignatures));
    }
  }
  function splitState(s){
    checkState(s);
    const parts=Object.fromEntries(fixed.map(name=>[name,{}]));
    // 保留未出现的字段与空数组的区别。未知顶层字段始终放 config，避免和 layout 同名时覆盖。
    parts.today.layout={fields:Object.keys(s),words:Object.keys(s.wordBank).length,rewards:s.harvestRewards?.length??null};
    for(const [key,value] of Object.entries(s)){
      if(key!=="wordBank" && key!=="harvestRewards")parts[top.get(key)||"config"][key]=value;
    }
    for(const [id,w] of Object.entries(s.wordBank)){
      const bucket=group(id);
      const row={words:{},progress:{},errors:{}};
      for(const [k,v] of Object.entries(w))row[wordPart(k)][k]=v;
      parts.words[id]=row.words;
      parts["progress"+bucket][id]=row.progress;
      parts["errors"+bucket][id]=row.errors;
    }
    for(let offset=0;offset<(s.harvestRewards?.length||0);offset+=PAGE){
      const index=offset/PAGE;
      parts["rewards"+index]={index,rows:s.harvestRewards.slice(offset,offset+PAGE)};
    }
    return parts;
  }
  function joinState(parts){
    requireValid(record(parts) && fixed.every(name=>own(parts,name) && record(parts[name])));
    const layout=parts.today.layout;
    exact(layout,["fields","words","rewards"]);
    const {fields,words,rewards}=layout;
    requireValid(Array.isArray(fields) && fields.every(k=>typeof k==="string") && new Set(fields).size===fields.length);
    requireValid(words===Object.keys(parts.words).length);
    requireValid(rewards===null || (Number.isSafeInteger(rewards) && rewards>=0));
    const pages=Math.ceil((rewards??0)/PAGE);
    requireValid(Object.keys(parts).length===fixed.length+pages);
    const values={wordBank:{}};
    if(rewards!==null)values.harvestRewards=[];
    for(let i=0;i<pages;i++){
      const part=parts["rewards"+i];
      exact(part,["index","rows"]);
      requireValid(part.index===i && Array.isArray(part.rows) && part.rows.length===Math.min(PAGE,rewards-PAGE*i));
      values.harvestRewards.push(...part.rows);
    }
    for(const name of ["today","history","legacy","farm","shop","config"]){
      for(const [key,value] of Object.entries(parts[name])){
        if(name==="today" && key==="layout")continue;
        requireValid(!own(values,key) && (top.get(key)||"config")===name);
        values[key]=value;
      }
    }
    // 按词库原顺序恢复，每个词必须恰好有一份进度与一份错题数据，缺失时不能当作零星。
    for(const id of Object.keys(parts.words)){
      const bucket=group(id),word={};
      for(const name of ["words","progress","errors"]){
        const section=name==="words"?parts.words:parts[name+bucket];
        requireValid(own(section,id) && record(section[id]));
        for(const [key,value] of Object.entries(section[id])){
          requireValid(wordPart(key)===name);
          word[key]=value;
        }
      }
      values.wordBank[id]=word;
    }
    for(const prefix of ["progress","errors"]){
      let count=0;
      for(let i=0;i<GROUPS;i++)count+=Object.keys(parts[prefix+i]).length;
      requireValid(count===words);
    }
    exact(values,fields);
    checkState(values);
    return Object.fromEntries(fields.map(k=>[k,values[k]]));
  }
  // 输入即使是畸形对象或递归过深，也统一走同步模块的无效存档保护路径。
  // 快速入口仅接受 JSON.parse 的结果。构造动态键前统一检查整棵树，不再次复制或检查属性描述符。
  // 输出与输入共享嵌套值，只适合已独占这份数据或只读的云存档流程。
  function checkKeys(o){
    if(Array.isArray(o)){
      for(let i=0;i<o.length;i++)if(o[i]!==null && typeof o[i]==="object")checkKeys(o[i]);
    }else{
      for(const k in o){
        requireValid(safeKey(k));
        if(o[k]!==null && typeof o[k]==="object")checkKeys(o[k]);
      }
    }
  }
  function checked(fn,input,parsed=false){
    try{
      if(!parsed)return fn(copy(input));
      requireValid(record(input));checkKeys(input);
      return fn(input);
    }catch{throw new Error("invalid-cloud-save");}
  }
  function split(state){return checked(splitState,state);}
  function join(parts){return checked(joinState,parts);}
  function splitJSON(state){return checked(splitState,state,true);}
  function joinJSON(parts){return checked(joinState,parts,true);}
  return {split,join,splitJSON,joinJSON};
})();
