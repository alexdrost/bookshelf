/* Originally split out of the old single-page app. HAND-MAINTAINED: edit this file
   directly. (The splitter, tools/extract-js.mjs, and its source were deleted in Nov 2026.) */
let G=null;
function initGraph(){
  if(G) return;
  const canvas=$("#graphCanvas"); if(!canvas)return; const ctx=canvas.getContext("2d");
  const wrap=canvas.parentElement;
  // If the connections view hasn't laid out yet (zero width), building the graph now
  // would produce a 0-width canvas and the `if(G) return` guard would lock that in.
  // Wait for a real width before initializing.
  if(!wrap.getBoundingClientRect().width){requestAnimationFrame(initGraph);return;}
  let DPR=Math.min(window.devicePixelRatio||1,2);
  function size(){const r=wrap.getBoundingClientRect();const ch=window.innerWidth<=640?Math.max(380,Math.round(window.innerHeight*0.62)):620;canvas.width=Math.max(1,Math.round(r.width*DPR));canvas.height=ch*DPR;canvas.style.height=ch+"px";}
  size();
  const W=()=>canvas.width/DPR, H=()=>canvas.height/DPR;
  // only keep edges whose endpoints exist as books — guards against a stale
  // EDGES list referencing indices past the end of BOOKS (which would otherwise
  // throw inside the simulation and blank the whole graph)
  const VALID=EDGES.filter(([a,b])=>a>=0&&b>=0&&a<BOOKS.length&&b<BOOKS.length);
  // degree
  const deg=new Array(BOOKS.length).fill(0);
  VALID.forEach(([a,b])=>{deg[a]++;deg[b]++;});
  // nodes
  // 26 Dec 2026 (Alex: "how is this organized?"): it was a random start pulled into one hairball,
  // and Reshuffle rolled the dice again. Now each theme has a neighbourhood on a ring, themes
  // that share the most links sit next to each other, books start in their own neighbourhood
  // from a fixed seed (same picture every visit), and the links pull cross-theme books toward
  // the border between neighbourhoods. Theme names are drawn on the map.
  let seed=20261226; const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const nodes=BOOKS.map((b,i)=>({i,x:0,y:0,vx:0,vy:0,
    r:2.6+Math.min(deg[i],24)*0.30, theme:(b.themes&&b.themes[0])||"Other"}));
  const links=VALID.map(([a,b])=>({a,b}));
  // adjacency for highlight
  const nbr=BOOKS.map(()=>new Set());
  VALID.forEach(([a,b])=>{nbr[a].add(b);nbr[b].add(a);});
  let hot=-1, dragging=null, offx=0, offy=0, scale=1, panx=0, pany=0;
  // theme cluster centers arranged on a ring
  const tSize={}; nodes.forEach(n=>{tSize[n.theme]=(tSize[n.theme]||0)+1;});
  const aff={}; const ak=(a,b)=>a<b?a+"|"+b:b+"|"+a;
  links.forEach(l=>{const a=nodes[l.a].theme,b=nodes[l.b].theme;if(a!==b)aff[ak(a,b)]=(aff[ak(a,b)]||0)+1;});
  // ring order: start with the biggest theme, then keep adding the theme most linked to the
  // one before it (ties to the start of the ring count too, so the ring closes well)
  const left=Object.keys(tSize).sort((a,b)=>tSize[b]-tSize[a]);
  const themesPresent=[left.shift()];
  while(left.length){const last=themesPresent[themesPresent.length-1],first=themesPresent[0];
    left.sort((a,b)=>((aff[ak(b,last)]||0)*2+(aff[ak(b,first)]||0)*(left.length<=2?1:0))-((aff[ak(a,last)]||0)*2+(aff[ak(a,first)]||0)*(left.length<=2?1:0)));
    themesPresent.push(left.shift());}
  // angle share grows with theme size, so Politics and History get more room than Theology
  const tot=themesPresent.reduce((s,t)=>s+Math.sqrt(tSize[t]),0);
  const tCenter={}; let acc=-Math.PI/2;
  themesPresent.forEach(t=>{const w=Math.sqrt(tSize[t])/tot*Math.PI*2;const ang=acc+w/2;acc+=w;tCenter[t]={x:Math.cos(ang),y:Math.sin(ang)};});
  const anchor=(t)=>{const c=tCenter[t];const TOPm=window.innerWidth<=640?60:68;const cx=W()/2,cy=TOPm+(H()-TOPm)/2;return [cx+c.x*W()*0.34,cy+c.y*(H()-TOPm)*0.34];};
  function seedLayout(){seed=20261226;nodes.forEach(n=>{const [ax,ay]=anchor(n.theme);const sp=8+Math.sqrt(tSize[n.theme])*5;n.x=ax+(rnd()-.5)*sp*2;n.y=ay+(rnd()-.5)*sp*2;n.vx=0;n.vy=0;});}
  seedLayout();
  const hidden=new Set(); // hidden themes
  let alpha=1;

  function tick(){
    const cx=W()/2, cy=H()/2;
    const k=0.0011; // center gravity
    // repulsion (Barnes-Hut-lite: simple O(n^2) is ok for 305)
    for(let i=0;i<nodes.length;i++){
      const n=nodes[i];
      n.vx+=(cx-n.x)*k*0.3; n.vy+=(cy-n.y)*k*0.3;
      if(tCenter[n.theme]){const [tx,ty]=anchor(n.theme); n.vx+=(tx-n.x)*0.012; n.vy+=(ty-n.y)*0.012;}
    }
    for(let i=0;i<nodes.length;i++){
      const a=nodes[i];
      for(let j=i+1;j<nodes.length;j++){
        const b=nodes[j];
        let dx=a.x-b.x, dy=a.y-b.y, d2=dx*dx+dy*dy+0.01;
        if(d2>22000) continue;
        const f=260/d2;
        const d=Math.sqrt(d2);
        const fx=dx/d*f, fy=dy/d*f;
        a.vx+=fx;a.vy+=fy;b.vx-=fx;b.vy-=fy;
      }
    }
    // springs
    links.forEach(l=>{
      const a=nodes[l.a], b=nodes[l.b];
      let dx=b.x-a.x, dy=b.y-a.y, d=Math.sqrt(dx*dx+dy*dy)+.01;
      const target=58, f=(d-target)*0.0011*alpha;
      const fx=dx/d*f, fy=dy/d*f;
      a.vx+=fx;a.vy+=fy;b.vx-=fx;b.vy-=fy;
    });
    // Keep every node inside the canvas (Phase 2). They used to drift past the card's edge
    // and over the legend. The top margin clears the search/tools bar drawn over the canvas.
    const PAD=14, TOP=window.innerWidth<=640?60:68;
    for(const n of nodes){
      if(dragging===n) continue;
      n.vx*=0.86; n.vy*=0.86;
      n.x+=n.vx*alpha; n.y+=n.vy*alpha;
      const r=n.r+PAD;
      if(n.x<r){n.x=r;n.vx=0;} else if(n.x>W()-r){n.x=W()-r;n.vx=0;}
      if(n.y<TOP+n.r){n.y=TOP+n.r;n.vy=0;} else if(n.y>H()-r){n.y=H()-r;n.vy=0;}
    }
    if(alpha>0.05) alpha*=0.97;
  }
  function toScreen(n){return [n.x*scale+panx, n.y*scale+pany];}
  function draw(){
    ctx.setTransform(DPR,0,0,DPR,0,0);
    ctx.clearRect(0,0,W(),H());
    // Every edge, faintly, at rest — without them the map read as a scatter of dots.
    // The focused node's edges are then drawn over them, stronger.
    const EC=(getComputedStyle(document.documentElement).getPropertyValue("--graph-edge")||"60,66,80").trim();
    ctx.lineWidth=0.7; ctx.strokeStyle=hot>=0?`rgba(${EC},.05)`:`rgba(${EC},.11)`;
    ctx.beginPath();
    links.forEach(l=>{
      const a=nodes[l.a], b=nodes[l.b];
      if(hidden.has(a.theme)||hidden.has(b.theme)) return;
      const [ax,ay]=toScreen(a), [bx,by]=toScreen(b);
      ctx.moveTo(ax,ay);ctx.lineTo(bx,by);
    });
    ctx.stroke();
    // edges for the focused node
    if(hot>=0){
      ctx.lineWidth=1.1;
      links.forEach(l=>{
        if(l.a!==hot && l.b!==hot) return;
        const a=nodes[l.a], b=nodes[l.b];
        if(hidden.has(a.theme)||hidden.has(b.theme)) return;
        ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue("--blue").trim()||"#d9541e";
        ctx.globalAlpha=.45;
        const [ax,ay]=toScreen(a), [bx,by]=toScreen(b);
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
        ctx.globalAlpha=1;
      });
    }
    // nodes
    nodes.forEach(n=>{
      if(hidden.has(n.theme)) return;
      const dim = hot>=0 && hot!==n.i && !nbr[hot].has(n.i);
      const [x,y]=toScreen(n);
      ctx.beginPath();ctx.arc(x,y,n.r*scale,0,7);
      ctx.globalAlpha=dim?0.18:1;
      ctx.fillStyle=THEME_COLORS[n.theme]||"#9aa0a6";
      ctx.fill();
      if(n.i===hot){ctx.lineWidth=2;ctx.strokeStyle="#fff";ctx.stroke();}
      ctx.globalAlpha=1;
    });
    // theme names, at each neighbourhood's centre of mass, pushed out from the middle
    ctx.font='700 13px Archivo, system-ui, sans-serif'; ctx.textAlign='center'; ctx.lineJoin='round';
    const PAPER=(getComputedStyle(document.documentElement).getPropertyValue("--paper")||"#fff").trim();
    themesPresent.forEach(t=>{
      if(hidden.has(t)) return;
      let sx=0,sy=0,c=0,far=0; nodes.forEach(n=>{if(n.theme===t){sx+=n.x;sy+=n.y;c++;}});
      if(!c) return; sx/=c; sy/=c;
      nodes.forEach(n=>{if(n.theme===t)far=Math.max(far,Math.hypot(n.x-sx,n.y-sy));});
      const cx=W()/2,cy=H()/2,dx=sx-cx,dy=sy-cy,d=Math.hypot(dx,dy)||1,push=Math.min(far*0.6,60)+18;
      const [x,y]=toScreen({x:sx+dx/d*push,y:sy+dy/d*push});
      const label=(window.tname?tname(t):t);
      ctx.globalAlpha=hot>=0?0.35:1;
      ctx.lineWidth=4; ctx.strokeStyle=PAPER; ctx.strokeText(label,x,y);
      ctx.fillStyle=THEME_COLORS[t]||"#666"; ctx.fillText(label,x,y);
      ctx.globalAlpha=1;
    });
    ctx.textAlign='start';
    // label for hot node
    if(hot>=0){const n=nodes[hot];const [x,y]=toScreen(n);const b=BOOKS[n.i];
      ctx.font='600 12px Archivo, sans-serif';const t=b.title.split(":")[0];
      const w=ctx.measureText(t).width;
      ctx.fillStyle="rgba(31,37,48,.92)";const px=x+10,py=y-10;
      ctx.fillRect(px-6,py-13,w+12,20);ctx.fillStyle="#fff";ctx.fillText(t,px,py);
    }
  }
  window.addEventListener("themechange",()=>{draw();const lg=$("#graphLegend");if(lg)lg.querySelectorAll(".it").forEach(el=>{const sw=el.querySelector(".sw");if(sw)sw.style.background=THEME_COLORS[el.dataset.t];});});
  function loop(){
    // animate only while there is energy (alpha) or a drag; otherwise idle (calm, no motion)
    if(alpha>0.06 || dragging){tick();draw();G.raf=requestAnimationFrame(loop);}
    else {draw();G.raf=null;}
  }
  function kick(a){alpha=Math.max(alpha,a||0.3);if(!G.raf)G.raf=requestAnimationFrame(loop);}

  function pick(mx,my){
    let best=-1,bd=1e9;
    for(const n of nodes){if(hidden.has(n.theme))continue;const [x,y]=toScreen(n);const dx=mx-x,dy=my-y,d=dx*dx+dy*dy;const rr=(n.r*scale+5)**2;if(d<rr&&d<bd){bd=d;best=n.i;}}
    return best;
  }
  function evtPos(e){const r=canvas.getBoundingClientRect();const cx=(e.touches?e.touches[0].clientX:e.clientX)-r.left;const cy=(e.touches?e.touches[0].clientY:e.clientY)-r.top;return [cx,cy];}
  canvas.addEventListener("mousemove",e=>{
    const [mx,my]=evtPos(e);
    if(dragging){dragging.x=(mx-panx)/scale-offx;dragging.y=(my-pany)/scale-offy;dragging.vx=dragging.vy=0;return;}
    const hit=pick(mx,my);
    if(hit!==hot){hot=hit;draw();}
    const card=$("#gcard");
    if(hit>=0){const b=BOOKS[hit];
      const tc=THEME_COLORS[(b.themes&&b.themes[0])||"Other"]||"#9aa0a6";
      const cov=`<img class="gc-cov" loading="lazy" src="/covers/${b.id}.jpg" data-s="0" data-isbn="${b.isbn||''}" data-tc="${tc}" onerror="gcImgErr(this)">`;
      card.innerHTML=`<div class="gc-row">${cov}<div class="gc-txt"><div class="gt">${esc(b.title.split(":")[0])}</div><div class="ga">${esc(b.author)}</div><div class="gd">${nbr[hit].size} connections \u00b7 ${esc((b.themes&&b.themes[0])||"")}</div></div></div>`;
      card.style.left=Math.min(mx+14,W()-220)+"px";card.style.top=Math.max(my-10,8)+"px";card.classList.add("show");canvas.style.cursor="pointer";}
    else {card.classList.remove("show");canvas.style.cursor="grab";}
  });
  canvas.addEventListener("mousedown",e=>{const [mx,my]=evtPos(e);const hit=pick(mx,my);if(hit>=0){dragging=nodes[hit];offx=(mx-panx)/scale-dragging.x;offy=(my-pany)/scale-dragging.y;G.moved=false;kick(0.2);}});
  canvas.addEventListener("mousemove",()=>{if(dragging)G.moved=true;},true);
  window.addEventListener("mouseup",e=>{if(dragging){if(!G.moved){location.href=bookHref(BOOKS[dragging.i].id);}dragging=null;draw();}});
  // ---- touch support (mobile) ----
  let pinchD=0;
  canvas.addEventListener("touchstart",e=>{
    if(e.touches.length===1){const [mx,my]=evtPos(e);const hit=pick(mx,my);if(hit>=0){dragging=nodes[hit];offx=(mx-panx)/scale-dragging.x;offy=(my-pany)/scale-dragging.y;G.moved=false;hot=hit;kick(0.2);}else{dragging=null;G.panStart=[mx,my,panx,pany];}}
    else if(e.touches.length===2){pinchD=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);}
  },{passive:true});
  canvas.addEventListener("touchmove",e=>{
    if(e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(pinchD){const r=canvas.getBoundingClientRect();const cx=(e.touches[0].clientX+e.touches[1].clientX)/2-r.left,cy=(e.touches[0].clientY+e.touches[1].clientY)/2-r.top;const nx=(cx-panx)/scale,ny=(cy-pany)/scale;scale=Math.max(0.4,Math.min(3,scale*(d/pinchD)));panx=cx-nx*scale;pany=cy-ny*scale;pinchD=d;draw();}e.preventDefault();return;}
    const [mx,my]=evtPos(e);
    if(dragging){dragging.x=(mx-panx)/scale-offx;dragging.y=(my-pany)/scale-offy;dragging.vx=dragging.vy=0;G.moved=true;kick(0.15);e.preventDefault();}
    else if(G.panStart){panx=G.panStart[2]+(mx-G.panStart[0]);pany=G.panStart[3]+(my-G.panStart[1]);draw();}
  },{passive:false});
  canvas.addEventListener("touchend",e=>{if(dragging){if(!G.moved)location.href=bookHref(BOOKS[dragging.i].id);dragging=null;draw();}G.panStart=null;pinchD=0;},{passive:true});
  canvas.addEventListener("wheel",e=>{e.preventDefault();const [mx,my]=evtPos(e);const f=e.deltaY<0?1.1:0.9;const nx=(mx-panx)/scale,ny=(my-pany)/scale;scale=Math.max(0.4,Math.min(3,scale*f));panx=mx-nx*scale;pany=my-ny*scale;draw();},{passive:false});

  // legend
  const present=[...new Set(nodes.map(n=>n.theme))].sort((a,b)=>THEME_ORDER.indexOf(a)-THEME_ORDER.indexOf(b));
  $("#graphLegend").innerHTML=present.map(t=>`<div class="it" data-t="${esc(t)}"><span class="sw" style="background:${THEME_COLORS[t]}"></span>${esc(tname(t))}</div>`).join("");
  $$("#graphLegend .it").forEach(el=>el.addEventListener("click",()=>{const t=el.dataset.t;if(hidden.has(t)){hidden.delete(t);el.classList.remove("off");}else{hidden.add(t);el.classList.add("off");}draw();}));

  // search -> focus a node
  $("#gsearch").addEventListener("input",e=>{
    const q=e.target.value.toLowerCase().trim();if(!q){hot=-1;return;}
    const idx=BOOKS.findIndex(b=>b.title.toLowerCase().includes(q));
    if(idx>=0){hot=idx;const n=nodes[idx];scale=1.4;panx=W()/2-n.x*scale;pany=H()/2-n.y*scale;draw();}
  });

  // reset -> back to the same neighbourhood layout, and clear all filters/zoom/search
  const resetBtn=$("#graphReset");
  if(resetBtn)resetBtn.addEventListener("click",()=>{
    seedLayout();
    hidden.clear();
    $$("#graphLegend .it").forEach(el=>el.classList.remove("off"));
    hot=-1;dragging=null;scale=1;panx=0;pany=0;
    const gs=$("#gsearch");if(gs)gs.value="";
    // animate the re-settle (kick the loop) instead of 260 synchronous ticks,
    // which froze the UI on mobile. The reshuffle now visibly re-forms.
    alpha=1;kick(1);
  });
  window.addEventListener("resize",()=>{DPR=Math.min(window.devicePixelRatio||1,2);size();});

  G={raf:null,moved:false};
  if(!window._graphResizeBound){window._graphResizeBound=1;let _rt;window.addEventListener("resize",()=>{clearTimeout(_rt);_rt=setTimeout(()=>{if(G){size();draw();}},180);});}
  // Warm up off-screen, then paint something close to the final layout. At 60 ticks
  // the first frame was still a hairball and the next ~90 animated frames re-formed it
  // in front of you, which is the "jumping around" — nodes moved under the cursor for
  // a second and a half before anything was clickable. 120 ticks lands the layout
  // essentially settled; the small remaining alpha just takes the twitch off the edges.
  // Only desktop reaches here (initGraph is skipped on mobile), so the sync cost is fine.
  for(let s=0;s<220;s++){tick();}
  alpha=0.35; draw(); G.raf=requestAnimationFrame(loop);
}

