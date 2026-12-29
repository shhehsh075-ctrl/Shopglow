// Free ShopGlow lead discovery backend. Deploy as a Cloudflare Worker.
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json; charset=utf-8"}});
const clean=v=>String(v??"").trim();
const tagRules=[
 {keys:["clothing","boutique","fashion","apparel"],selector:'["shop"~"^(clothes|fashion|boutique)$"]'},
 {keys:["shoe","footwear"],selector:'["shop"~"^(shoes|shoe_repair)$"]'},
 {keys:["jewel","watch"],selector:'["shop"~"^(jewelry|watches)$"]'},
 {keys:["beauty","cosmetic"],selector:'["shop"~"^(beauty|cosmetics)$"]'},
 {keys:["furniture","home decor","decor"],selector:'["shop"~"^(furniture|interior_decoration|houseware)$"]'},
 {keys:["gift","flower"],selector:'["shop"~"^(gift|florist)$"]'},
 {keys:["restaurant","cafe","coffee","food"],selector:'["amenity"~"^(restaurant|cafe|fast_food)$"]'},
 {keys:["salon","hair"],selector:'["shop"~"^(hairdresser|beauty)$"]'}
];
function selectorFor(category){const c=category.toLowerCase();return (tagRules.find(r=>r.keys.some(k=>c.includes(k)))||{selector:'["shop"]'}).selector}
function hasWebsite(t){return !!(t.website||t["contact:website"]||t["url"])}
function phoneOf(t){return clean(t.phone||t["contact:phone"]||t["contact:mobile"])}
function addressOf(t){const street=[t["addr:housenumber"],t["addr:street"]].filter(Boolean).join(" ");return [street,t["addr:city"]||t["addr:town"]||t["addr:village"],t["addr:state"]||t["addr:postcode"]].filter(Boolean).join(", ")}
function socialOf(t){return clean(t["contact:instagram"]||t["contact:facebook"]||t["contact:tiktok"]||t["contact:twitter"]||t["instagram"]||t["facebook"])}
function mapUrl(e){return "https://www.openstreetmap.org/"+(e.type==="node"?"node":e.type==="way"?"way":"relation")+"/"+e.id}
export default {async fetch(request){
 const url=new URL(request.url);if(request.method==="OPTIONS")return new Response(null,{headers:cors});
 if(url.pathname!=="/search")return json({error:"Not found."},404);if(request.method!=="POST")return json({error:"Use POST."},405);
 let input;try{input=await request.json()}catch{return json({error:"Invalid JSON."},400)}
 const state=clean(input.state),city=clean(input.city),category=clean(input.category);const target=Math.min(100,Math.max(1,Number(input.target)||20));
 if(!state||!category)return json({error:"State and business type are required."},400);
 try{
  const query=[city,state,"USA"].filter(Boolean).join(", ");
  const geo=await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&country=United%20States&q="+encodeURIComponent(query),{headers:{"User-Agent":"ShopGlowLeadFinder/1.0 (public business discovery)","Accept-Language":"en"}});
  if(!geo.ok)return json({error:"Free geocoding service is temporarily unavailable."},502);
  const places=await geo.json();if(!places.length)return json({error:"Could not locate that state or city."},404);
  const area=places[0];const s=selectorFor(category);const areaId=Number(area.osm_id)+(area.osm_type==="relation"?3600000000:area.osm_type==="way"?2400000000:0);
  const q='[out:json][timeout:45];area('+areaId+')->.searchArea;(nwr(area.searchArea)'+s+'["name"]["phone"];);out center tags;';
  const over=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded;charset=UTF-8","User-Agent":"ShopGlowLeadFinder/1.0"},body:"data="+encodeURIComponent(q)});
  if(!over.ok)return json({error:"Free map search is busy. Try again later or narrow the city."},503);
  const data=await over.json();const elements=Array.isArray(data.elements)?data.elements:[];
  const unique=new Map();for(const e of elements){const t=e.tags||{};const name=clean(t.name),phone=phoneOf(t),address=addressOf(t);if(!name||!phone||!address||hasWebsite(t))continue;
   const key=(name+"|"+address+"|"+phone).toLowerCase();if(unique.has(key))continue;
   unique.set(key,{placeId:String(e.id),name,address,phone,social:socialOf(t),website:"",mapsUrl:mapUrl(e),source:"OpenStreetMap"});
  }
  const leads=[...unique.values()].slice(0,target);
  const targetMet=leads.length>=target;
  return json({target,targetMet,checked:elements.length,found:unique.size,leads:targetMet?leads:[],note:"No website is listed in the OpenStreetMap record; verify manually. Results are withheld unless the full target is met."});
 }catch(e){return json({error:"Search failed. The free map service may be temporarily unavailable."},502)}
}};
