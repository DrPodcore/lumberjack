(function(){
"use strict";
/* Lumberjack, the lift logger. Everything is saved in this browser's own storage; nothing is sent anywhere. */
var KEY="lumberjack.friends.v1",DAYS=["chest","back","legs"],NAME={chest:"Chest",back:"Back",legs:"Legs"};
/* Weight units: total, side (plates per side), hand, assist (lower is harder), bw (bodyweight). */
var UNIT={total:"total",side:"per side",hand:"per hand",assist:"assist",bw:"bodyweight"};
var UNIT_PICK=[["total","Stack or total"],["side","Plates per side"],["hand","Per hand"],["assist","Assist"],["bw","Bodyweight"]];
function L(id,name,sets,lo,hi,r0,r1,u,more){var x={id:id,name:name,sets:sets,lo:lo,hi:hi,rest:[r0,r1],u:u||"total"};for(var k in more||{})x[k]=more[k];return x}
function starter(){return{
 chest:[{id:"c-walk",name:"Treadmill incline walk",timed:10},L("c-incline","Dumbbell incline press",3,8,12,120,180,"hand",{warm:8}),L("c-press","Machine chest press",3,8,12,120,180),L("c-deck","Pec deck",3,10,15,90,90),L("c-push","Triceps pushdown, V handle",3,10,12,60,90),L("c-curl","Dumbbell biceps curl",3,8,12,60,90,"hand"),L("c-knee","Knee raises",3,10,15,60,60,"bw")],
 back:[L("b-rot","Shoulder rotations",2,15,15,30,60,"hand"),L("b-pull","Lat pulldown",3,8,12,120,180),L("b-row","Seated cable row",3,8,12,120,180),L("b-db","Single-arm dumbbell row",3,10,12,90,90,"hand"),L("b-face","Face pull",3,12,15,60,90),L("b-lat","Bent-arm lateral raise",3,12,15,60,90,"hand"),L("b-shrug","Shrugs",3,10,12,60,90,"hand"),L("b-knee","Standing knee raises",3,10,15,60,60,"bw")],
 legs:[{id:"l-walk",name:"Treadmill incline walk",timed:10},L("l-curl","Hamstring curl",3,10,12,90,90),L("l-press","Leg press",3,10,15,120,180,"total",{warm:12,big:1}),L("l-hip","Hip thrust or glute bridge",3,10,12,90,90,"bw"),L("l-ext","Back extension",2,12,15,90,90,"bw"),L("l-calf","Calf raise",3,12,15,60,60),L("l-knee","Knee raises",3,10,15,60,60,"bw")]
}}
var ALTS={
 "c-incline":[["Plate-loaded incline","side"],["Stack incline press","total"],["Smith incline","side"]],
 "c-press":[["Plate-loaded flat press","side"]],
 "c-deck":[["Cable fly","total"]],
 "c-push":[["Rope","total"],["Triceps extension machine","total"],["Assisted dip machine","assist"]],
 "c-curl":[["Preacher curl machine","total"],["Cable curl","total"]],
 "c-knee":[["Ab crunch machine","total"],["Cable crunch","total"]],
 "b-pull":[["Plate-loaded pulldown","side"],["Assisted pull-up machine","assist"]],
 "b-row":[["Chest-supported row machine","total"],["Plate-loaded row","side"]],
 "b-db":[["Plate-loaded row, one arm","side"]],
 "b-face":[["Reverse pec deck","total"]],
 "b-lat":[["Lateral raise machine","total"],["Cable lateral raise","total"]],
 "b-shrug":[["Smith shrug","side"]],
 "b-knee":[["Ab crunch machine","total"],["Cable crunch","total"]],
 "l-curl":[["Seated hamstring curl","total"],["Lying hamstring curl","total"]],
 "l-press":[["Plate-loaded leg press","side"],["Seated stack leg press","total"]],
 "l-hip":[["Hip thrust machine","total"],["Glute kickback machine","total"]],
 "l-ext":[["Seated back extension machine","total"]],
 "l-calf":[["Standing calf machine","total"],["Seated calf machine","side"],["Calf press on the leg press","total"]],
 "l-knee":[["Ab crunch machine","total"],["Cable crunch","total"]]
};
var S={active:null,history:[],plan:null,backupAt:0,tipOff:0},shown=null,swapOpen=null,editDay="chest",uid=0,installer=null;

/* ---------- helpers ---------- */
function $(id){return document.getElementById(id)}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function copyOf(o){return JSON.parse(JSON.stringify(o))}
function newId(p){return p+Date.now()+"-"+(uid++)}
function clock(ms){var s=Math.max(0,Math.round(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+":"+(m<10?"0":""):"")+m+":"+(x<10?"0":"")+x}
function hms(t){return new Date(t).toLocaleTimeString("en-GB")}
function ymd(t){var d=new Date(t);return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}
function restLabel(r){if(r[0]>=120&&r[0]%60===0&&r[1]%60===0)return(r[0]===r[1]?"":r[0]/60+" to ")+r[1]/60+" min";return(r[0]===r[1]?"":r[0]+" to ")+r[1]+" sec"}

/* ---------- checking stored and restored data ---------- */
function num(v,lo,hi,d){v=Number(v);return isFinite(v)?Math.min(hi,Math.max(lo,v)):d}
function int(v,lo,hi,d){return Math.round(num(v,lo,hi,d))}
function txt(v,d){v=String(v==null?"":v).trim().slice(0,60);return v||d}
function okId(v){return typeof v==="string"&&/^[\w-]{1,60}$/.test(v)}
function cleanEx(x){
 if(!x||!okId(x.id))return null;
 if(x.timed)return{id:x.id,name:txt(x.name,"Cardio"),timed:int(x.timed,1,240,10)};
 var lo=int(x.lo,1,100,8),r=Array.isArray(x.rest)?x.rest:[60,90],r0=int(r[0],0,900,60);
 var o={id:x.id,name:txt(x.name,"Lift"),sets:int(x.sets,1,20,3),lo:lo,hi:Math.max(lo,int(x.hi,1,100,12)),rest:[r0,Math.max(r0,int(r[1],0,900,90))],u:UNIT[x.u]?x.u:"total"};
 if(x.warm)o.warm=int(x.warm,1,100,8);if(x.big)o.big=1;return o;
}
function cleanList(a){return(Array.isArray(a)?a:[]).slice(0,60).map(cleanEx).filter(Boolean)}
function cleanPlan(p){if(!p||typeof p!=="object")return null;var o={};for(var i=0;i<3;i++){if(!Array.isArray(p[DAYS[i]]))return null;o[DAYS[i]]=cleanList(p[DAYS[i]])}return o}
function cleanSes(v,active){
 if(!v||!okId(v.id)||!NAME[v.day]||!Array.isArray(v.sets)||!(v.startedAt>0)||(!active&&!(v.endedAt>0)))return null;
 var o={id:v.id,day:v.day,startedAt:+v.startedAt,endedAt:active?null:+v.endedAt,ex:cleanList(v.ex),custom:cleanList(v.custom),eq:{},walks:[],sets:[]};
 v.sets.slice(0,500).forEach(function(s){
  if(!s||!okId(s.exId)||!(s.t>0))return;
  var r={exId:s.exId,name:txt(s.name,"Lift"),w:num(s.w,0,5000,0),r:int(s.r,1,1000,1),t:+s.t,u:UNIT[s.u]?s.u:"total",warm:!!s.warm};
  if(s.eq)r.eq=txt(s.eq,"Other");o.sets.push(r);
 });
 (Array.isArray(v.walks)?v.walks:[]).slice(0,20).forEach(function(w){if(w&&okId(w.exId)&&w.t0>0)o.walks.push({exId:w.exId,name:txt(w.name,"Cardio"),t0:+w.t0,t1:w.t1>0?+w.t1:null})});
 if(active){for(var k in v.eq||{})if(okId(k)&&v.eq[k])o.eq[k]={name:txt(v.eq[k].name,"Other"),u:UNIT[v.eq[k].u]?v.eq[k].u:"total"};o.open=okId(v.open)?v.open:null}
 return o;
}
function load(){
 var raw=null;try{raw=localStorage.getItem(KEY)}catch(e){}
 try{var o=raw?JSON.parse(raw):null;if(o){S.active=cleanSes(o.active,true);S.history=(o.history||[]).map(function(h){return cleanSes(h)}).filter(Boolean);S.plan=cleanPlan(o.plan);S.backupAt=+o.backupAt||0;S.tipOff=o.tipOff?1:0}}
 catch(e){try{localStorage.setItem(KEY+".damaged",raw)}catch(x){}}
 if(!S.plan)S.plan=starter();
}
function save(){var ok=true;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){ok=false}$("warn").hidden=ok;return ok}

/* ---------- lifts, equipment and last weights ---------- */
function exList(ses){return ses.ex.concat(ses.custom)}
function exById(ses,id){return exList(ses).filter(function(x){return x.id===id})[0]||null}
function setsOf(ses,id){return ses.sets.filter(function(s){return s.exId===id})}
/* Top weight of the last session on this lift and equipment. On assist the lowest number is the top. */
function lastTop(id,eq,u,warm){
 for(var i=0;i<S.history.length;i++){
  var a=S.history[i].sets.filter(function(s){return s.exId===id&&(s.eq||"")===eq&&s.u===u&&s.warm===warm}).map(function(s){return s.w});
  if(a.length)return Math[u==="assist"?"min":"max"].apply(null,a);
 }
 return null;
}
function eff(ex,o,bare){
 if(ex.timed)return ex;
 var x=copyOf(ex);if(o){x.eq=o.name;x.name=o.name;x.u=o.u}x.plan=ex.name;
 x.w=bare?null:lastTop(ex.id,x.eq||"",x.u,false);x.ww=bare?null:lastTop(ex.id,x.eq||"",x.u,true);
 return x;
}
function cur(ses,ex){return eff(ex,ses.eq[ex.id])}
function options(ses,ex){
 var out=[],seen={};function add(n,u){var k=n.toLowerCase();if(!seen[k]){seen[k]=1;out.push({name:n,u:u})}}
 (ALTS[ex.id]||[]).forEach(function(a){add(a[0],a[1])});
 if(ses.eq[ex.id])add(ses.eq[ex.id].name,ses.eq[ex.id].u);
 [ses].concat(S.history).forEach(function(h){h.sets.forEach(function(s){if(s.exId===ex.id&&s.eq)add(s.eq,s.u)})});
 return out;
}
function target(ex,bare){
 if(ex.timed)return ex.timed+" min";
 var t=ex.sets+" x "+(ex.lo===ex.hi?ex.lo:ex.lo+" to "+ex.hi);
 if(!bare)t+=" · "+(ex.u==="bw"?(ex.w?"+"+ex.w+" lb":"bodyweight"):(ex.w==null?"find the weight":"last "+ex.w+" lb")+(ex.u==="total"?"":", "+UNIT[ex.u]));
 return t+" · rest "+restLabel(ex.rest);
}
function prefill(ses,ex){
 var all=setsOf(ses,ex.id),a=all.filter(function(s){return(s.eq||"")===(ex.eq||"")}),l=a[a.length-1],w=ex.w==null?"":ex.w;
 if(l&&!l.warm)return{w:l.w,r:l.r,warm:false};
 if(!l&&ex.warm&&!all.some(function(s){return!s.warm}))return{w:ex.ww==null?"":ex.ww,r:ex.warm,warm:true};
 return{w:w,r:ex.lo,warm:false};
}
function wText(s){return s.u==="bw"?(s.w?"BW+"+s.w:"BW"):String(s.w)}
function chips(ex,a){
 var mixed=a.some(function(s){return(s.eq||"")!==(a[0].eq||"")}),prev=null;
 return a.map(function(s){var k=s.eq||"",lab=mixed&&k!==prev?'<span class="eqn">'+esc(k||ex.plan||ex.name)+"</span>":"";prev=k;return lab+'<span class="chip num'+(s.warm?" w":"")+'">'+(s.warm?"W ":"")+wText(s)+"×"+s.r+"</span>"}).join("");
}

/* ---------- analysis ---------- */
function analyze(ses){
 var sets=ses.sets.slice().sort(function(a,b){return a.t-b.t}),order=[],by={},all=[],prevEnd=null,out=[];
 function mean(a){return a.reduce(function(x,y){return x+y},0)/a.length}
 sets.forEach(function(s){if(!by[s.exId]){by[s.exId]=[];order.push(s.exId)}by[s.exId].push(s)});
 order.forEach(function(id){
  var a=by[id],ex=exById(ses,id)||L(id,a[0].name,3,8,12,60,90,a[0].u),rests=[],flags=[],keys=[],parts={},i;
  for(i=1;i<a.length;i++)rests.push(a[i].t-a[i-1].t);
  all=all.concat(rests);
  var avg=rests.length?mean(rests):null,work=a.filter(function(s){return!s.warm}).length;
  a.forEach(function(s){var k=s.eq||"";if(!parts[k]){parts[k]=[];keys.push(k)}if(!s.warm)parts[k].push(s)});
  keys.forEach(function(k){
   var wk=parts[k],pre=keys.length>1?(k||ex.name)+": ":"";if(!wk.length)return;var u=wk[0].u;
   if(wk[0].r<ex.lo)flags.push({t:pre+"First working set was "+wk[0].r+" reps, under "+ex.lo+". Too hard: "+(u==="assist"?"add assist":u==="bw"&&!wk[0].w?"build up the reps":"drop the weight")+" next session."});
   if(wk.length>=ex.sets&&wk.every(function(s){return s.r>=ex.hi}))flags.push({good:1,t:pre+"Top of the range on every set. "+(u==="assist"?"Take 5 to 10 lb of assist off":u==="bw"?"Make it harder":"Add "+(ex.big?"10 to 20":"5 to 10")+" lb")+" next session."});
  });
  var drop=false;
  for(i=1;i<a.length&&!drop;i++)if(!a[i].warm&&!a[i-1].warm&&(a[i].eq||"")===(a[i-1].eq||"")&&a[i-1].r-a[i].r>=3&&a[i].t-a[i-1].t<ex.rest[0]*1000){drop=true;flags.push({t:"Reps fell "+a[i-1].r+" to "+a[i].r+" after only "+clock(a[i].t-a[i-1].t)+" rest. Rest longer before changing the weight."})}
  if(avg!=null&&avg<ex.rest[0]*1000&&!drop)flags.push({t:"Average rest "+clock(avg)+" is under the "+restLabel(ex.rest)+" target."});
  if(work<ex.sets)flags.push({t:(ex.sets-work)+" working set"+(ex.sets-work>1?"s":"")+" short of "+ex.sets+"."});
  if(keys.length===1&&keys[0])ex=eff(ex,{name:keys[0],u:a[0].u},true);
  out.push({ex:ex,sets:a,rests:rests,avg:avg,span:a[a.length-1].t-a[0].t,gap:prevEnd==null?null:a[0].t-prevEnd,flags:flags});
  prevEnd=a[a.length-1].t;
 });
 return{groups:out,total:(ses.endedAt||Date.now())-ses.startedAt,count:sets.length,avgRest:all.length?mean(all):null};
}
function logText(ses){
 var A=analyze(ses),o=["LUMBERJACK LOG",NAME[ses.day]+" day, "+ymd(ses.startedAt)+", "+hms(ses.startedAt)+" to "+hms(ses.endedAt||Date.now())+", total "+clock(A.total),"Rest is log tap to log tap, so it includes the time under the bar."];
 ses.walks.forEach(function(w){o.push("",w.name+": "+(w.t1?clock(w.t1-w.t0):"not stopped"))});
 A.groups.forEach(function(g){
  o.push("",g.ex.name+" [target "+target(g.ex,true)+"]");
  g.sets.forEach(function(s,i){o.push("  "+hms(s.t)+"  "+(s.warm?"warmup ":"")+(s.u==="bw"?"bodyweight"+(s.w?" + "+s.w+" lb":""):s.w+" lb"+(s.u==="total"?"":" "+UNIT[s.u]))+" x "+s.r+(s.eq?" ("+s.eq+")":"")+(i?"   rest "+clock(g.rests[i-1]):""))});
  g.flags.forEach(function(f){o.push("  > "+f.t)});
 });
 return o.join("\n");
}

/* ---------- views ---------- */
function show(v){shown=v;document.body.dataset.view=v;["home","session","summary","edit"].forEach(function(n){$(n).hidden=n!==v});tick();window.scrollTo(0,0)}
function standalone(){return navigator.standalone===true||(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)}
function renderHome(){
 var a=S.active;
 $("tip").hidden=standalone()||!!S.tipOff;
 $("resume-box").innerHTML=a?'<p class="eyebrow">Still on the clock</p><button class="day resume" data-act="resume"><b>'+NAME[a.day]+" day</b><span>Started "+hms(a.startedAt).slice(0,5)+", "+a.sets.length+" sets logged</span><i>Resume</i></button>":"";
 $("days").innerHTML=DAYS.map(function(d){
  var h=S.history.filter(function(x){return x.day===d})[0],n=S.plan[d].length;
  return'<button class="day" data-act="start" data-day="'+d+'"><b>'+NAME[d]+"</b><span>"+(h?"Last done "+ymd(h.startedAt)+", "+h.sets.length+" sets":n+" lift"+(n===1?"":"s")+" in the plan")+"</span><i>Start</i></button>";
 }).join("");
 $("hist").innerHTML=S.history.map(function(h){return"<li><div><b>"+NAME[h.day]+" day</b><small>"+ymd(h.startedAt)+" · "+Math.round((h.endedAt-h.startedAt)/60000)+" min · "+h.sets.length+' sets</small></div><span class="hb"><button class="btn ghost" data-act="view" data-id="'+h.id+'">Open</button></span></li>'}).join("");
 $("hist-empty").hidden=S.history.length>0;
 $("backup-note").textContent=S.backupAt?"Last backup "+ymd(S.backupAt)+". Your log lives only on this phone.":"No backup yet. Your log lives only on this phone, so save a copy now and then.";
 $("home-msg").hidden=true;
}
function swapHtml(ses,base,ex){
 var on=swapOpen===base.id,h='<div class="swapbar"><span>'+esc(ex.name)+'</span><button type="button" class="btn ghost" data-act="swap" data-ex="'+base.id+'" aria-expanded="'+on+'">'+(on?"Close":"Swap")+"</button></div>";
 if(!on)return h;
 h+='<div class="swap"><button type="button" class="opt" data-act="pick" data-ex="'+base.id+'" data-i="-1" aria-pressed="'+!ex.eq+'">'+esc(base.name)+"<small>Plan</small></button>";
 h+=options(ses,base).map(function(x,i){var t=lastTop(base.id,x.name,x.u,false);return'<button type="button" class="opt" data-act="pick" data-ex="'+base.id+'" data-i="'+i+'" aria-pressed="'+(ex.eq===x.name)+'">'+esc(x.name)+"<small>"+(t==null?"No weight yet":"Last "+t+" lb")+(x.u==="total"?"":", "+UNIT[x.u])+"</small></button>"}).join("");
 return h+'<div class="typed"><input id="eq-name" type="text" maxlength="40" placeholder="Something else" aria-label="Name of other equipment"><select id="eq-unit" aria-label="How its weight is counted">'+unitOpts("total")+'</select><button type="button" class="btn ghost" data-act="pick-typed" data-ex="'+base.id+'">Use it</button></div></div>';
}
function unitOpts(u){return UNIT_PICK.map(function(x){return'<option value="'+x[0]+'"'+(x[0]===u?" selected":"")+">"+x[1]+"</option>"}).join("")}
function stepper(id,label,val,by,mode,ph){return'<div class="field"><label for="'+id+'">'+label+'</label><div class="step"><button type="button" data-act="bump" data-for="'+id+'" data-by="-'+by+'" aria-label="Less, '+label+'">−</button><input class="num" id="'+id+'" type="number" inputmode="'+mode+'" min="0" step="any" value="'+val+'" placeholder="'+ph+'"><button type="button" data-act="bump" data-for="'+id+'" data-by="'+by+'" aria-label="More, '+label+'">+</button></div></div>'}
function renderSession(){
 var ses=S.active;if(!ses)return;
 $("s-title").textContent=NAME[ses.day]+" day";
 $("ex-list").innerHTML=exList(ses).map(function(base){
  var ex=cur(ses,base),id=base.id,open=ses.open===id,at='" data-ex="'+id+'"',h;
  if(ex.timed){
   var w=ses.walks.filter(function(x){return x.exId===id})[0],done=w&&w.t1;
   h='<article class="ex'+(done?" done":"")+'"><button class="ex-head" data-act="open'+at+' aria-expanded="'+open+'"><b>'+esc(ex.name)+(done?"<em>Done</em>":"")+"</b><span>"+target(ex)+"</span>"+(w?'<div class="chips"><span class="chip num"'+(done?"":' id="walk-chip"')+">"+(done?clock(w.t1-w.t0):"going")+"</span></div>":"")+"</button>";
   if(open)h+='<div class="ex-body"><div class="row">'+(!w?'<button class="btn" data-act="walk-start'+at+">Start</button>":!done?'<button class="btn" data-act="walk-stop'+at+">Done</button>":'<button class="btn ghost" data-act="walk-clear'+at+' data-confirm="Tap again to clear">Clear time</button>')+"</div></div>";
   return h+"</article>";
  }
  var a=setsOf(ses,id),work=a.filter(function(s){return!s.warm}).length,full=work>=ex.sets;
  h='<article class="ex'+(full?" done":"")+'"><button class="ex-head" data-act="open'+at+' aria-expanded="'+open+'"><b>'+esc(ex.name)+"<em>"+(full?"Done":work?work+" of "+ex.sets:"")+"</em></b><span>"+(ex.eq?"In place of "+esc(ex.plan)+" · ":"")+target(ex)+"</span>"+(a.length?'<div class="chips">'+chips(ex,a)+"</div>":"")+"</button>";
  if(open){
   var p=prefill(ses,ex);
   h+='<div class="ex-body">'+(ses.custom.indexOf(base)<0?swapHtml(ses,base,ex):"")+(ex.u==="assist"?'<p class="note">Assist weight: a lower number is harder.</p>':"")+'<div class="fields">'+stepper("w-"+id,ex.u==="bw"?"Added lb":ex.u==="total"?"Weight, lb":"Lb "+UNIT[ex.u],p.w,ex.big?10:5,"decimal",ex.u==="bw"?"0":"?")+stepper("r-"+id,"Reps",p.r,1,"numeric","")+'</div><label class="check" for="m-'+id+'"><input type="checkbox" id="m-'+id+'"'+(p.warm?" checked":"")+'>Warmup set</label><p class="err" id="e-'+id+'" hidden></p><div class="row"><button class="btn" data-act="log'+at+">Log set</button>"+(a.length?'<button class="btn ghost" data-act="undo'+at+' data-confirm="Tap again to undo">Undo last set</button>':"")+"</div></div>";
  }
  return h+"</article>";
 }).join("");
}
function renderSummary(ses){
 var A=analyze(ses),d=$("m-del");
 $("m-title").textContent=NAME[ses.day]+" day, stacked";
 $("m-sub").textContent=ymd(ses.startedAt)+", "+hms(ses.startedAt).slice(0,5)+" to "+hms(ses.endedAt).slice(0,5);
 $("m-total").textContent=Math.round(A.total/60000);$("m-sets").textContent=A.count;$("m-rest").textContent=A.avgRest==null?"n/a":clock(A.avgRest);
 $("m-list").innerHTML=ses.walks.map(function(w){return'<div class="sx"><h3>'+esc(w.name)+"</h3><p>"+(w.t1?clock(w.t1-w.t0):"Started, never stopped")+"</p></div>"}).join("")+A.groups.map(function(g){
  return'<div class="sx"><h3>'+esc(g.ex.name)+'</h3><div class="chips">'+chips(g.ex,g.sets)+'</div><p class="num">'+(g.avg==null?"One set, no rest measured":"Average rest "+clock(g.avg)+" against "+restLabel(g.ex.rest))+" · "+clock(g.span)+" on this lift"+(g.gap!=null?" · "+clock(g.gap)+" to get here":"")+"</p>"+(g.flags.length?'<ul class="flags">'+g.flags.map(function(f){return"<li"+(f.good?' class="good"':"")+">"+esc(f.t)+"</li>"}).join("")+"</ul>":"")+"</div>";
 }).join("");
 $("log-text").value=logText(ses);$("copy-msg").hidden=true;
 d.dataset.id=ses.id;if(d.dataset.armed){delete d.dataset.armed;d.textContent=d.dataset.label}
}
function renderEdit(){
 $("tabs").innerHTML=DAYS.map(function(d){return'<button class="btn'+(d===editDay?"":" ghost")+'" data-act="tab" data-day="'+d+'" aria-pressed="'+(d===editDay)+'">'+NAME[d]+"</button>"}).join("");
 var a=S.plan[editDay];
 function f(ex,k,label,v){return'<label>'+label+'<input type="number" inputmode="numeric" min="0" id="p-'+k+"-"+ex.id+'" data-ex="'+ex.id+'" data-k="'+k+'" value="'+v+'"></label>'}
 $("plan-list").innerHTML=a.map(function(ex,i){
  var at='" data-ex="'+ex.id+'"';
  return'<article class="pe"><label>Lift<input type="text" maxlength="60" id="p-name-'+ex.id+at+' data-k="name" value="'+esc(ex.name)+'"></label><div class="grid">'+(ex.timed?f(ex,"timed","Minutes",ex.timed):f(ex,"sets","Sets",ex.sets)+f(ex,"lo","Reps from",ex.lo)+f(ex,"hi","Reps to",ex.hi)+f(ex,"r0","Rest from, sec",ex.rest[0])+f(ex,"r1","Rest to, sec",ex.rest[1])+'<label>Weight<select id="p-u-'+ex.id+at+' data-k="u">'+unitOpts(ex.u)+"</select></label>")+'</div><div class="row"><button class="btn ghost" data-act="up'+at+(i?"":" disabled")+'>Up</button><button class="btn ghost" data-act="down'+at+(i<a.length-1?"":" disabled")+'>Down</button><button class="btn ghost" data-act="drop'+at+' data-confirm="Sure?">Remove</button></div></article>';
 }).join("")||'<p class="empty">No lifts on this day yet. Add one below.</p>';
}
function tick(){
 var ses=S.active,bar=$("rest");
 if(shown!=="session"||!ses){bar.hidden=true;return}
 var now=Date.now(),wc=$("walk-chip"),w=ses.walks.filter(function(x){return!x.t1})[0],last=ses.sets[ses.sets.length-1];
 $("s-clock").textContent=clock(now-ses.startedAt);
 if(wc&&w)wc.textContent=clock(now-w.t0);
 if(!last){bar.hidden=true;return}
 var r=(exById(ses,last.exId)||{rest:[60,90]}).rest,el=now-last.t,ready=el>=r[0]*1000;
 bar.hidden=false;bar.classList.toggle("ready",ready);
 $("rest-time").textContent=clock(el);$("rest-target").textContent="Rest target "+restLabel(r);$("rest-state").textContent=ready?"Swing":"Resting";
 $("rest-prog").setAttribute("stroke-dashoffset",(157.08*(1-Math.min(1,r[0]?el/(r[0]*1000):1))).toFixed(1));
}

/* ---------- actions ---------- */
function armed(b){
 if(!b.dataset.confirm)return true;
 if(b.dataset.armed){delete b.dataset.armed;b.textContent=b.dataset.label;return true}
 b.dataset.armed="1";b.dataset.label=b.textContent;b.textContent=b.dataset.confirm;
 setTimeout(function(){if(b.isConnected&&b.dataset.armed){delete b.dataset.armed;b.textContent=b.dataset.label}},3000);return false;
}
function firstOpen(ses){var l=exList(ses);for(var i=0;i<l.length;i++){var ex=l[i];if(ex.timed?!ses.walks.some(function(x){return x.exId===ex.id&&x.t1}):setsOf(ses,ex.id).filter(function(s){return!s.warm}).length<ex.sets)return ex.id}return null}
function msg(t){$("home-msg").textContent=t;$("home-msg").hidden=false}
function setEq(id,o){var e=S.active.eq;if(o)e[id]={name:o.name,u:o.u};else delete e[id];swapOpen=null;save();renderSession()}
function move(id,by){var a=S.plan[editDay],i=a.findIndex(function(x){return x.id===id}),j=i+by;if(i<0||j<0||j>=a.length)return;var t=a[i];a[i]=a[j];a[j]=t;save();renderEdit()}
var ACT={
 start:function(b){
  if(S.active)return msg("Finish or resume the open "+NAME[S.active.day]+" session first.");
  var d=b.dataset.day,ex=copyOf(S.plan[d]);
  S.active={id:newId("s"),day:d,startedAt:Date.now(),endedAt:null,ex:ex,custom:[],eq:{},walks:[],sets:[],open:ex[0]?ex[0].id:null};
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
  save();renderSession();show("session");
 },
 resume:function(){renderSession();show("session")},
 open:function(b){var s=S.active;s.open=s.open===b.dataset.ex?null:b.dataset.ex;swapOpen=null;save();renderSession()},
 swap:function(b){swapOpen=swapOpen===b.dataset.ex?null:b.dataset.ex;renderSession()},
 pick:function(b){var i=+b.dataset.i,id=b.dataset.ex;setEq(id,i<0?null:options(S.active,exById(S.active,id))[i])},
 "pick-typed":function(b){
  var n=$("eq-name").value.trim(),ses=S.active,ex=exById(ses,b.dataset.ex);if(!n){$("eq-name").focus();return}
  if(n.toLowerCase()===ex.name.toLowerCase())return setEq(ex.id,null);
  setEq(ex.id,options(ses,ex).filter(function(o){return o.name.toLowerCase()===n.toLowerCase()})[0]||{name:n,u:$("eq-unit").value});
 },
 bump:function(b){var i=$(b.dataset.for),v=parseFloat(i.value)||0;i.value=Math.max(0,Math.round((v+parseFloat(b.dataset.by))*100)/100)},
 log:function(b){
  var ses=S.active,ex=cur(ses,exById(ses,b.dataset.ex)),err=$("e-"+ex.id),wv=$("w-"+ex.id).value.trim(),w=wv===""&&ex.u==="bw"?0:parseFloat(wv),r=parseInt($("r-"+ex.id).value,10);
  if(!(w>=0&&w<=5000)){err.textContent="Enter the weight in lb before logging.";err.hidden=false;return}
  if(!(r>0&&r<=1000)){err.textContent="Enter the reps you got, 1 or more.";err.hidden=false;return}
  var s={exId:ex.id,name:ex.plan,w:w,r:r,t:Date.now(),u:ex.u,warm:$("m-"+ex.id).checked};if(ex.eq)s.eq=ex.eq;
  ses.sets.push(s);swapOpen=null;
  if(setsOf(ses,ex.id).filter(function(x){return!x.warm}).length>=ex.sets)ses.open=firstOpen(ses);
  save();renderSession();tick();
 },
 undo:function(b){if(!armed(b))return;var a=S.active.sets;for(var i=a.length-1;i>=0;i--)if(a[i].exId===b.dataset.ex){a.splice(i,1);break}save();renderSession();tick()},
 "walk-start":function(b){var ex=exById(S.active,b.dataset.ex);S.active.walks.push({exId:ex.id,name:ex.name,t0:Date.now(),t1:null});save();renderSession();tick()},
 "walk-stop":function(b){var s=S.active;s.walks.forEach(function(w){if(w.exId===b.dataset.ex&&!w.t1)w.t1=Date.now()});s.open=firstOpen(s);save();renderSession();tick()},
 "walk-clear":function(b){if(!armed(b))return;S.active.walks=S.active.walks.filter(function(w){return w.exId!==b.dataset.ex});save();renderSession()},
 finish:function(b){
  if(!armed(b))return;var ses=S.active;S.active=null;
  if(!ses.sets.length&&!ses.walks.length){save();renderHome();show("home");return}
  ses.endedAt=Date.now();ses.walks.forEach(function(w){if(!w.t1)w.t1=ses.endedAt});delete ses.open;
  S.history.unshift(ses);var ok=save();renderSummary(ses);show("summary");
  $("m-saved").textContent=ok?"Saved on this phone.":"Not saved: this browser refused. Copy the session before you leave.";
 },
 view:function(b){var h=S.history.filter(function(x){return x.id===b.dataset.id})[0];if(h){renderSummary(h);$("m-saved").textContent="";show("summary")}},
 home:function(){renderHome();show("home")},
 del:function(b){if(!armed(b))return;S.history=S.history.filter(function(h){return h.id!==b.dataset.id});save();renderHome();show("home")},
 copy:function(){
  var t=$("log-text"),m=$("copy-msg");m.hidden=false;
  function no(){t.focus();t.select();m.textContent="Copy was blocked. The log is selected below: copy it by hand."}
  try{navigator.clipboard.writeText(t.value).then(function(){m.textContent="Copied."},no)}catch(e){no()}
 },
 install:function(){var p=installer;if(!p)return;installer=null;$("install").hidden=true;p.prompt()},
 "tip-off":function(){S.tipOff=1;save();$("tip").hidden=true},
 edit:function(){renderEdit();show("edit")},
 tab:function(b){editDay=b.dataset.day;renderEdit()},
 up:function(b){move(b.dataset.ex,-1)},down:function(b){move(b.dataset.ex,1)},
 drop:function(b){if(!armed(b))return;S.plan[editDay]=S.plan[editDay].filter(function(x){return x.id!==b.dataset.ex});save();renderEdit()},
 "plan-add":function(b){var x=b.dataset.timed?{id:newId("p"),name:"New cardio",timed:10}:L(newId("p"),"New lift",3,8,12,60,90);S.plan[editDay].push(x);save();renderEdit();var i=$("p-name-"+x.id);i.focus();i.select()},
 "plan-reset":function(b){if(!armed(b))return;S.plan[editDay]=starter()[editDay];save();renderEdit()},
 backup:function(){
  var data=JSON.stringify({app:"lumberjack",version:1,savedAt:Date.now(),plan:S.plan,history:S.history}),name="lumberjack-backup-"+ymd(Date.now())+".json",file=null;
  function done(){S.backupAt=Date.now();save();renderHome();msg("Backup made. Keep the file somewhere other than this phone.")}
  function dl(){var a=document.createElement("a"),u=URL.createObjectURL(new Blob([data],{type:"application/json"}));a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},60000);done()}
  try{file=new File([data],name,{type:"application/json"})}catch(e){}
  if(file&&matchMedia("(pointer: coarse)").matches&&navigator.canShare&&navigator.canShare({files:[file]}))navigator.share({files:[file]}).then(done,function(e){if(!e||e.name!=="AbortError")dl()});else dl();
 },
 restore:function(){$("restore-file").click()}
};
document.addEventListener("click",function(e){var b=e.target.closest("[data-act]");if(b&&!b.disabled&&ACT[b.dataset.act])ACT[b.dataset.act](b)});
$("plan-list").addEventListener("change",function(e){
 var i=e.target,k=i.dataset.k,x=S.plan[editDay].filter(function(y){return y.id===i.dataset.ex})[0];if(!k||!x)return;
 var v=i.value.trim();
 if(v!==""){
  if(k==="r0"){x.rest[0]=int(v,0,900,x.rest[0]);x.rest[1]=Math.max(x.rest[0],x.rest[1])}
  else if(k==="r1"){x.rest[1]=int(v,0,900,x.rest[1]);x.rest[0]=Math.min(x.rest[0],x.rest[1])}
  else if(k==="lo"){x.lo=int(v,1,100,x.lo);x.hi=Math.max(x.lo,x.hi)}
  else if(k==="hi"){x.hi=int(v,1,100,x.hi);x.lo=Math.min(x.lo,x.hi)}
  else if(k==="sets")x.sets=int(v,1,20,x.sets);else if(k==="timed")x.timed=int(v,1,240,x.timed);
  else if(k==="u")x.u=v;else if(k==="name")x.name=txt(v,x.name);
 }
 save();
 [["name",x.name],["sets",x.sets],["lo",x.lo],["hi",x.hi],["timed",x.timed]].concat(x.rest?[["r0",x.rest[0]],["r1",x.rest[1]]]:[]).forEach(function(p){var el=$("p-"+p[0]+"-"+x.id);if(el)el.value=p[1]});
});
$("restore-file").addEventListener("change",function(){
 var f=this.files[0],inp=this;if(!f)return;
 var rd=new FileReader();
 rd.onerror=function(){inp.value="";msg("That file could not be read.")};
 rd.onload=function(){
  inp.value="";var o=null;try{o=JSON.parse(rd.result)}catch(e){}
  if(!o||o.app!=="lumberjack"||!Array.isArray(o.history))return msg("That is not a Lumberjack backup file. Nothing changed.");
  var have={},n=0,plan=cleanPlan(o.plan);S.history.forEach(function(h){have[h.id]=1});
  o.history.forEach(function(h){h=cleanSes(h);if(h&&!have[h.id]){have[h.id]=1;S.history.push(h);n++}});
  S.history.sort(function(a,b){return b.startedAt-a.startedAt});if(plan)S.plan=plan;
  var ok=save();renderHome();msg(ok?"Restored: "+n+" session"+(n===1?"":"s")+" added"+(plan?", and your plan replaced with the one in the backup.":"."):"This browser refused to save the backup.");
 };
 rd.readAsText(f);
});
$("add-form").addEventListener("submit",function(e){
 e.preventDefault();var n=$("add-name").value.trim(),ses=S.active;if(!n||!ses)return;
 var x=L(newId("x"),n,3,8,12,60,90);ses.custom.push(x);ses.open=x.id;$("add-name").value="";save();renderSession();
});
/* Android Chrome offers its own install dialog; hold it for the Install button. */
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();installer=e;$("install").hidden=false});
window.addEventListener("appinstalled",function(){installer=null;$("install").hidden=true;S.tipOff=1;save();$("tip").hidden=true;msg("Installed. Close this tab and open Lumberjack from its icon.")});
load();save();renderHome();show("home");setInterval(tick,1000);
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(function(){});
})();