/* ============================================================================
   SESSION 2 Steps 5c–5e — focus mode, path finding, and the mobile default.
   NEW code, not extracted. Built from `conn`, never from `edges`: edges is
   position-based and silently wrong after any reorder. The force graph above
   keeps using EDGES because that is the one sanctioned consumer (§7).
   ========================================================================== */

const MOBILE = () => window.innerWidth <= 640;
let ADJ = null;

/** Undirected, deduped, public + read adjacency. 75 pairs are one-way by design. */
function buildAdj() {
  if (ADJ) return ADJ;
  const ok = (b) => b && b.shelf === 'read';
  ADJ = new Map(BOOKS.map((b) => [b.id, new Set()]));
  for (const b of BOOKS) {
    for (const t of b.conn || []) {
      if (t === b.id) continue;
      const o = BOOKS[ID2I[t]];
      if (!ok(b) || !ok(o)) continue;
      ADJ.get(b.id).add(t);
      ADJ.get(t).add(b.id);
    }
  }
  return ADJ;
}

/** Breadth-first search over the undirected graph. Returns ids, or null. */
function shortestPath(fromId, toId) {
  const adj = buildAdj();
  if (!adj.has(fromId) || !adj.has(toId)) return null;
  if (fromId === toId) return [fromId];
  const prev = new Map([[fromId, null]]);
  const q = [fromId];
  while (q.length) {
    const cur = q.shift();
    for (const nx of adj.get(cur) || []) {
      if (prev.has(nx)) continue;
      prev.set(nx, cur);
      if (nx === toId) {
        const out = [nx];
        let p = cur;
        while (p != null) { out.unshift(p); p = prev.get(p); }
        return out;
      }
      q.push(nx);
    }
  }
  return null;
}

