// Vyrlo landing page: the demo stream, the scroll story and the live download link. No libraries.
document.documentElement.classList.add('js');
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const svgUse=id=>`<svg viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><use href="#${id}"/></svg>`;
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// Demo content: one made-up variety stream (2:48:10) and the five clips Vyrlo found in it.
const LENGTH=2*3600+48*60+10;
const CLIPS=[
 {at:.08,w:.035,scene:'s-game',tpl:'Cam Split',len:'0:42',title:'He bet chat he could do it blind',hook:'He bet chat he could do it blind',cap:'NO WAY he hit that',hit:1},
 {at:.235,w:.04,scene:'s-chat',tpl:'Context Hit',len:'0:58',title:'The fridge story nobody asked for',hook:'The fridge story nobody asked for',cap:'and the FRIDGE was open',hit:2,look:'t-context'},
 {at:.43,w:.035,scene:'s-pod',tpl:'Reaction Context',len:'0:51',title:'Guest says the quiet part out loud',hook:'He really said it on air',cap:'I said WHAT I said',hit:2},
 {at:.655,w:.03,scene:'s-cook',tpl:'Boxed Word',len:'0:37',title:'The pan was not ready',hook:'The pan was NOT ready',cap:'wait wait WAIT',hit:2,look:'t-boxed'},
 {at:.86,w:.04,scene:'s-irl',tpl:'Neon Phrase',len:'1:02',title:'A stranger joined the stream',hook:'A stranger joined the stream',cap:'bro is LIVE right now',hit:2,look:'t-neon'},
];
const clock=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return `${h}:${String(m).padStart(2,'0')}:${String(x).padStart(2,'0')}`;};
const art=(c,{look=c.look||'',cap=c.cap,hit=c.hit,hook=c.hook,cls=''}={})=>{
 const words=cap.split(' ').map((w,i)=>`<span style="--i:${i}"${i===hit?' class="hit"':''}>${esc(w)}</span>`).join('');
 return `<div class="clip-art ${look} ${cls}">${svgUse(c.scene)}${hook?`<div class="hook"><span>${esc(hook)}</span></div>`:''}<div class="cap">${words}</div></div>`;
};
const mount=(slot,html,attr)=>{const t=document.createElement('template');t.innerHTML=html;const el=t.content.firstElementChild;el.setAttribute(attr,'');el.classList.add('play');slot.replaceWith(el);return el;};
const replay=el=>{el.classList.remove('play');void el.offsetWidth;el.classList.add('play');};

// Hero: the waveform, the five moments and the clips they become.
(()=>{
 const wave=$('[data-wave]'),list=$('[data-clips]'),ph=$('.playhead',wave),phTime=$('[data-ph]'),found=$('[data-found]');
 const N=window.innerWidth<600?70:150;let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const bars=[];
 for(let i=0;i<N;i++){
  const x=i/N,near=Math.max(...CLIPS.map(c=>Math.max(0,1-Math.abs(x-(c.at+c.w/2))/0.05)));
  const h=Math.min(100,18+rnd()*38+Math.sin(i/5)*8+near*55);
  const b=document.createElement('i');b.style.setProperty('--h',h+'%');wave.insertBefore(b,ph);bars.push(b);
 }
 const moments=CLIPS.map((c,i)=>{const m=document.createElement('span');m.className='moment';m.style.left=c.at*100+'%';m.style.width=c.w*100+'%';m.innerHTML=`<b>${String(i+1).padStart(2,'0')}</b>`;wave.appendChild(m);return m;});
 list.innerHTML=CLIPS.map((c,i)=>`<li class="clip" style="--x:${c.at+c.w/2}">${art(c)}<div class="slate"><b>Clip ${String(i+1).padStart(2,'0')}</b><span>·</span><span class="num">${c.len}</span></div><span class="sl-tpl">${c.tpl}</span><h3>${esc(c.title)}</h3></li>`).join('');
 const items=$$('.clip',list),arts=items.map(li=>$('.clip-art',li));
 const show=(k)=>{items.forEach((li,i)=>{li.classList.toggle('up',i<k);li.classList.toggle('cur',i===k-1);});moments.forEach((m,i)=>m.classList.toggle('lit',i<k));found.textContent=k;
  bars.forEach((b,i)=>{const x=i/N;b.classList.toggle('lit',CLIPS.slice(0,k).some(c=>x>=c.at&&x<=c.at+c.w));});};
 if(still){show(5);ph.style.transform=`translateX(${wave.clientWidth}px)`;phTime.textContent=clock(LENGTH);return;}
 const DUR=9000,HOLD=2600;let start=null,shown=0,visible=true;
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;}).observe(wave);
 const tick=t=>{
  if(!visible){start=null;requestAnimationFrame(tick);return;}
  if(start===null)start=t-(shown?CLIPS[shown-1].at*DUR:0);
  const p=Math.min(1,(t-start)/DUR),w=wave.clientWidth;
  ph.style.transform=`translateX(${p*w}px)`;phTime.textContent=clock(p*LENGTH);
  const k=CLIPS.filter(c=>p>=c.at+c.w).length;
  if(k!==shown){shown=k;show(k);if(k)replay(arts[k-1]);}
  if(t-start>DUR+HOLD){start=null;shown=0;show(0);start=t;}
  requestAnimationFrame(tick);
 };
 requestAnimationFrame(tick);
})();

