// Fixed geometry keeps the tab strip usable while the optional icon CDN loads.
const icons = {
  home:'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  catalog:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  saved:'M12 21C10 19 2 14 2 8.5 2 3 8 1 12 6c4-5 10-3 10 2.5C22 14 14 19 12 21Z',
  cart:'M4 8h16l1 13H3zM8 10V6a4 4 0 1 1 8 0v4',
  compare:'M3 4h7v16H3zM14 4h7v16h-7z',
  channel:'M2 11 22 3l-5 18-6-5-3 3v-6l9-6-7 7',
  adjust:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z'
};
export const glyph = key => '<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>';
const tabs=['home','catalog','search','saved','cart'];
export function renderTabs(dock,lang,active,count){
  const names=lang==='pl'?['Start','Katalog','Szukaj','Ulubione','Wybór']:['Головна','Каталог','Пошук','Обране','Мій вибір'];
  const selected=tabs.indexOf(active);
  dock.style.setProperty('--tab',Math.max(0,selected));
  dock.classList.toggle('hm-no-tab',selected<0);
  dock.innerHTML=tabs.map((key,i)=>'<button type="button" data-tab="'+key+'" aria-current="'+(i===selected?'page':'false')+'">'+
    glyph(key)+'<span>'+names[i]+'</span>'+(key==='cart'&&count?'<b>'+count+'</b>':'')+'</button>').join('');
}

// Independent snapshots for the catalog, search results and saved products.
export function tabMemory(){
  const pages=new Map();
  return {
    save(key,{cat,filters,sort,search,scroll}){
      if(tabs.includes(key))pages.set(key,{cat,filters:{...filters},sort,search,scroll});
    },
    read(key){
      const page=pages.get(key);
      return page?{...page,filters:{...page.filters}}:
        {cat:-1,filters:key==='saved'?{saved:true}:{},search:'',sort:'newest',scroll:0};
    }
  };
}

