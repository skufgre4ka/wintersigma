let label,best=0,saved=0
try{best=saved=Number(localStorage.getItem('zimnik.best'))||0}catch{}
function save(){
  if(best>saved)try{localStorage.setItem('zimnik.best',String(best));saved=best}catch{}
}
window.addEventListener('pagehide',save)
export function score(s,dt,hit=false){
  if(!label){
    label=document.createElement('span');
    label.id='score';
    label.style.cssText='font-size:clamp(12px,1.35vw,22px);font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums';
    document.querySelector('#angle').after(label);
  }
  const angle=Math.min(70,Math.abs(s.slip)*180/Math.PI);
  const active=!hit&&angle>=8&&s.v>=6;
  if(hit){
    s.points=s.chain=s.grace=0;
  }else if(active){
    s.chain=(s.chain||0)+dt;
    s.grace=.75;
    const mult=Math.min(5,1+Math.floor(s.chain/2));
    s.points=(s.points||0)+dt*s.v*(angle-5)*.24*mult;
  }else{
    s.grace=Math.max(0,(s.grace||0)-dt);
    if(!s.grace)s.chain=0;
  }
  const total=Math.floor(s.points||0);
  best=Math.max(best,total); if(!active)save();
  const text='ЗАНОС  '+total+(s.grace?'  ×'+Math.min(5,1+Math.floor(s.chain/2)):best?'  ·  Рекорд '+best:'');
  if(label.textContent!==text)label.textContent=text;
  label.style.color=s.grace?'#ffb265':'#e5e3df';
  return total;
}
