// A comparable is a manually verified public offer for the same configuration and condition.
export const evidenceKeys=['wearUk','wearPl','caseScore','batteryHealth','ssdHealth','testPorts','testCooling','checkedOn','marketPrice','marketSource','marketDate','marketMatched'];
export function validDay(value){
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value;
}
export function comparison(p,today){
  const price=Number(p.marketPrice);
  if(p.marketMatched!=='true'||!Number.isFinite(price)||price<=0||price>10000000||
    !validDay(p.marketDate)||p.marketDate>today)return null;
  try{
    const url=new URL(p.marketSource);
    if(url.protocol!=='https:'||url.username||url.password||!url.hostname.includes('.')||url.hostname.endsWith('.local')||
       url.hostname==='hugomedia.pl'||url.hostname.endsWith('.hugomedia.pl')||url.href.length>500)return null;
    const age=(Date.parse(today)-Date.parse(p.marketDate))/86400000;
    return {price,href:url.href,host:url.hostname.replace(/^www\./,''),age,date:p.marketDate};
  }catch{return null}
}
export function validateEvidence(p,today,invalid){
  for(const name of ['wearUk','wearPl'])if(String(p[name]??'').length>500)invalid(name);
  for(const name of ['caseScore','batteryHealth','ssdHealth']){
    const value=String(p[name]??'').trim();
    if(value&&(!/^\d{1,3}$/.test(value)||Number(value)>(name==='caseScore'?10:100)))invalid(name);
  }
  for(const name of ['testPorts','testCooling'])if(!['','pass','issue'].includes(p[name]||''))invalid(name);
  if(p.checkedOn&&(!validDay(p.checkedOn)||p.checkedOn>today))invalid('checkedOn');
  if(p.marketMatched==='true'&&!comparison(p,today))invalid('marketSource');
}
