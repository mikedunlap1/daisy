// Standalone browser mode; no n8n requests.
const track=document.querySelector("#live-track"),button=document.querySelector("#live-locate"),status=document.querySelector("#live-status"),clear=document.querySelector("#live-clear"),weatherBadge=document.querySelector("#live-weather");
const TTL=900000,now=()=>Date.now(), read=k=>{try{return JSON.parse(localStorage.getItem("daisy-live-"+k)||"null")}catch{return null}},write=(k,v)=>{try{localStorage.setItem("daisy-live-"+k,JSON.stringify(v))}catch{}};
const trim=s=>String(s||"").replace(/\s+/g," ").trim().slice(0,100),link=s=>{try{const u=new URL(s);return u.protocol==="https:"?u.href:null}catch{return null}};
async function json(url){const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);try{const r=await fetch(url,{signal:c.signal,credentials:"omit",referrerPolicy:"no-referrer"});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}}
async function cached(k,fn,ttl=TTL,maxAge=7200000){const c=read(k);if(c&&now()-c.at<ttl&&Array.isArray(c.items))return c.items;try{const items=await fn();if(!items.length)throw Error("empty");write(k,{at:now(),items});return items}catch{return c&&now()-c.at<maxAge&&Array.isArray(c.items)?c.items:[]}}
const LEAGUES=[["NFL",4391],["NHL",4380],["NBA",4387]];
function formatSports(d,league,stamp=Date.now()){
 return (Array.isArray(d.events)?d.events:[]).filter(e=>{
  const date=Date.parse(e.dateEvent||"");
  return Number.isFinite(date)&&date<=stamp&&stamp-date<8*86400000&&e.intHomeScore!=null&&e.intAwayScore!=null&&String(e.intHomeScore).trim()!==""&&String(e.intAwayScore).trim()!==""&&Number.isFinite(Number(e.intHomeScore))&&Number.isFinite(Number(e.intAwayScore))&&e.strHomeTeam&&e.strAwayTeam;
 }).slice(0,1).map(e=>({kind:"SPORTS",text:league+" "+e.strAwayTeam+" "+e.intAwayScore+" – "+e.strHomeTeam+" "+e.intHomeScore+" · "+e.dateEvent,url:"https://www.thesportsdb.com/event/"+encodeURIComponent(e.idEvent),source:"TheSportsDB · recent result, not live"}));
}
async function sports(){const result=await Promise.allSettled(LEAGUES.map(async ([league,id])=>formatSports(await json("https://www.thesportsdb.com/api/v1/json/123/eventspastleague.php?id="+id),league)));return result.flatMap(r=>r.status==="fulfilled"?r.value:[]);}
const HN="https://hacker-news.firebaseio.com/v0/";
function formatHeadlines(rows,stamp=Date.now()){
 return rows.filter(x=>x?.type==="story"&&!x.dead&&!x.deleted&&x.title&&Number.isFinite(x.time)&&stamp-x.time*1000<259200000&&x.time*1000<=stamp).slice(0,5).map(x=>({kind:"TECH",text:trim(x.title),url:"https://news.ycombinator.com/item?id="+x.id,source:"Hacker News"}));
}
async function headlines(){const ids=await json(HN+"topstories.json");if(!Array.isArray(ids))return [];const rows=await Promise.allSettled(ids.slice(0,10).map(id=>json(HN+"item/"+id+".json")));return formatHeadlines(rows.filter(r=>r.status==="fulfilled").map(r=>r.value));}
const validCoords=c=>c&&Number.isFinite(c.lat)&&Number.isFinite(c.lon)&&Math.abs(c.lat)<=90&&Math.abs(c.lon)<=180;
const backyard={lat:40.7,lon:-80.1}; // Approximate Cranberry Township, PA, not player location.
let coords=read("location");if(!validCoords(coords))coords=null;
let wx=[],shared=[],news=[],busy=false,version=0,loading=true,index=0,lastKey="",items=[],advanceTimer=null,locationPending=false;
const joke={kind:"DAISY",text:"Local dog demands more tennis balls"};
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
function makeItems(){
 const out=[];const sportsRows=shared.filter(x=>x.kind==="SPORTS").slice(0,3),headlines=news.slice(0,4);
 // Interleave forecasts with other content so weather repeats throughout the cycle.
 const weatherRows=wx.length?wx:[{kind:"WEATHER",text:loading?"Getting weather…":"Weather currently unavailable"}];
 for(let i=0;i<Math.max(weatherRows.length,sportsRows.length,headlines.length);i++){if(weatherRows[i])out.push(weatherRows[i]);if(sportsRows[i])out.push(sportsRows[i]);if(headlines[i])out.push(headlines[i]);}
 if(!sportsRows.length&&!busy)out.push({kind:"SPORTS",text:"Recent scores unavailable"});
 out.push(joke);return out;
}
function show(i){
 if(!track||!items.length)return;index=(i+items.length)%items.length;const item=items[index];lastKey=item.kind+item.text;
 const url=link(item.url),el=document.createElement(url?"a":"span");el.className="live-item";el.dataset.kind=item.kind;
 if(url){el.href=url;el.target="_blank";el.rel="noopener noreferrer";el.title=item.source||item.kind;}
 const tag=document.createElement("b");tag.className="live-category";tag.textContent=item.kind;
 const viewport=document.createElement("span");viewport.className="live-message-window";
 const msg=document.createElement("span");msg.className="live-message";msg.textContent=trim(item.text);
 viewport.append(msg);el.append(tag,viewport);track.replaceChildren(el);
 clearTimeout(advanceTimer);
 // Hold short headlines still. Only pan text that cannot fit the available width.
 requestAnimationFrame(()=>{if(track.firstChild!==el)return;const overflow=Math.max(0,Math.ceil(msg.scrollWidth-viewport.clientWidth));if(overflow>2){msg.classList.add("overflowing");msg.style.setProperty("--pan",(-overflow)+"px");msg.style.setProperty("--pan-time",Math.max(2.5,overflow/22)+"s");}advanceTimer=setTimeout(()=>show(index+1),overflow>2?Math.max(7500,4500+overflow/22*1000):6500);});
}
function render(force=false){
 if(!track)return;items=makeItems();
 const first=wx[0];weatherBadge.textContent=first?.badge?(first.location==="Near you"?"":"YARD ")+first.badge:(loading?"WX …":"WX —");weatherBadge.title=first?.text||"Weather";weatherBadge.setAttribute("aria-label",first?.text||"Weather unavailable");
 const keep=items.findIndex(x=>x.kind+x.text===lastKey);if(force||keep<0||!track.firstChild)show(force?0:Math.max(0,keep));else index=keep;
}
function paintLocation(){button.textContent=locationPending?"Locating…":coords?"Refresh local weather":"Use my location";button.disabled=locationPending;clear.hidden=!coords;status.textContent=locationPending?"Requesting location…":coords?(loading?"Loading local weather…":wx[0]?.location==="Near you"?"Local weather enabled":"Local forecast unavailable"):"Showing backyard weather";}
async function refresh(forceWeather=false){
 if(busy)return;busy=true;const c=coords,v=version;
 try{
 const target=c||backyard,label=c?"Near you":"Backyard (PA)";
 const key="wx-v4-"+target.lat+"-"+target.lon+"-"+label;
 const weatherTask=cached(key,()=>weather(target,label),forceWeather?0:TTL,3600000).then(async rows=>{
   if(v!==version)return;
   if(!rows.length&&c){rows=await cached("wx-v4-backyard",()=>weather(backyard,"Backyard (PA)"),TTL,3600000);}
   if(v!==version)return;wx=rows;loading=false;paintLocation();render(true);
 });
 const sportsTask=cached("sports-v1",sports,TTL,3600000).then(rows=>{shared=rows;render();});
 const newsTask=cached("headlines-v2",headlines,1800000,7200000).then(rows=>{news=rows;render();});
 await Promise.allSettled([weatherTask,sportsTask,newsTask]);
 }finally{busy=false;if(v!==version)refresh(true);}
}
function locate(){
 if(locationPending)return;if(!navigator.geolocation){status.textContent="Location unavailable; using backyard weather";return;}
 locationPending=true;paintLocation();navigator.geolocation.getCurrentPosition(p=>{
  const next={lat:Math.round(p.coords.latitude*10)/10,lon:Math.round(p.coords.longitude*10)/10};
  locationPending=false;if(!validCoords(next)){paintLocation();return;}
  coords=next;version++;write("location",coords);wx=[];loading=true;paintLocation();render(true);refresh(true);
 },()=>{locationPending=false;paintLocation();status.textContent=coords?"Location refresh failed; using saved location":"Location not shared; showing backyard weather";},{enableHighAccuracy:false,timeout:12000,maximumAge:300000});
}
button?.addEventListener("click",locate);
clear?.addEventListener("click",()=>{coords=null;version++;write("location",null);wx=[];loading=true;paintLocation();render(true);refresh(true);});
paintLocation();render(true);refresh();
if(!coords&&navigator.permissions?.query){navigator.permissions.query({name:"geolocation"}).then(p=>{if(p.state==="granted"&&!coords)locate();}).catch(()=>{});}
setInterval(()=>{if(!document.hidden)refresh()},TTL);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});

let resizeTimer;window.addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(items.length)show(index);},120);});