// ---------------------------------------------------------------- ego view
/* A connection row carries a cover and the author, nothing else. It used to append
   the themes the two books share, which printed the same two or three words on every
   row in the list and said nothing about why the link was made by hand. */
function egoRow(bk) {
  if (!bk) return '';
  return `<a class="ego-item" href="${bookHref(bk.id)}" data-ego="${bk.id}">` +
    `<span class="ego-cov"><img src="/covers/${bk.id}.jpg" width="40" height="60" alt="" loading="lazy" onerror="this.style.visibility='hidden'"></span>` +
    `<span class="ego-txt"><span class="ego-t">${esc(String(bk.title || '').split(':')[0])}</span>` +
    `<span class="ego-a">${esc(bk.author || '')}</span></span></a>`;
}
function egoHTML(id) {
  const adj = buildAdj();
  const b = BOOKS[ID2I[id]];
  if (!b) return '';
  const direct = [...(adj.get(id) || [])].map((x) => BOOKS[ID2I[x]]).filter(Boolean);
  const second = new Set();
  for (const n of direct) for (const x of adj.get(n.id) || []) if (x !== id && !adj.get(id).has(x)) second.add(x);
  // The focused book gets its cover too. Arriving from a book page, the first
  // question this panel has to answer is "is this still the book I clicked from?"
  return `<div class="ego-head">
      <div class="ego-focus">
        <span class="ego-focus-cov"><img src="/covers/${b.id}.jpg" width="72" height="108" alt="" loading="lazy" onerror="this.style.visibility='hidden'"></span>
        <span class="ego-focus-txt">
          <span class="ego-kick">Focused on</span>
          <h3 class="ego-title"><a href="${bookHref(b.id)}">${esc(b.title)}</a></h3>
          <span class="ego-sub">${esc(b.author)} · ${direct.length} direct connections · ${second.size} two hops away</span>
        </span>
      </div>
    </div>
    <div class="ego-sec">Directly connected</div>
    <div class="ego-grid">${direct.map(egoRow).join('')}</div>
    ${second.size ? `<div class="ego-sec">Two hops away</div><div class="ego-grid ego-two">${[...second].slice(0, 24).map((x, i) => (i < 8 ? '' : '<span class="ego-more">') + egoRow(BOOKS[ID2I[x]]) + (i < 8 ? '' : '</span>')).join('')}</div>` +
      // On a phone the two-hop list stops at 8 behind a button (CSS shows the button and
      // hides .ego-more only at ≤640px). On desktop all of them show, as before.
      (second.size > 8 ? `<button class="btn2 ego-showall" type="button" onclick="this.previousElementSibling.classList.add('open');this.remove()">Show all ${Math.min(second.size, 24)}</button>` : '') : ''}`;
}

