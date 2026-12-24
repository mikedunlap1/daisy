// Standalone browser mode; no n8n requests.
const track=document.querySelector("#live-track"),status=document.querySelector("#live-status"),weatherBadge=document.querySelector("#live-weather"),weatherPrompt=document.querySelector("#weather-permission"),menu=document.querySelector("#menu-overlay"),score=document.querySelector("#score-overlay"),allow=document.querySelector("#weather-allow"),skip=document.querySelector("#weather-skip"),settingsButton=document.querySelector("#live-settings");
const TTL=900000,now=()=>Date.now(), read=k=>{try{return JSON.parse(localStorage.getItem("daisy-live-"+k)||"null")}catch{return null}},write=(k,v)=>{try{localStorage.setItem("daisy-live-"+k,JSON.stringify(v))}catch{}};
const trim=s=>String(s||"").replace(/\s+/g," ").trim(),link=s=>{try{const u=new URL(s);return u.protocol==="https:"?u.href:null}catch{return null}};
async function json(url){const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);try{const r=await fetch(url,{signal:c.signal,credentials:"omit",referrerPolicy:"no-referrer"});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}}
async function cached(k,fn,ttl=TTL,maxAge=7200000){const c=read(k);if(c&&now()-c.at<ttl&&Array.isArray(c.items))return c.items;try{const items=await fn();if(!items.length)throw Error("empty");write(k,{at:now(),items});return items}catch{return c&&now()-c.at<maxAge&&Array.isArray(c.items)?c.items:[]}}
const LEAGUES=[["NFL",4391],["NHL",4380],["NBA",4387]];
function shuffled(values){const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const unique=values=>[...new Set(values)];
function formatSports(d,league,stamp=Date.now()){
 return (Array.isArray(d.events)?d.events:[]).filter(e=>{
  const date=Date.parse(e.dateEvent||"");
  return Number.isFinite(date)&&date<=stamp&&stamp-date<8*86400000&&e.intHomeScore!=null&&e.intAwayScore!=null&&String(e.intHomeScore).trim()!==""&&String(e.intAwayScore).trim()!==""&&Number.isFinite(Number(e.intHomeScore))&&Number.isFinite(Number(e.intAwayScore))&&e.strHomeTeam&&e.strAwayTeam;
 }).sort((a,b)=>Date.parse(b.dateEvent)-Date.parse(a.dateEvent)).slice(0,6).map(e=>({kind:"SPORTS",text:league+" "+e.strAwayTeam+" "+e.intAwayScore+" – "+e.strHomeTeam+" "+e.intHomeScore+" · "+e.dateEvent,url:"https://www.thesportsdb.com/event/"+encodeURIComponent(e.idEvent),source:"TheSportsDB · recent result, not live"}));
}
async function sports(){const result=await Promise.allSettled(LEAGUES.map(async ([league,id])=>formatSports(await json("https://www.thesportsdb.com/api/v1/json/123/eventspastleague.php?id="+id),league)));return result.flatMap(r=>r.status==="fulfilled"?r.value:[]);}
// Published-article links indexed by HN Search, rather than open-ended community posts.
const PUBLISHERS=[
 ["reuters.com","Reuters","NEWS"],["apnews.com","AP","NEWS"],["bbc.com","BBC","NEWS"],["bbc.co.uk","BBC","NEWS"],
 ["arstechnica.com","Ars Technica","TECH"],["theverge.com","The Verge","TECH"],["techcrunch.com","TechCrunch","TECH"],
 ["science.org","Science","SCIENCE"],["nature.com","Nature","SCIENCE"],["nasa.gov","NASA","SCIENCE"]
];
function formatHeadlines(rows,stamp=Date.now()){
 const seen=new Set(),out=[];
 for(const x of rows){
  if(!x?.url||!x.title||!Number.isFinite(x.created_at_i)||x.created_at_i*1000>stamp||stamp-x.created_at_i*1000>4*86400000)continue;
  if(/^(ask hn|show hn|tell hn|launch hn|who is hiring|poll):/i.test(x.title))continue;
  let u;try{u=new URL(x.url)}catch{continue;}
  if(u.protocol!=="https:")continue;
  const pub=PUBLISHERS.find(([domain])=>u.hostname===domain||u.hostname.endsWith("."+domain));
  if(!pub||seen.has(u.origin+u.pathname)||!u.pathname||u.pathname==="/"||/\.(pdf|zip)$/i.test(u.pathname))continue;
  seen.add(u.origin+u.pathname);
  out.push({kind:pub[2],text:trim(x.title),url:u.href,source:pub[1]+" (article link via HN Search; submitted title)"});
 }
 return out;
}
async function headlines(){
 const since=Math.floor((Date.now()-4*86400000)/1000);
 const querySets=[["reuters.com","apnews.com","bbc.com"],["arstechnica.com","theverge.com","techcrunch.com"],["science.org","nature.com","nasa.gov"]];
 const sources=unique(querySets.flatMap(set=>shuffled(set).slice(0,2)));
 const get=async(domain)=>{const params=new URLSearchParams({tags:"story",numericFilters:"created_at_i>"+since,hitsPerPage:40});if(domain){params.set("query",domain);params.set("restrictSearchableAttributes","url");}return (await json("https://hn.algolia.com/api/v1/search_by_date?"+params)).hits||[];};
 const result=await Promise.allSettled([...sources.map(get),get(null)]);
 const rows=result.flatMap(r=>r.status==="fulfilled"?r.value:[]);
 const articles=formatHeadlines(rows);
 const groups=["NEWS","TECH","SCIENCE"].map(k=>shuffled(articles.filter(x=>x.kind===k)));
 const out=[];for(let i=0;i<Math.max(0,...groups.map(g=>g.length));i++)for(const group of groups)if(group[i])out.push(group[i]);
 return out.slice(0,30);
}
const validCoords=c=>c&&Number.isFinite(c.lat)&&Number.isFinite(c.lon)&&Math.abs(c.lat)<=90&&Math.abs(c.lon)<=180;
const backyard={lat:40.7,lon:-80.1}; // Approximate Cranberry Township, PA, not player location.
let coords=read("location");if(!validCoords(coords))coords=null;
let wx=[],shared=[],news=[],busy=false,version=0,loading=true,index=0,lastKey="",items=[],advanceTimer=null,panFrame=null,locationPending=false;
const joke={kind:"DAISY",text:"Local dog demands more tennis balls"};
let sportsOffset=0,weatherOffset=0,promptAnswered=Boolean(read("weather-dialog-v1")),rotationReady=false,activeRotationCounts={sCount:0,wCount:0};
const rounded=(n,suffix)=>Number.isFinite(n)?Math.round(n)+suffix:null;
function condition(code){
 if(!Number.isFinite(code))return "Conditions unknown";
 return code===0?"Clear":code===1?"Mostly clear":code===2?"Partly cloudy":code===3?"Cloudy":code<=48?"Fog":code<=57?"Drizzle":code<=67?"Rain":code<=77?"Snow":code<=82?"Showers":code<=86?"Snow showers":"Thunderstorms";
}
function formatWeather(d,label){
 const c=d.current||{},daily=d.daily||{},temp=rounded(c.temperature_2m,"°F");if(!temp)return [];
 const item=(text,extra={})=>({kind:"WEATHER",text:label+" · "+text,url:"https://open-meteo.com/",source:"Open-Meteo (CC BY 4.0; rounded values)",...extra});
 const out=[item(temp+" · "+condition(c.weather_code),{badge:temp,location:label})];
 const details=[Number.isFinite(c.apparent_temperature)?"Feels "+rounded(c.apparent_temperature,"°F"):null,Number.isFinite(c.wind_speed_10m)?"Wind "+rounded(c.wind_speed_10m," mph"):null,Number.isFinite(c.relative_humidity_2m)?"Humidity "+rounded(c.relative_humidity_2m,"%"):null].filter(Boolean);
 if(details.length)out.push(item(details.join(" · ")));
 const hi=rounded(daily.temperature_2m_max?.[0],"°F"),lo=rounded(daily.temperature_2m_min?.[0],"°F"),pop=rounded(daily.precipitation_probability_max?.[0],"%");
 const today=[hi&&lo?"Today H "+hi+" / L "+lo:null,pop?"Precip "+pop:null].filter(Boolean);
 if(today.length)out.push(item(today.join(" · ")));
 const nextHi=rounded(daily.temperature_2m_max?.[1],"°F"),nextLo=rounded(daily.temperature_2m_min?.[1],"°F"),nextPop=rounded(daily.precipitation_probability_max?.[1],"%");
 if(nextHi&&nextLo)out.push(item("Tomorrow H "+nextHi+" / L "+nextLo+(nextPop?" · Precip "+nextPop:"")));
 return out;
}
async function weather(c,label){
 const p=new URLSearchParams({latitude:String(c.lat),longitude:String(c.lon),current:"temperature_2m,weather_code,apparent_temperature,relative_humidity_2m,wind_speed_10m",daily:"temperature_2m_max,temperature_2m_min,precipitation_probability_max",forecast_days:"2",timezone:"auto",temperature_unit:"fahrenheit",wind_speed_unit:"mph"});
 return formatWeather(await json("https://api.open-meteo.com/v1/forecast?"+p),label);
}
function buildRotation(headlines,sportsRows,weatherRows,sOffset=0,wOffset=0){
 const out=[];let sCount=0,wCount=0,saidDaisy=false;
 const addSport=()=>{if(sCount<sportsRows.length){out.push(sportsRows[(sOffset+sCount)%sportsRows.length]);sCount++;}};
 const addWeather=()=>{if(wCount<weatherRows.length){out.push(weatherRows[(wOffset+wCount)%weatherRows.length]);wCount++;}};
 // Open with weather and a score, then keep the majority of slots for articles.
 addWeather();addSport();
 const sportBudget=headlines.length?Math.max(1,Math.floor(headlines.length/5)):3;
 const weatherBudget=headlines.length?Math.max(1,Math.floor(headlines.length/10)):1;
 if(!headlines.length){while(sCount<Math.min(sportBudget,sportsRows.length))addSport();}
 for(let i=0;i<headlines.length;i++){
  out.push(headlines[i]);
  if((i+1)%5===0&&sCount<sportBudget)addSport();
  if((i+1)%10===0&&wCount<weatherBudget)addWeather();
  if(i===9){out.push(joke);saidDaisy=true;}
 }
 if(!saidDaisy)out.push(joke);
 return {out,sCount,wCount};
}
function makeItems(){
 const result=buildRotation(news,shared.filter(x=>x.kind==="SPORTS"),wx,sportsOffset,weatherOffset);
 activeRotationCounts={sCount:result.sCount,wCount:result.wCount};
 return result.out;
}
function nextCycle(){
 sportsOffset+=activeRotationCounts.sCount;weatherOffset+=activeRotationCounts.wCount;news=shuffled(news);items=makeItems();
}
function show(i){
 if(!track||!items.length)return;index=(i+items.length)%items.length;const item=items[index];lastKey=item.kind+item.text;
 const url=link(item.url),el=document.createElement(url?"a":"span");el.className="live-item";el.dataset.kind=item.kind;
 if(url){el.href=url;el.target="_blank";el.rel="noopener noreferrer";el.title=item.source||item.kind;}
 const tag=document.createElement("b");tag.className="live-category";tag.textContent=item.kind;
 const viewport=document.createElement("span");viewport.className="live-message-window";
 const msg=document.createElement("span");msg.className="live-message";msg.textContent=trim(item.text);
 viewport.append(msg);el.append(tag,viewport);track.replaceChildren(el);
 clearTimeout(advanceTimer);if(panFrame!==null)cancelAnimationFrame(panFrame);
 const advance=()=>{if(track.firstChild!==el)return;if(index===items.length-1){nextCycle();show(0);}else show(index+1);};
 // Native scroll only. Advance from the animation's completion, never a competing deadline.
 // A clipped headline is measured after layout and scrolled to its actual right edge.
 panFrame=requestAnimationFrame(()=>{
   if(track.firstChild!==el)return;
   viewport.scrollLeft=0;
   const overflow=Math.max(0,Math.ceil(viewport.scrollWidth-viewport.clientWidth),Math.ceil(msg.getBoundingClientRect().width-viewport.clientWidth));
   const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
   if(overflow<=1){advanceTimer=setTimeout(advance,6500);return;}
   if(reduced){advanceTimer=setTimeout(advance,Math.max(9000,4000+item.text.length*80));return;}
   const duration=Math.max(2500,overflow/24*1000);
   let elapsed=0,previous=null;
   const step=t=>{
    if(track.firstChild!==el)return;
    if(previous!==null&&!document.hidden)elapsed+=Math.min(100,Math.max(0,t-previous));previous=t;
    const progress=Math.max(0,Math.min(1,(elapsed-2200)/duration));
    const maxScroll=Math.max(0,viewport.scrollWidth-viewport.clientWidth);
    viewport.scrollLeft=Math.ceil(progress*maxScroll);
    if(progress<1){panFrame=requestAnimationFrame(step);return;}
    viewport.scrollLeft=maxScroll;
    // Let the last words sit on screen before switching.
    advanceTimer=setTimeout(advance,2400);
   };
   panFrame=requestAnimationFrame(step);
 });
}
function render(force=false){
 if(!track)return;
 const first=wx[0];weatherBadge.textContent=first?.badge?(first.location==="Near you"?"":"YARD ")+first.badge:(loading?"WX …":"WX —");weatherBadge.title=first?.text||"Weather";weatherBadge.setAttribute("aria-label",first?.text||"Weather unavailable");
 // Feed updates are picked up on the next complete rotation, never mid-headline.
 if(!rotationReady)return;
 if(force||!items.length){items=makeItems();show(0);}
}
function paintLocation(){
 allow.textContent=locationPending?"Locating…":coords?"Use my current location":"Enable local weather";
 allow.disabled=locationPending||!navigator.geolocation;
 status.textContent=locationPending?"Requesting location…":coords?(loading?"Loading local weather…":wx[0]?.location==="Near you"?"Local weather enabled":"Local forecast unavailable"):"Showing backyard weather";
}
async function refresh(forceWeather=false){
 if(busy)return;busy=true;const c=coords,v=version;
 try{
 const target=c||backyard,label=c?"Near you":"Backyard (PA)";
 const key="wx-v4-"+target.lat+"-"+target.lon+"-"+label;
 const weatherTask=cached(key,()=>weather(target,label),forceWeather?0:TTL,3600000).then(async rows=>{
   if(v!==version)return;
   if(!rows.length&&c){rows=await cached("wx-v4-backyard",()=>weather(backyard,"Backyard (PA)"),TTL,3600000);}
   if(v!==version)return;wx=rows;loading=false;paintLocation();render();
 });
 const sportsTask=cached("sports-v2",sports,300000,3600000).then(rows=>{if(JSON.stringify(rows)!==JSON.stringify(shared)&&rows.some(x=>!shared.some(y=>y.url===x.url&&y.text===x.text)))shared=shuffled(rows);else if(!rows.length)shared=[];render();});
 const newsTask=cached("publisher-headlines-v2",headlines,600000,7200000).then(rows=>{if(rows.some(x=>!news.some(y=>y.url===x.url)))news=shuffled(rows);else if(!rows.length)news=[];render();});
 await Promise.allSettled([weatherTask,sportsTask,newsTask]);
 if(v===version&&!rotationReady){rotationReady=true;render(true);}
 }finally{busy=false;if(v!==version)refresh(true);}
}
function completeWeatherChoice(choice){
 promptAnswered=true;write("weather-dialog-v1",true);write("weather-choice",choice);weatherPrompt.hidden=true;
}
function locate(){
 if(locationPending)return;if(!navigator.geolocation){status.textContent="Location unavailable; use backyard weather instead.";return;}
 locationPending=true;const requestVersion=++version;paintLocation();
 navigator.geolocation.getCurrentPosition(p=>{
  if(requestVersion!==version)return;
  const next={lat:Math.round(p.coords.latitude*10)/10,lon:Math.round(p.coords.longitude*10)/10};
  locationPending=false;if(!validCoords(next)){paintLocation();status.textContent="Location unavailable. Try again or use backyard weather.";return;}
  coords=next;write("location",coords);wx=[];loading=true;rotationReady=false;clearTimeout(advanceTimer);if(panFrame!==null)cancelAnimationFrame(panFrame);track.textContent="Updating weather…";completeWeatherChoice("local");paintLocation();render();refresh(true);
 },()=>{if(requestVersion!==version)return;locationPending=false;paintLocation();status.textContent="Location not shared. Try again or keep backyard weather.";},{enableHighAccuracy:false,timeout:12000,maximumAge:300000});
}
function useBackyard(){
 version++;locationPending=false;coords=null;write("location",null);wx=[];loading=true;rotationReady=false;clearTimeout(advanceTimer);if(panFrame!==null)cancelAnimationFrame(panFrame);track.textContent="Updating weather…";completeWeatherChoice("backyard");paintLocation();render();refresh(true);
}
function openWeather(){weatherPrompt.hidden=false;paintLocation();if(!allow.disabled)allow.focus({preventScroll:true});else skip.focus({preventScroll:true});}
function offerWeather(){
 const betweenRounds=menu.classList.contains("is-active")||score.classList.contains("is-active");
 settingsButton.disabled=!betweenRounds;
 if(!promptAnswered&&menu.classList.contains("is-active")&&weatherPrompt.hidden)openWeather();
}
allow.addEventListener("click",locate);skip.addEventListener("click",useBackyard);
settingsButton.addEventListener("click",()=>{if(!settingsButton.disabled)openWeather();});
const observer=new MutationObserver(offerWeather);observer.observe(menu,{attributes:true,attributeFilter:["class"]});observer.observe(score,{attributes:true,attributeFilter:["class"]});
paintLocation();render(true);refresh();offerWeather();
setInterval(()=>{if(!document.hidden)refresh()},300000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});

let resizeTimer;window.addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(rotationReady&&items.length)show(index);},120);});