// Scroll story: the step in view picks the frame's scene; each scene plays its own moment.
const TEMPLATES=[
 {name:'Cam Split',scene:'s-game',look:''},
 {name:'Context Hit',scene:'s-chat',look:'t-context'},
 {name:'Boxed Word',scene:'s-cook',look:'t-boxed'},
 {name:'Neon Phrase',scene:'s-irl',look:'t-neon'},
 {name:'Meme Reveal',scene:'s-pod',look:'t-meme'},
 {name:'Letterbox Raw',scene:'s-game',look:'t-letter'},
];
const CAPSTYLES=[{name:'Creator pop',look:''},{name:'Boxed yellow',look:'c-boxed'},{name:'Neon phrase',look:'c-neon'},{name:'Clean',look:'c-clean'}];
const LINE='okay chat NO WAY he hit that are you serious'.split(' ');

const scenes={
 1(sc){ // type the link, press Find clips
  const t=$('[data-typed]',sc),full=t.dataset.typed,btn=$('.btn',sc);t.textContent='';
  if(still){t.textContent=full;return;}
  let i=0,later;const id=setInterval(()=>{t.textContent=full.slice(0,++i);if(i>=full.length){clearInterval(id);later=setTimeout(()=>btn.classList.add('press'),300);}},38);
  return()=>{clearInterval(id);clearTimeout(later);btn.classList.remove('press');};
 },
 2(sc){ // transcribe, then clips land and render
  const tr=$('[data-trans]',sc),bar=$('[data-transbar]',sc),rows=$('[data-rows]',sc),line=$('.work-line',sc),ic=$('.ic use',line),label=$('span',line);
  rows.innerHTML=CLIPS.map((c,i)=>`<li class="row"><span class="n num">${String(i+1).padStart(2,'0')}</span><span class="th">${svgUse(c.scene)}</span><span><span class="t">${esc(c.title)}</span><span class="m num">${c.len} · Worth it</span></span><span class="st">Queued</span></li>`).join('');
  const rs=$$('.row',rows),sts=rs.map(r=>$('.st',r));const timers=[];const at=(ms,f)=>timers.push(setTimeout(f,still?0:ms));
  ic.setAttribute('href','#i-loader');$('svg',line).classList.add('spin');label.textContent='Transcribing on your PC';bar.classList.remove('full');
  const T0=Date.now(),D=still?0:2200;
  const step=()=>{const p=D?Math.min(1,(Date.now()-T0)/D):1;bar.style.width=p*100+'%';tr.textContent=`${clock(p*LENGTH).replace(/^0:/,'')} / 2:48:10`;if(p<1)timers.push(setTimeout(step,60));else{label.textContent='5 clips found';$('svg',line).classList.remove('spin');ic.setAttribute('href','#i-check');bar.classList.add('full');}};
  step();
  rs.forEach((r,i)=>{at(2300+i*180,()=>r.classList.add('in'));
   at(3000+i*650,()=>{sts[i].className='st go';sts[i].innerHTML='<svg class="ic spin"><use href="#i-loader"/></svg>Rendering';});
   at(3600+i*650,()=>{sts[i].className='st ok';sts[i].innerHTML='<svg class="ic"><use href="#i-check"/></svg>Rendered';});});
  return()=>timers.forEach(clearTimeout);
 },
 3(sc){ // pick a template; it cycles until the visitor picks one
  const grid=$('[data-tpl-grid]',sc);
  const sample=CLIPS[0];
  if(!grid.children.length){
   grid.innerHTML=TEMPLATES.map((t,i)=>`<button type="button" class="tpl" role="radio" aria-checked="${i===0}" data-i="${i}">${art({...sample,scene:t.scene},{look:t.look,hook:''})}<b>${t.name}</b></button>`).join('');
   grid.addEventListener('click',e=>{const b=e.target.closest('.tpl');if(!b)return;sc._auto=false;pick(+b.dataset.i);});
   grid.addEventListener('keydown',e=>{const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!k)return;e.preventDefault();sc._auto=false;const i=(sc._i+k+TEMPLATES.length)%TEMPLATES.length;pick(i);grid.children[i].focus();});
  }
  const pick=i=>{sc._i=i;$$('.tpl',grid).forEach((b,j)=>{b.setAttribute('aria-checked',j===i);b.tabIndex=j===i?0:-1;});
   const t=TEMPLATES[i];mount($('[data-tpl-preview]',sc),art({...sample,scene:t.scene},{look:t.look,cls:'big',hook:t.look==='t-letter'?'':sample.hook}),'data-tpl-preview');};
  sc._auto=true;pick(sc._i||0);
  if(still)return;
  const id=setInterval(()=>{if(sc._auto)pick((sc._i+1)%TEMPLATES.length);},2600);
  return()=>clearInterval(id);
 },
 4(sc){ // captions follow the words; pick a caption style
  const wrap=$('[data-cap-styles]',sc),prevSlot=()=>$('[data-cap-preview]',sc),words=$('[data-words]',sc);
  const c={...CLIPS[0],cap:'NO WAY he hit that',hit:1};
  if(!wrap.children.length){
   wrap.innerHTML=CAPSTYLES.map((s,i)=>`<button type="button" class="cs" role="radio" aria-checked="${i===0}" tabindex="${i?-1:0}" data-i="${i}">${s.name}</button>`).join('');
   wrap.addEventListener('click',e=>{const b=e.target.closest('.cs');if(b)style(+b.dataset.i);});
   wrap.addEventListener('keydown',e=>{const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!k)return;e.preventDefault();const i=(sc._s+k+CAPSTYLES.length)%CAPSTYLES.length;style(i);wrap.children[i].focus();});
   words.innerHTML=LINE.map(w=>`<span>${w}</span> `).join('');
  }
  const style=i=>{sc._s=i;$$('.cs',wrap).forEach((b,j)=>{b.setAttribute('aria-checked',j===i);b.tabIndex=j===i?0:-1;});
   mount(prevSlot(),art(c,{look:CAPSTYLES[i].look,cls:'big'}),'data-cap-preview');};
  style(sc._s||0);
  const ws=$$('span',words);let k=0;
  if(still){ws.forEach(w=>w.classList.add('said'));return;}
  const id=setInterval(()=>{ws.forEach((w,j)=>{w.classList.toggle('said',j<k);w.classList.toggle('now',j===k);});
   if(k===2)replay(prevSlot());k=(k+1)%(LINE.length+3);},330);
  return()=>clearInterval(id);
 },
 5(sc){ // accounts connect, then posts go out
  const conns=$$('[data-conn]',sc),ps=$$('[data-ps]',sc),timers=[];const at=(ms,f)=>timers.push(setTimeout(f,still?0:ms));
  conns.forEach(c=>{c.textContent='Connect';c.classList.remove('ok');});ps.forEach(p=>{p.textContent='Scheduled';p.classList.remove('ok');});
  conns.forEach((c,i)=>at(500+i*500,()=>{c.textContent='Connected';c.classList.add('ok');}));
  ps.slice(0,2).forEach((p,i)=>at(2000+i*900,()=>{p.textContent='Posted';p.classList.add('ok');}));
  return()=>timers.forEach(clearTimeout);
 },
};
(()=>{
 const frame=$('[data-frame]'),steps=$$('[data-step-text]'),stepper=$$('.stepper [data-s]',frame);let cur=0,stop=null;
 const go=n=>{
  if(n===cur)return;cur=n;stop&&stop();frame.dataset.step=n;
  $$('[data-scene]',frame).forEach(s=>s.classList.toggle('on',+s.dataset.scene===n));
  steps.forEach(s=>s.classList.toggle('on',+s.dataset.stepText===n));
  stepper.forEach(li=>{const s=+li.dataset.s,at=n===4?3:n;li.classList.toggle('done',s<at);li.classList.toggle('cur',s===at);});
  stop=scenes[n]($(`[data-scene="${n}"]`,frame))||null;
 };
 const io=new IntersectionObserver(es=>{
  const best=es.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
  if(best)go(+best.target.dataset.stepText);
 },{rootMargin:window.innerWidth<860?'-55% 0px -25% 0px':'-40% 0px -40% 0px',threshold:[0,.25,.5,.75,1]});
 steps.forEach(s=>io.observe(s));
 go(1);
})();