/* The idle state is server-rendered inside #egoPanel so the section is never a blank
   rectangle. Stash it on first use and put it back when focus is cleared. */
let _egoIdle = null;
function egoIdleHTML() {
  const panel = $('#egoPanel');
  if (_egoIdle === null && panel) _egoIdle = panel.innerHTML;
  return _egoIdle || '';
}

let egoCurrent = null;
function showEgo(id) {
  const panel = $('#egoPanel');
  if (!panel) return;
  egoIdleHTML();                 // capture the placeholder before overwriting it
  egoCurrent = id;
  panel.innerHTML = egoHTML(id);
  panel.classList.add('open', 'focused');
  const back = $('#egoBack');
  if (back) back.style.display = '';
  // Tap-to-traverse: move focus rather than navigating, on mobile.
  panel.querySelectorAll('[data-ego]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (!MOBILE()) return;              // desktop keeps the normal link behaviour
      e.preventDefault();
      showEgo(el.dataset.ego);
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  history.replaceState(null, '', '#book=' + id);
}
function hideEgo() {
  const panel = $('#egoPanel');
  // Back to the placeholder, not to nothing — collapsing the panel to zero height
  // yanked the whole page up under the cursor every time focus was cleared.
  if (panel) { panel.classList.remove('focused'); panel.innerHTML = egoIdleHTML(); }
  const back = $('#egoBack');
  if (back) back.style.display = 'none';
  egoCurrent = null;
  history.replaceState(null, '', location.pathname);
}

// ---------------------------------------------------------------- path finder
function wireTypeahead(inputSel, listSel, onPick) {
  const input = $(inputSel), list = $(listSel);
  if (!input || !list) return;
  let chosen = null;
  const close = () => list.classList.remove('open');
  input.addEventListener('input', () => {
    const q = input.value.toLowerCase().trim();
    chosen = null;
    if (q.length < 2) return close();
    const hits = BOOKS.filter((b) => b.shelf === 'read' && b.title.toLowerCase().includes(q)).slice(0, 8);
    if (!hits.length) return close();
    list.innerHTML = hits.map((b) => `<li data-id="${b.id}">${esc(b.title.split(':')[0])} <span style="color:var(--faint)">${esc(b.author)}</span></li>`).join('');
    list.classList.add('open');
    list.querySelectorAll('li').forEach((li) => li.addEventListener('click', () => {
      chosen = li.dataset.id;
      input.value = BOOKS[ID2I[chosen]].title.split(':')[0];
      close();
      onPick(chosen);
    }));
  });
  input.addEventListener('blur', () => setTimeout(close, 160));
  return () => chosen;
}

function initPathFinder() {
  let a = null, b = null;
  wireTypeahead('#pfA', '#pfListA', (id) => { a = id; });
  wireTypeahead('#pfB', '#pfListB', (id) => { b = id; });
  on('#pfGo', 'click', () => {
    const out = $('#pfResult');
    if (!out) return;
    if (!a || !b) { out.innerHTML = '<p class="pf-note">Pick a book from each list first.</p>'; return; }
    const path = shortestPath(a, b);
    if (!path) { out.innerHTML = '<p class="pf-note">No chain between those two — the graph is not fully connected.</p>'; return; }
    out.innerHTML = '<div class="pf-chain">' + path.map((id, i) => {
      const bk = BOOKS[ID2I[id]];
      return (i ? '<span class="pf-arrow">&rarr;</span>' : '') + `<a href="${bookHref(id)}">${esc(bk.title.split(':')[0])}</a>`;
    }).join('') + '</div>' +
      `<p class="pf-note">${path.length - 1} step${path.length - 1 === 1 ? '' : 's'} between them.</p>`;
  });
}

// ---------------------------------------------------------------- boot
function initConnections() {
  loadBooks().then(() => {
    buildAdj();
    initPathFinder();
    on('#egoBack', 'click', hideEgo);

    const m = /(?:^|[#&])book=(\d+)/.exec(location.hash);
    if (m && BOOKS[ID2I[m[1]]]) {
      showEgo(m[1]);
      /* Arriving from a book page's "See the connection map" link. The panel is a
         third of the way down a long page, so landing at the top means the thing
         that was actually asked for is off-screen. Scroll to it — after a frame,
         because the panel has just been written and has no height yet. */
      const panel = $('#egoPanel');
      // Scroll to the SECTION, not the panel — landing on the panel alone put its
      // "Explore the map" heading under the sticky nav, so you arrived with no label
      // on what you were looking at.
      const target = (panel && panel.closest('.pagesec')) || panel;
      if (target) requestAnimationFrame(() => {
        requestAnimationFrame(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      });
    } else if (MOBILE()) {
      // Mobile default is the ego view, not a shrunk-down hairball. Start on the
      // most-connected book so the page opens on something worth reading.
      const adj = buildAdj();
      let best = null, bestN = -1;
      for (const [id, set] of adj) if (set.size > bestN) { bestN = set.size; best = id; }
      if (best) showEgo(best);
    }
    // The canvas is expensive; only build it where it is actually useful.
    if (!MOBILE()) initGraph();
  });
}
if (document.getElementById('graphCanvas') || document.getElementById('egoPanel')) {
  window.addEventListener('load', initConnections);
}

/* ============================================================================
   SESSION 4 — the theme matrix becomes interactive.
   Server-rendered numbers stay exactly as they are; this only adds a panel that
   lists the actual book pairs behind a cell. With JS off the table still reads.
   ========================================================================== */
(function () {
  const table = document.querySelector('.matrix');
  const panel = document.getElementById('mxDetail');
  if (!table || !panel) return;
  const titleEl = document.getElementById('mxdTitle');
  const listEl = document.getElementById('mxdList');
  const closeEl = document.getElementById('mxdClose');

  const side = (b) => {
    const slug = (typeof SLUGS !== 'undefined' && SLUGS) ? SLUGS[b.id] : null;
    const name = esc(b.shortTitle || String(b.title || '').split(':')[0]);
    const inner = `<span class="mxp-cov"><img src="/covers/${b.id}.jpg" alt="" loading="lazy"></span>`
      + `<span class="mxp-txt"><span class="mxp-t">${name}</span><span class="mxp-a">${esc(b.author || '')}</span></span>`;
    return slug ? `<a class="mxp-side" href="/book/${slug}">${inner}</a>` : `<span class="mxp-side">${inner}</span>`;
  };

  function pairsFor(a, b) {
    if (typeof BOOKS === 'undefined' || !BOOKS.length) return [];
    const byId = new Map(BOOKS.map((x) => [x.id, x]));
    const seen = new Set(), out = [];
    for (const x of BOOKS) {
      if (x.shelf !== 'read' || !(x.themes || []).includes(a)) continue;
      for (const cid of (x.conn || [])) {
        const y = byId.get(cid);
        if (!y || y.shelf !== 'read' || !(y.themes || []).includes(b)) continue;
        const key = [x.id, y.id].sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        out.push([x, y]);
      }
    }
    return out;
  }

  function open(td) {
    const a = td.dataset.a, b = td.dataset.b;
    const found = pairsFor(a, b).concat(a === b ? [] : pairsFor(b, a))
      .filter((p, i, all) => all.findIndex((q) => [q[0].id, q[1].id].sort().join() === [p[0].id, p[1].id].sort().join()) === i);
    table.querySelectorAll('td.sel').forEach((e) => e.classList.remove('sel'));
    td.classList.add('sel');
    titleEl.textContent = `${a} ↔ ${b} — ${td.dataset.n} links`;
    listEl.innerHTML = found.length
      ? found.slice(0, 60).map(([x, y]) =>
          `<div class="mxd-pair">${side(x)}<span class="mxp-x" aria-hidden="true">↔</span>${side(y)}</div>`).join('')
        + (found.length > 60 ? `<p class="mxd-more">Showing 60 of ${found.length}.</p>` : '')
      : '<div class="mxd-empty">Counted across theme overlap; the individual links live on the book pages.</div>';
    panel.hidden = false;
    panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  table.addEventListener('click', (e) => { const td = e.target.closest('td.hot'); if (td) open(td); });
  table.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const td = e.target.closest('td.hot');
    if (td) { e.preventDefault(); open(td); }
  });
  closeEl.addEventListener('click', () => {
    panel.hidden = true;
    table.querySelectorAll('td.sel').forEach((e) => e.classList.remove('sel'));
  });
})();

/* Matrix hover (26 Dec 2026): cross the row and column, dim the rest, and preview the
   three strongest book pairs behind the dot. Click (in the block above) still lists all. */
(function () {
  const table = document.getElementById('mx2');
  const tip = document.getElementById('mxTip');
  if (!table || !tip) return;
  const wrap = table.parentElement;
  const cells = Array.from(table.querySelectorAll('td[data-row], th[data-row], th[data-col]'));
  const clear = () => { table.classList.remove('hovering'); cells.forEach((c) => c.classList.remove('x-on', 'x-here')); tip.hidden = true; };
  const pairs = (a, b) => {
    if (typeof BOOKS === 'undefined' || !BOOKS.length) return [];
    const src = (n) => { const m = (typeof THEME_ORDER !== 'undefined' ? THEME_ORDER : []).find((t) => (typeof tname === 'function' ? tname(t) : t) === n); return m || n; };
    const A = src(a), B = src(b), byId = new Map(BOOKS.map((x) => [x.id, x])), seen = new Set(), out = [];
    for (const x of BOOKS) {
      if (x.shelf !== 'read' || !(x.themes || []).includes(A)) continue;
      for (const cid of x.conn || []) {
        const y = byId.get(cid);
        if (!y || y.shelf !== 'read' || !(y.themes || []).includes(B)) continue;
        const k = [x.id, y.id].sort().join('|'); if (seen.has(k)) continue; seen.add(k);
        out.push([x, y, (x.conn || []).length + (y.conn || []).length]);
      }
    }
    return out.sort((p, q) => q[2] - p[2]);
  };
  let loaded = false;
  const ensure = () => { if (!loaded && typeof loadBooks === 'function') { loaded = true; loadBooks(); } };
  const short = (b) => esc(b.shortTitle || String(b.title || '').split(':')[0]);
  function show(td) {
    const r = +td.dataset.row, c = +td.dataset.col;
    table.classList.add('hovering');
    cells.forEach((x) => {
      const xr = x.dataset.row != null ? +x.dataset.row : -1, xc = x.dataset.col != null ? +x.dataset.col : -1;
      x.classList.toggle('x-on', xr === r || xc === c || xr === c || xc === r);
    });
    td.classList.add('x-here');
    if (!td.classList.contains('hot')) { tip.hidden = true; return; }
    const a = td.dataset.a, b = td.dataset.b, n = +td.dataset.n;
    const top = pairs(a, b).concat(a === b ? [] : pairs(b, a)).filter((p, i, all) => all.findIndex((q) => [q[0].id, q[1].id].sort().join() === [p[0].id, p[1].id].sort().join()) === i).slice(0, 3);
    tip.innerHTML = `<b>${esc(a)}${a === b ? '' : ` <span>&harr;</span> ${esc(b)}`}</b><em>${n} link${n === 1 ? '' : 's'}${a === b ? ' inside the theme' : ''}</em>` +
      (top.length ? `<div class="mx-tp">${top.map(([x, y]) => `<div><img src="/covers/${x.id}.jpg" alt="" width="26" height="39"><img src="/covers/${y.id}.jpg" alt="" width="26" height="39"><span>${short(x)} &harr; ${short(y)}</span></div>`).join('')}</div><small>Click to see every pair</small>` : '<small>Click to see the pairs</small>');
    tip.hidden = false;
    const wr = wrap.getBoundingClientRect(), cr = td.getBoundingClientRect();
    let left = cr.left - wr.left + wrap.scrollLeft + cr.width + 10;
    if (left + tip.offsetWidth > wrap.scrollLeft + wr.width - 8) left = cr.left - wr.left + wrap.scrollLeft - tip.offsetWidth - 10;
    tip.style.left = Math.max(8, left) + 'px';
    tip.style.top = Math.max(8, cr.top - wr.top + cr.height / 2 - tip.offsetHeight / 2) + 'px';
  }
  table.addEventListener('mouseover', (e) => { ensure(); const td = e.target.closest('td[data-row]'); if (td) show(td); });
  table.addEventListener('focusin', (e) => { ensure(); const td = e.target.closest('td[data-row]'); if (td) show(td); });
  table.addEventListener('mouseleave', clear);
  table.addEventListener('focusout', (e) => { if (!table.contains(e.relatedTarget)) clear(); });
})();
