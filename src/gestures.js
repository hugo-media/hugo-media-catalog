const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
export function priceFeedback(root){
  if(!motion())return;
  for(const node of root.querySelectorAll('.hp-sale-price,.hm-config-total strong,.hm-floating-purchase>strong,.hm-sheet .hm-done'))
    node.animate?.([{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'ease-out'});
}

// Handle image-only zoom without disabling browser zoom on the rest of the site.
export function zoomPhoto(dialog){
  const img=dialog.querySelector('img');
  let scale=1,x=0,y=0,gesture;
  const clamp=(n,max)=>Math.max(-max,Math.min(max,n));
  function paint(){
    x=clamp(x,img.clientWidth*(scale-1)/2);
    y=clamp(y,img.clientHeight*(scale-1)/2);
    img.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
  }
  function reset(){
    gesture=null;
    scale=1;x=y=0;paint();
  }
  function mid(a,b){
    return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
  }
  img.addEventListener('touchstart',e=>{
    const [a,b]=e.touches;
    if(b){
      const m=mid(a,b),r=img.getBoundingClientRect();
      gesture={m,scale,x,y,dx:m.x-r.left-r.width/2,dy:m.y-r.top-r.height/2};
    }else if(scale>1)gesture={sx:a.clientX,sy:a.clientY,x,y};
  },{passive:true});
  img.addEventListener('touchmove',e=>{
    const [a,b]=e.touches,g=gesture;
    if(!g)return;
    if(e.cancelable)e.preventDefault();
    if(b&&g.m){
      const m=mid(a,b);
      scale=Math.min(4,Math.max(1,g.scale*m.d/g.m.d));
      x=g.x+m.x-g.m.x+g.dx*(1-scale/g.scale);
      y=g.y+m.y-g.m.y+g.dy*(1-scale/g.scale);
    }else if(!g.m){x=g.x+a.clientX-g.sx;y=g.y+a.clientY-g.sy}
    paint();
  },{passive:false});
  img.addEventListener('touchend',e=>{
    const a=e.touches[0];
    gesture=a&&scale>1?{sx:a.clientX,sy:a.clientY,x,y}:null;
  },{passive:true});
  img.addEventListener('touchcancel',reset);
  img.addEventListener('dblclick',e=>{e.preventDefault();if(scale>1)reset();else{scale=2;paint()}});
  return {reset,zoomed:()=>scale>1};
}

export function imageLoading(root){
  const sync=img=>{
    if(img.matches('.hp-photo img'))img.classList.toggle('hm-wait-image',!img.complete);
  };
  root.addEventListener('load',e=>sync(e.target),true);
  root.addEventListener('error',e=>sync(e.target),true);
  return ()=>root.querySelectorAll('.hp-photo img').forEach(sync);
}
