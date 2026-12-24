// Standalone browser mode; no n8n requests.
const track=document.querySelector("#live-track"),button=document.querySelector("#live-locate"),status=document.querySelector("#live-status");
const TTL=900000,now=()=>Date.now(), read=k=>{try{return JSON.parse(localStorage.getItem("daisy-live-"+k)||"null")}catch{return null}},write=(k,v)=>{try{localStorage.setItem("daisy-live-"+k,JSON.stringify(v))}catch{}};
const trim=s=>String(s||"").replace(/\s+/g," ").trim().slice(0,100),link=s=>{try{const u=new URL(s);return u.protocol==="https:"?u.href:null}catch{return null}};
async function json(url){const c=new AbortController(),t=setTimeout(()=>c.abort(),6500);try{const r=await fetch(url,{signal:c.signal,credentials:"omit",referrerPolicy:"no-referrer"});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}}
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
let coords=read("location"),wx=[],shared=[],news=[],busy=false,version=0;
const jokes=[{kind:"DAISY",text:"Local dog demands more tennis balls · FICTION"},{kind:"DAISY",text:"Backyard analysts upgrade zoomies forecast · FICTION"},{kind:"DAISY",text:"Squirrel surveillance continues · FICTION"}];
async function weather(c){const p=new URLSearchParams({latitude:String(c.lat),longitude:String(c.lon),current:"temperature_2m,weather_code",temperature_unit:"fahrenheit"});const d=await json("https://api.open-meteo.com/v1/forecast?"+p);if(!Number.isFinite(d.current?.temperature_2m))return [];const w=d.current.weather_code;const condition=w===0?"Clear":w<=2?"Partly cloudy":w===3?"Cloudy":w<=48?"Fog":w<=57?"Drizzle":w<=67?"Rain":w<=77?"Snow":w<=82?"Showers":w<=86?"Snow showers":"Thunderstorms";return [{kind:"WEATHER",text:"Near you "+Math.round(d.current.temperature_2m)+"°F · "+condition+" · Open-Meteo",url:"https://open-meteo.com/",source:"Open-Meteo (rounded temperature; CC BY 4.0)"}]}
function render(){if(!track)return;const group=document.createElement("div");group.className="live-group";for(const item of [...(wx.length?wx:[{kind:"WEATHER",text:coords?"Local weather unavailable":"Enable local weather on start screen"}]),...shared.filter(x=>x.kind==="SPORTS").slice(0,5),...(!shared.some(x=>x.kind==="SPORTS")?[{kind:"SPORTS",text:"Recent scores unavailable"}]:[]),...news.slice(0,5),...jokes]){if(!["WEATHER","TECH","SPORTS","MARKET","NEWS","SCIENCE","DAISY"].includes(item.kind)||!trim(item.text))continue;const url=link(item.url);const el=document.createElement(url?"a":"span");el.className="live-item";el.dataset.kind=item.kind;if(url){el.href=url;el.target="_blank";el.rel="noopener noreferrer";el.title=item.source||item.kind}const tag=document.createElement("b");tag.textContent=item.kind;el.append(tag,document.createTextNode(trim(item.text)));group.append(el)}const clone=group.cloneNode(true);clone.setAttribute("aria-hidden","true");clone.querySelectorAll("a").forEach(a=>a.tabIndex=-1);track.replaceChildren(group,clone);track.style.setProperty("--crawl",Math.max(25,group.scrollWidth/32)+"s")}
async function refresh(){
 if(busy)return;busy=true;const c=coords,v=version;
 try{
  // Independent requests and caches: one provider's failure must never block another.
  const weatherTask=(c?cached("wx-"+c.lat+"-"+c.lon,()=>weather(c),TTL,3600000):Promise.resolve([])).then(rows=>{if(v===version){wx=rows;if(c)status.textContent=wx.length?"Local weather enabled":"Weather unavailable";render();}});
  const sportsTask=cached("sports-v1",sports,TTL,3600000).then(rows=>{shared=rows;render();});
  const newsTask=cached("headlines-v2",headlines,1800000,7200000).then(rows=>{news=rows;render();});
  await Promise.allSettled([weatherTask,sportsTask,newsTask]);
 }finally{busy=false;if(v!==version)refresh();}
}
button?.addEventListener("click",()=>{if(coords){coords=null;version++;write("location",null);wx=[];button.textContent="Local weather";status.textContent="Optional location access";render();return}if(!navigator.geolocation){status.textContent="Location unavailable";return}button.disabled=true;navigator.geolocation.getCurrentPosition(p=>{coords={lat:Math.round(p.coords.latitude*10)/10,lon:Math.round(p.coords.longitude*10)/10};version++;write("location",coords);button.disabled=false;button.textContent="Clear location";refresh()},()=>{button.disabled=false;status.textContent="Location not shared"},{enableHighAccuracy:false,timeout:9000,maximumAge:600000})});
if(coords){button.textContent="Clear location";status.textContent="Using approximate location"}render();refresh();setInterval(()=>{if(!document.hidden)refresh()},TTL);document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});