// Free & local: the pipeline runs top to bottom when it comes into view.
(()=>{
 const pc=$('[data-pc]'),pipe=$('.pipe',pc),lis=$$('li',pipe);let ran=false;
 const run=()=>{if(ran)return;ran=true;lis.forEach((li,i)=>{setTimeout(()=>{lis.forEach((l,j)=>{l.classList.toggle('done',j<i);l.classList.toggle('lit',j===i);});pipe.style.setProperty('--p',i/(lis.length-1));},still?0:250+i*650);});
  setTimeout(()=>lis.forEach(l=>{l.classList.remove('lit');l.classList.add('done');}),still?0:250+lis.length*650);};
 new IntersectionObserver(([e],o)=>{if(e.isIntersecting){pc.classList.add('in');run();o.disconnect();}},{threshold:.45}).observe(pc);
})();

// Install: the real installer's five steps play once.
(()=>{
 const box=$('[data-setup]'),label=$('[data-setup-label]'),n=$('[data-setup-n]'),bar=$('[data-setup-bar]'),done=$('[data-setup-done]'),fin=$('[data-setup-finish]');
 const STEPS=['Checking the Microsoft Visual C++ Runtime','Installing the speech recognizer and video downloader','Installing face tracking','Checking the graphics card','Downloading the speech models'];
 const run=()=>{STEPS.forEach((s,i)=>setTimeout(()=>{label.textContent=s+'…';n.textContent=`Step ${i+1} of 5`;bar.style.width=(i+1)/5*100+'%';
   if(i)done.insertAdjacentHTML('beforeend',`<li><svg class="ic"><use href="#i-check"/></svg>${STEPS[i-1]}</li>`);},still?0:i*1100));
  setTimeout(()=>{done.insertAdjacentHTML('beforeend',`<li><svg class="ic"><use href="#i-check"/></svg>${STEPS[4]}</li>`);label.textContent='Vyrlo is ready.';bar.classList.add('full');fin.classList.add('ready');},still?0:5*1100);};
 new IntersectionObserver(([e],o)=>{if(e.isIntersecting){box.classList.add('in');run();o.disconnect();}},{threshold:.5}).observe(box);
})();