export function mobileInterface(root){
  const narrow=matchMedia('(max-width:760px)');
  const less=matchMedia('(prefers-reduced-motion: reduce)');
  const find=s=>root.querySelector(s);
  const label=(uk,pl)=>document.documentElement.lang==='pl'?pl:uk;
  const dialog=document.createElement('dialog');
  dialog.className='hm-sheet';
  dialog.setAttribute('aria-labelledby','hm-sheet-title');
  dialog.innerHTML='<header><button type="button" class="hm-handle" aria-expanded="false"></button><h2 id="hm-sheet-title"></h2><button class="hm-dismiss" type="button">×</button></header><div class="hm-sheet-scroll"></div><footer><button type="button" class="hm-done"></button></footer>';
  root.append(dialog);
  root.classList.toggle('hm-has-sheet',Boolean(dialog.showModal));
  const body=find('.hm-sheet-scroll'),grip=find('.hm-handle'),done=find('.hm-done');
  let placeholder,trigger,kind='',reopen;
  const motion=(el,frames,ms=260)=>{
    if(!less.matches && narrow.matches)el?.animate?.(frames,{duration:ms,easing:'cubic-bezier(.2,.8,.25,1)'});
  };
  function expand(full){
    dialog.classList.toggle('hm-full',full);
    grip.setAttribute('aria-expanded',String(full));
    grip.setAttribute('aria-label',full?label('Згорнути','Zwiń'):label('Розгорнути','Rozwiń'));
  }
  function updateDone(){
    if(!kind)return;
    const total=body.querySelector('.hm-config-total strong')?.textContent;
    done.textContent=kind==='filter'?label('Показати ','Pokaż ')+find('#hp-results').textContent:
      label('Готово','Gotowe')+(total?' · '+total:'');
  }
  function close(restore=true){
    if(!kind)return;
    kind='';
    if(dialog.open)dialog.close();
    if(body.firstElementChild)placeholder.replaceWith(body.firstElementChild);
    document.documentElement.classList.remove('hm-sheet-open');
    trigger?.setAttribute('aria-expanded','false');
    if(restore)trigger?.focus({preventScroll:true});
  }
  function open(type,from,prior){
    const filter=type==='filter';
    const panel=find(filter?'.hp-filters':'#hm-product-checkout');
    if(!narrow.matches||!panel||kind||!dialog.showModal)return false;
    kind=type;
    trigger=from;
    placeholder=document.createComment(type);
    panel.replaceWith(placeholder);
    body.replaceChildren(panel);
    trigger?.setAttribute('aria-expanded','true');
    find('#hm-sheet-title').textContent=filter?label('Фільтри','Filtry'):label('Комплектація','Konfiguracja');
    find('.hm-dismiss').setAttribute('aria-label',label('Закрити','Zamknij'));
    expand(prior?.full??false);
    updateDone();
    document.documentElement.classList.add('hm-sheet-open');
    dialog.showModal();
    body.scrollTop=prior?.y||0;
    if(!prior)motion(dialog,[{transform:'translateY(100%)'},{transform:'translateY(0)'}]);
    return true;
  }
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.onclick=e=>{if(e.target===dialog && e.clientY<dialog.getBoundingClientRect().top)close()};
  find('.hm-dismiss').onclick=done.onclick=()=>close();
  let start,dragged=false;
  const head=dialog.querySelector('header');
  head.onpointerdown=e=>{
    if(e.target.closest('.hm-dismiss'))return;
    start=e.clientY;dragged=false;
    e.target.setPointerCapture(e.pointerId);
  };
  head.onpointermove=e=>{
    if(start===undefined)return;
    const dy=e.clientY-start;
    if(Math.abs(dy)>7)dragged=true;
    if(!less.matches)dialog.style.transform='translateY('+Math.max(0,dy)+'px)';
  };
  head.onpointerup=e=>{
    if(start===undefined)return;
    const dy=e.clientY-start;
    start=undefined;dialog.style.transform='';
    if(dy>80)close();
    else if(Math.abs(dy)>26)expand(dy<0);
  };
  head.onpointercancel=()=>{start=undefined;dialog.style.transform=''};
  grip.onclick=e=>{if(!dragged||!e.detail)expand(!dialog.classList.contains('hm-full'))};
  body.onfocusin=e=>{if(e.target.matches('input[type=number]'))expand(true)};
  function sync(){
    if(!narrow.matches)close(false);
    if(!dialog.showModal)return;
    const details=find('#hm-configuration-details');
    if(details){
      details.open=!narrow.matches;
      const summary=details.querySelector('summary');
      if(narrow.matches)summary.setAttribute('aria-haspopup','dialog');
      else summary.removeAttribute('aria-haspopup');
    }
  }
  narrow.addEventListener('change',sync);
  return {
    narrow,
    updateDone,
    beforeRender(){
      if(kind==='config')reopen={id:find('[data-detail-product]')?.dataset.detailProduct,y:body.scrollTop,
        full:dialog.classList.contains('hm-full'),source:trigger?.matches('.hm-jump button')?'.hm-jump [data-jump-config]':trigger?.matches('.hm-adjust')?'.hm-adjust':'#hm-configuration-details summary'};
      close(false);
    },
    afterRender(){
      const details=find('#hm-configuration-details');
      if(details){
        const dock=find('.hm-floating-purchase');
        if(dialog.showModal && dock?.querySelector('button[data-order-one]:enabled')){
          const button=document.createElement('button');
          button.type='button';button.className='hm-adjust';button.dataset.jumpConfig='';
          button.setAttribute('aria-label',label('Налаштувати комплектацію','Dostosuj konfigurację'));
          button.setAttribute('aria-haspopup','dialog');
          button.innerHTML=glyph('adjust')+'<span>'+label('Комплект','Opcje')+'</span>';
          dock.querySelector('strong').after(button);
        }
        if(narrow.matches)sync();
        if(reopen && reopen.id===find('[data-detail-product]')?.dataset.detailProduct)
          open('config',find(reopen.source),reopen);
      }
      reopen=null;
    },
    handle(e){
      if(!narrow.matches||!root.classList.contains('hp-storefront'))return false;
      const filter=e.target.closest('#hp-filter-toggle');
      const config=e.target.closest('[data-jump-config],#hm-configuration-details summary');
      if((filter||config)&&open(filter?'filter':'config',filter||config)){
        e.preventDefault();return true;
      }
      return Boolean(e.target.closest('.hm-sheet header,.hm-sheet footer'));
    },
    transition(detail=false){
      motion(find(detail?'.hp-detail-page':'#hp-content > :first-child'),[{opacity:.45,translate:'0 7px'},{opacity:1,translate:'0 0'}],220);
      if(detail)motion(find('.hp-gallery-panel .hp-photo img'),[{scale:'.9'},{scale:'1'}],320);
    },
    get filtering(){return kind==='filter'}
  };
}