// Other entrances, the requirements table and the closing waveform.
(()=>{
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}}),{threshold:.2});
 $$('.local-copy,.install-copy,.how-intro,.req-table').forEach(el=>io.observe(el));
 $$('.req-table tr').forEach((tr,i)=>tr.style.setProperty('--i',i));
 $$('.hero-copy>*').forEach((el,i)=>el.style.setProperty('--i',i));
 const fw=$('[data-final-wave]');let s=3;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 fw.innerHTML=Array.from({length:90},(_,i)=>`<i style="--h:${20+r()*80}%;--d:${(-r()*2.4).toFixed(2)}s"></i>`).join('');
})();

// Nav: a hairline once scrolled; the yellow moves to the nav's Download when the hero's leaves the screen.
(()=>{
 const nav=$('[data-nav]'),cta=$('[data-hero-cta]');
 const bar=document.createElement('span');bar.className='nav-progress';bar.setAttribute('aria-hidden','true');nav.appendChild(bar);
 const onScroll=()=>{nav.classList.toggle('scrolled',scrollY>8);const max=document.documentElement.scrollHeight-innerHeight;nav.style.setProperty('--p',max>0?Math.min(1,scrollY/max):0);};
 addEventListener('scroll',onScroll,{passive:true});onScroll();
 new IntersectionObserver(([e])=>nav.classList.toggle('cta-on',!e.isIntersecting&&e.boundingClientRect.top<0)).observe(cta);
 const links=$$('.nav-links a'),secs=links.map(a=>$(a.getAttribute('href')));
 const spy=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)links.forEach((a,i)=>a.toggleAttribute('aria-current',secs[i]===e.target));}),{rootMargin:'-45% 0px -50% 0px'});
 secs.forEach(s=>s&&spy.observe(s));
})();

// Demo video: set data-youtube on #demo to a video id and the section appears, loading YouTube only on play.
(()=>{
 const sec=$('#demo'),id=sec.dataset.youtube;if(!/^[\w-]{11}$/.test(id))return;
 sec.hidden=false;const btn=$('[data-yt-play]',sec);btn.style.backgroundImage=`url(https://i.ytimg.com/vi/${id}/hqdefault.jpg)`;
 btn.addEventListener('click',()=>{const f=document.createElement('iframe');f.className='yt-frame';f.title='Vyrlo demo video';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;btn.replaceWith(f);});
})();

// The latest release: its installer, version and size, straight from GitHub. The links already point at v1.1.0.
fetch('https://api.github.com/repos/KoolDudeGameDev/vyrlo/releases/latest').then(r=>r.ok?r.json():null).then(rel=>{
 const exe=rel&&rel.assets.find(a=>/^Vyrlo-Setup-.*\.exe$/.test(a.name)&&a.browser_download_url.startsWith('https://github.com/KoolDudeGameDev/vyrlo/releases/download/'));if(!exe)return;
 $$('[data-download]').forEach(a=>a.href=exe.browser_download_url);
 $$('[data-version]').forEach(s=>s.textContent=rel.tag_name);
 $$('[data-size]').forEach(s=>s.textContent=Math.round(exe.size/1048576)+' MB');
}).catch(()=>{});
