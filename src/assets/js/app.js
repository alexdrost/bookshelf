/* Originally split out of the old single-page app. HAND-MAINTAINED: edit this file
   directly. (The splitter, tools/extract-js.mjs, and its source were deleted in Nov 2026.) */

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

/* Guarded binding. The original script bound straight to elements at the top level,
   which is safe in a single-page app where every view is in the DOM and fatal on a
   generated page that only carries its own markup. */
function on(sel, ev, fn, opts) {
  const el = typeof sel === 'string' ? $(sel) : sel;
  if (el) el.addEventListener(ev, fn, opts);
  return !!el;
}

/* Data loading. Nothing here runs before first paint — every page is server-rendered
   and these are fetched only when an interactive feature actually needs them. */
let BOOKS = [], ID2I = {}, EDGES = [], SLUGS = {};
let _dataPromise = null;
function loadBooks() {
  if (_dataPromise) return _dataPromise;
  _dataPromise = Promise.all([
    fetch('/books.json', { cache: 'no-cache' }).then((r) => r.json()),
    fetch('/data/slugs.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => ({})),
  ]).then(([data, slugs]) => {
    /* SHELF GATE — books.json carries every Public? row, which is `read` plus the
       `reading` and `TBR` shelves that /up-next renders server-side. Nothing that
       runs client-side may count or surface those: they have no book page, no date
       read, and no business inflating an analytics total or a search result.
       Narrowing here, once, is the only place this has to be right.

       EDGES is POSITIONAL into the unfiltered array, so it is remapped in the same
       pass — otherwise the graph draws links between the wrong books. */
    const all = data.books || [];
    const remap = new Array(all.length).fill(-1);
    BOOKS = [];
    all.forEach((b, i) => {
      if (b.shelf !== 'read') return;
      remap[i] = BOOKS.length;
      BOOKS.push(b);
    });
    EDGES = (data.edges || [])
      .map(([a, b]) => [remap[a], remap[b]])
      .filter(([a, b]) => a >= 0 && b >= 0);
    SLUGS = slugs || {};
    ID2I = {};
    for (const k of Object.keys(STANDOUT_OF)) delete STANDOUT_OF[k];
    BOOKS.forEach((b, i) => {
      ID2I[b.id] = i;
      if (b.standout === true && b.yearRead) STANDOUT_OF[b.id] = b.yearRead;
    });
    return BOOKS;
  });
  return _dataPromise;
}
function bookHref(id) { return SLUGS[id] ? '/book/' + SLUGS[id] : '/library'; }
/* Standout reads come from Notion's `Standout` checkbox, synced into books.json as
   `standout`. id -> year read, filled by loadBooks(). The hardcoded per-year constant
   that used to live here is gone: Notion is the only place a pick is made. */
const STANDOUT_OF={};
/* Theme DISPLAY names. books.json carries the Notion (source) name; the site shows the
   `name` from src/data/themes.json. Keep in step with that file — `npm run qa` checks. */
const THEME_DISPLAY={"Religion & Faith":"Theology & Faith"};
function tname(t){return THEME_DISPLAY[t]||t;}
function shade(hex,p){const n=parseInt(hex.slice(1),16);let r=(n>>16)&255,g=(n>>8)&255,b=n&255;const f=p/100;r=Math.round(r+(p<0?r:255-r)*f);g=Math.round(g+(p<0?g:255-g)*f);b=Math.round(b+(p<0?b:255-b)*f);return "#"+[r,g,b].map(x=>Math.max(0,Math.min(255,x)).toString(16).padStart(2,"0")).join("");}
function esc(s){return (s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
// Escape HTML, then render simple markdown emphasis: **bold** -> <strong>, *italic* -> <em>.
// Applied to descriptive text (summaries, core ideas) where book titles are marked with *...*.
function fmtText(s){let t=esc(s);
  t=t.replace(/\*\*([^*]+?)\*\*/g,"<strong>$1</strong>");
  t=t.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g,"$1<em>$2</em>");
  return t;}
function num(b){const n=parseFloat(b.pages);return isFinite(n)&&n>0?n:0;}
/* Theme palette — copy of THEME_COLORS in tools/build.mjs (key order = stacking and legend
   order, chosen so neighbours stay distinct under colour-blindness). qa.mjs checks the copy. */
const THEME_COLORS={"Politics & Power": "#2f6db3", "Religion & Faith": "#d9582c", "Tech & Future": "#0f8fb8", "History & Foreign Affairs": "#9a5b22", "Psychology & Mind": "#c24f97", "Personal Growth & Leadership": "#7d9a12", "Crime & Justice": "#b92d58", "Business & Finance": "#c38a0e", "Memoir & Biography": "#9254c9", "Society & Culture": "#00927a", "Other": "#9aa0a6"};
const THEME_ORDER=Object.keys(THEME_COLORS);
/* Dark-mode steps of the same ten hues, same order — lifted where a light step fell under
   3:1 against the dark card (#1d2027) and re-validated as a set for neighbour separation. */
const THEME_COLORS_DARK={"Politics & Power": "#3d7bc4", "Religion & Faith": "#d9582c", "Tech & Future": "#0f8fb8", "History & Foreign Affairs": "#a5652a", "Psychology & Mind": "#c9559d", "Personal Growth & Leadership": "#7d9a12", "Crime & Justice": "#cc3a64", "Business & Finance": "#b8820c", "Memoir & Biography": "#9a5fd2", "Society & Culture": "#00927a", "Other": "#8a9099"};
const THEME_COLORS_LIGHT=Object.assign({},THEME_COLORS);
/* Light/dark follows the system setting (pure CSS); there is no toggle since 26 Dec 2026.
   data-theme is only set by the ?theme= review preview in head.njk. Charts read THEME_COLORS when they render, so the palette is swapped in place and
   a `themechange` event lets each page redraw what it drew. */
function isDark(){
  const t=document.documentElement.getAttribute('data-theme');
  if(t)return t==='dark';
  return !!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);
}
function applyPalette(){Object.assign(THEME_COLORS,isDark()?THEME_COLORS_DARK:THEME_COLORS_LIGHT);}
applyPalette();
if(window.matchMedia){const mq=matchMedia('(prefers-color-scheme: dark)');const f=()=>{if(!document.documentElement.getAttribute('data-theme')){applyPalette();window.dispatchEvent(new Event('themechange'));}};mq.addEventListener?mq.addEventListener('change',f):mq.addListener&&mq.addListener(f);}
function phHTML(b){const _c=THEME_COLORS[(b.themes&&b.themes[0])||"Other"]||"#2e6fb5";return `<div class="ph" style="background:linear-gradient(140deg,${shade(_c,12)},${shade(_c,-18)})"><div class="t">${esc(b.title)}</div><div class="a">${esc(b.author)}</div></div>`;}
function byDateDesc(a,b){return (b.dateRead||"").localeCompare(a.dateRead||"");}

function toggleMenu(){const m=$("#navMenu"),t=$("#navToggle");const open=m.classList.toggle("open");t.setAttribute("aria-expanded",open?"true":"false");}
function closeMenu(){const m=$("#navMenu");if(m&&m.classList.contains("open")){m.classList.remove("open");$("#navToggle").setAttribute("aria-expanded","false");}}


/* ===== deep-link state ===== */
// The first year broken out on its own. Anything earlier is grouped into one
// bucket. Server-side twin: YEAR_FLOOR in tools/build.mjs — change both together.
const YEAR_FLOOR="2021";
const PRE_LABEL="Pre-"+YEAR_FLOOR;
// Derived from the DATA, never from the clock: a viewer with a slow clock would
// otherwise lose the current year, and one running fast would gain an empty one.
// A function rather than a const because BOOKS is populated asynchronously.
function yearOrder(){
  const ys=[...new Set(BOOKS.map(b=>b.yearRead).filter(y=>y&&y>=YEAR_FLOOR))].sort();
  return [PRE_LABEL,...ys];
}
function ybucket(yr){return (yr&&yr>=YEAR_FLOOR)?yr:PRE_LABEL;}
/* tooltip */
const TIP=$("#tip"),TIPT=TIP&&TIP.querySelector(".tt"),TIPS=TIP&&TIP.querySelector(".ts");
function tipShow(e,title,sub){if(!TIP)return;TIPT.textContent=title;TIPS.textContent=sub||"";TIP.classList.add("show");tipMove(e);}
function tipMove(e){if(!TIP)return;TIP.style.left=e.clientX+"px";TIP.style.top=e.clientY+"px";}
function tipHide(){if(TIP)TIP.classList.remove("show");}
function fmtDate(d){if(!d)return "\u2014";const m=/^(\d{4})\/(\d{2})/.exec(d);if(!m)return d;const MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];return MN[+m[2]-1]+" "+m[1];}
function showListPop(e,title,sub,books){
  const lp=$("#listpop"); if(!lp)return;
  lp.classList.remove("mtpop"); // month-trend fixed width is opt-in; other popovers auto-size
  const MAXROWS=8;
  const rows=books.slice(0,MAXROWS).map(b=>`<div class="lprow"><span class="lt">${esc(b.title.split(":")[0])}</span><span class="ld">${fmtDate(b.dateRead)}</span></div>`).join("");
  const more=books.length>MAXROWS?`<div class="lpmore">+${books.length-MAXROWS} more</div>`:"";
  lp.innerHTML=`<div class="lph">${esc(title)}</div><div class="lpsub">${esc(sub)}</div><div class="lprows">${rows}</div>${more}`;
  lp.classList.add("show");moveListPop(e);
}
function moveListPop(e){const lp=$("#listpop"); if(!lp)return;const w=lp.offsetWidth||260,h=lp.offsetHeight||160;let x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-10)x=e.clientX-w-14;if(y+h>innerHeight-10)y=e.clientY-h-14;lp.style.left=x+"px";lp.style.top=y+"px";}
function hideListPop(){const lp=$("#listpop"); if(lp){lp.classList.remove("show");lp.classList.remove("pick");}}

/* ---------------------------------------------------------------- anchored popovers
   A popover that chases the cursor across a forty-column bar chart reads as chatter:
   it re-lays-out on every mousemove, never sits still, and can never be clicked. The
   charts now ANCHOR it to the hovered column instead, which turns it into a label for
   that column — steady, obviously attached to one bar, and safe to move the pointer
   into. `hideListPopSoon` gives a grace period so crossing the gap doesn't close it. */
function anchorPop(el, gap) {
  const lp = $("#listpop"); if (!lp || !el) return;
  const r = el.getBoundingClientRect();
  const w = lp.offsetWidth || 310, h = lp.offsetHeight || 200, g = gap == null ? 12 : gap;
  let x = Math.round(r.left + r.width / 2 - w / 2);
  x = Math.max(10, Math.min(x, innerWidth - w - 10));
  /* Above the column by preference — that is where the eye already is, and it leaves
     the rest of the chart uncovered. If it does not fit, slide it up to the top of the
     viewport as long as that still clears the column; only drop below when even that
     will not fit, which is the one case where covering what is underneath is the
     lesser evil. */
  let y = Math.round(r.top - h - g);
  if (y < 10) y = (h + 10 <= r.top) ? 10
    : Math.max(10, Math.min(innerHeight - h - 10, Math.round(r.bottom + g)));
  lp.style.left = x + "px";
  lp.style.top = y + "px";
}
let _lpT = null;
function keepListPop() { clearTimeout(_lpT); _lpT = null; }
function hideListPopSoon() { clearTimeout(_lpT); _lpT = setTimeout(hideListPop, 180); }
(function () {
  const lp = document.getElementById("listpop");
  if (!lp) return;
  lp.addEventListener("mouseenter", keepListPop);
  lp.addEventListener("mouseleave", hideListPop);
})();

function showBookPop(e,bi){const b=BOOKS[bi];if(!b)return;const bp=$("#bookpop"); if(!bp)return;
  const sum=b.summary?(b.summary.length>200?b.summary.slice(0,200).replace(/\s+\S*$/,"")+"\u2026":b.summary):"";
  bp.innerHTML=`<img class="bpcov" src="/covers/${b.id}.jpg" width="52" height="78" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`+
    `<div><div class="bpt">${esc(b.title.split(":")[0])}</div><div class="bpa">${esc(b.author)}</div>${STANDOUT_OF[b.id]?`<div class="bps"><svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.06 6.6.78-4.9 4.5 1.3 6.56L12 17.9 6.1 20.9l1.3-6.56-4.9-4.5 6.6-.78z"/></svg>Standout read of ${STANDOUT_OF[b.id]}</div>`:""}${sum?`<div class="bpsum">${fmtText(sum)}</div>`:""}${b.dateRead?`<div class="bpm">Completed ${fmtDate(b.dateRead)}</div>`:""}</div>`;
  bp.classList.add("show");moveBookPop(e);}
function moveBookPop(e){const bp=$("#bookpop"); if(!bp)return;const w=bp.offsetWidth||200,h=bp.offsetHeight||100;let x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-10)x=e.clientX-w-14;if(y+h>innerHeight-10)y=e.clientY-h-14;bp.style.left=x+"px";bp.style.top=y+"px";}
function hideBookPop(){const bp=$("#bookpop"); if(bp)bp.classList.remove("show");}
function hideAllPops(){
  const lp=document.getElementById("listpop"); if(lp)lp.classList.remove("show");
  const bp=document.getElementById("bookpop"); if(bp)bp.classList.remove("show");
  const tp=document.getElementById("tip"); if(tp)tp.classList.remove("show");
}
// Safety net: stray popovers can get stuck open when their trigger re-renders
// mid-hover (so mouseleave never fires). Clear them on scroll and when the
// pointer leaves the document entirely.
window.addEventListener("scroll",hideAllPops,{passive:true});
document.addEventListener("mouseleave",hideAllPops);
function bindList(el,title,sub,books){el.addEventListener("mouseenter",e=>showListPop(e,title,sub,books));el.addEventListener("mousemove",moveListPop);el.addEventListener("mouseleave",hideListPop);}
function bindTip(el,title,sub){el.addEventListener("mouseenter",e=>tipShow(e,title,sub));el.addEventListener("mousemove",tipMove);el.addEventListener("mouseleave",tipHide);}

/* TIME: per-year bars + themes-over-time stacked */
function mtImgErr(img){
  /* Open Library hop removed — placeholder directly. */
  const tc=img.dataset.tc||"#9aa0a6";
  const ph=document.createElement("div");ph.className="mbk-cov mbk-ph";ph.style.background=`linear-gradient(140deg,${tc},${shade(tc,-24)})`;
  img.replaceWith(ph);
}
function yirCover(b){const tc=THEME_COLORS[(b.themes&&b.themes[0])||"Other"]||"#9aa0a6";
  return `<img class="yc-cov" loading="lazy" src="/covers/${b.id}.jpg" data-s="0" data-isbn="${b.isbn||''}" data-tc="${tc}" onerror="yirImgErr(this)">`;}
function yirImgErr(img){
  /* Open Library hop removed — placeholder directly. */
  const tc=img.dataset.tc||"#9aa0a6";
  const ph=document.createElement("div");ph.className="yc-cov yc-ph";ph.style.background=`linear-gradient(140deg,${tc},${shade(tc,-24)})`;
  ph.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" fill="rgba(255,255,255,.85)"><path d="M6 4h11a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2z" opacity=".9"/></svg>';
  if(img.parentNode)img.parentNode.replaceChild(ph,img);
}
function observeYirCovers(){ /* no-op: covers are plain <img> with a local placeholder on error */ }
function gcImgErr(img){
  /* Open Library hop removed — placeholder directly. */
  const tc=img.dataset.tc||"#9aa0a6";
  const ph=document.createElement("div");ph.className="gc-cov gc-ph";ph.style.background=`linear-gradient(140deg,${tc},${shade(tc,-24)})`;
  ph.innerHTML='<svg viewBox="0 0 24 24" width="13" height="13" fill="rgba(255,255,255,.85)"><path d="M6 4h11a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2z"/></svg>';
  if(img.parentNode)img.parentNode.replaceChild(ph,img);
}

function tgImgErr(img){
  /* Open Library hop removed — placeholder directly. */
  const tc=img.dataset.tc||"#9aa0a6";
  const ph=document.createElement("div");ph.className="tgc tgph";ph.style.background=`linear-gradient(140deg,${tc},${shade(tc,-24)})`;
  ph.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="rgba(255,255,255,.85)"><path d="M6 4h11a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2z" opacity=".9"/></svg>';
  if(img.parentNode)img.parentNode.replaceChild(ph,img);
}
function tgCover(b){const tc=THEME_COLORS[(b.themes&&b.themes[0])||"Other"]||"#9aa0a6";
  return `<img class="tgc" loading="lazy" src="/covers/${b.id}.jpg" data-s="0" data-isbn="${b.isbn||''}" data-tc="${tc}" onerror="tgImgErr(this)">`;}
function median(arr){if(!arr.length)return 0;const s=[...arr].sort((a,b)=>a-b);const m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;}
function copyBookLink(id,btn){
  const url=location.origin+location.pathname+"#book="+id;
  const CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
  const flash=(msg,ok)=>{
    if(!btn)return;
    const t=btn.querySelector(".ctoast");
    if(t)t.innerHTML=(ok?CHECK:"")+"<span>"+msg+"</span>";
    btn.classList.add("copied");
    btn.classList.toggle("copyfail",!ok);
    clearTimeout(btn._ctid);
    btn._ctid=setTimeout(()=>{btn.classList.remove("copied","copyfail");},1700);
  };
  const done=()=>flash("Link copied",true);
  const fail=()=>flash("Copy failed",false);
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(url).then(done).catch(()=>fallbackCopy(url,done,fail));
  }else{
    fallbackCopy(url,done,fail);
  }
}
function fallbackCopy(text,cb,errcb){try{const t=document.createElement("textarea");t.value=text;t.style.position="fixed";t.style.opacity="0";document.body.appendChild(t);t.select();const ok=document.execCommand("copy");document.body.removeChild(t);if(ok){cb&&cb();}else{errcb?errcb():(cb&&cb());}}catch(e){errcb&&errcb();}}
function escRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}
function hl(text,tokens){
  let out=esc(text||"");
  tokens.forEach(t=>{if(!t)return;out=out.replace(new RegExp("("+escRe(esc(t))+")","ig"),"<mark>$1</mark>");});
  return out;
}
function snippet(text,tokens){
  if(!text)return "";
  const low=text.toLowerCase();
  let pos=-1;
  for(const t of tokens){const i=low.indexOf(t);if(i>=0&&(pos<0||i<pos))pos=i;}
  if(pos<0)return hl(text.slice(0,220),tokens);
  const start=Math.max(0,pos-70);
  const frag=(start>0?"\u2026":"")+text.slice(start,start+240)+(start+240<text.length?"\u2026":"");
  return hl(frag,tokens);
}
function searchBooks(q){
  const tokens=q.toLowerCase().split(/\s+/).filter(Boolean);
  if(!tokens.length)return [];
  const res=[];
  BOOKS.forEach(b=>{
    const title=(b.title||"").toLowerCase();
    const author=(b.author||"").toLowerCase();
    const themes=(b.themes||[]).map(t=>t===tname(t)?t:t+" "+tname(t)).join(" ").toLowerCase();
    const tags=(b.tags||"").toLowerCase();
    const summary=(b.summary||"").toLowerCase();
    const core=(b.core||[]).join(" \u00b7 ").toLowerCase();
    const hay=[title,author,themes,tags,summary,core];
    let score=0;const where=new Set();
    const ok=tokens.every(t=>{
      let hit=false;
      if(title.includes(t)){hit=true;where.add("title");score+=title===t?100:(title.startsWith(t)?40:title.split(/\s+/).includes(t)?22:12);}
      if(author.includes(t)){hit=true;where.add("author");score+=author.startsWith(t)?30:18;}
      if(themes.includes(t)){hit=true;where.add("theme");score+=14;}
      if(tags.includes(t)){hit=true;where.add("tag");score+=14;}
      if(summary.includes(t)){hit=true;where.add("description");score+=6;}
      if(core.includes(t)){hit=true;where.add("key ideas");score+=5;}
      return hit;
    });
    if(ok)res.push({b,score,where:[...where]});
  });
  return res.sort((a,b)=>b.score-a.score||(b.b.dateRead||"").localeCompare(a.b.dateRead||""));
}
function runSearch(){
  const si=$("#searchInput"); if(!si)return;
  const q=si.value.trim();
  const meta=$("#searchMeta"),box=$("#searchResults");
  if(!q){meta.textContent="";box.innerHTML='<div class="search-empty">Search across titles, authors, themes, tags, and the full text of every description.</div>';return;}
  const tokens=q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits=searchBooks(q);
  meta.textContent=`${hits.length} ${hits.length===1?"match":"matches"} for \u201c${q}\u201d`;
  if(!hits.length){box.innerHTML='<div class="search-empty">No matches. Try a different term \u2014 an author, a theme, or a word from a description.</div>';return;}
  box.innerHTML=hits.slice(0,60).map(({b,where})=>{
    const themeTags=(b.themes||[]).map(t=>`<span class="sr-tag theme" style="background:${THEME_COLORS[t]||'#8a8f98'}">${hl(tname(t),tokens)}</span>`).join("");
    const tagBits=(b.tags||"").split(",").map(s=>s.trim()).filter(Boolean).slice(0,4).map(t=>`<span class="sr-tag">${hl(t,tokens)}</span>`).join("");
    const snip=snippet(b.summary,tokens);
    return `<a class="sr-item" href="${bookHref(b.id)}">
      ${tgCover(b)}
      <div class="sr-body">
        <div class="sr-title">${hl(b.title,tokens)}</div>
        <div class="sr-by">${hl(b.author,tokens)}${b.yearRead?` \u00b7 read ${esc(b.yearRead)}`:""}</div>
        <div class="sr-tags">${themeTags}${tagBits}</div>
        ${snip?`<div class="sr-snip">${snip}</div>`:""}
        <div class="sr-where">matched in ${where.join(" \u00b7 ")}</div>
      </div>
    </a>`;
  }).join("");
}
function openSearch(){const m=$("#searchModal");if(!m)return;m.classList.add("open");loadBooks().then(runSearch);setTimeout(()=>$("#searchInput").focus(),60);}
function closeSearch(){const m=$("#searchModal");if(m)m.classList.remove("open");}
let _srT;on("#searchInput","input",()=>{clearTimeout(_srT);_srT=setTimeout(runSearch,140);});
on("#searchModal","click",e=>{if(e.target.id==="searchModal")closeSearch();});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape")closeSearch();
});

/* ===== Recommend-a-book form (Formspree) ===== */
const REC_ENDPOINT="https://formspree.io/f/mbderepk";
/* One form, one Formspree endpoint, two framings. "contact" drops the book fields to
   optional and retitles — a general message and a book recommendation are the same
   envelope, and a second endpoint would be a second thing to keep working. */
const REC_MODES={
  recommend:{title:"Recommend a book",sub:"Read something I\u2019d love? Send it my way \u2014 I\u2019m always adding to the stack.",
    label:"Book title",send:"Send recommendation",why:"Why this one? <em>(optional)</em>",requireBook:true},
  contact:{title:"Get in touch",sub:"A question, a correction, or just something worth reading \u2014 it all lands in the same inbox.",
    label:"Book title <em>(optional)</em>",send:"Send message",why:"Your message",requireBook:false},
};
let REC_MODE="recommend";
function openRec(mode){
  const m=$("#recModal");if(!m)return;
  const cfg=REC_MODES[mode]||REC_MODES.recommend;REC_MODE=(mode in REC_MODES)?mode:"recommend";
  const t=$("#recTitle"),sub=m.querySelector(".rec-sub"),btn=$("#recSubmit"),
        bookLab=m.querySelector('label[data-f="book_title"] span'),
        whyLab=m.querySelector('label[data-f="comments"] span');
  if(t)t.textContent=cfg.title;
  if(sub)sub.innerHTML=cfg.sub;
  if(btn)btn.textContent=cfg.send;
  if(bookLab)bookLab.innerHTML=cfg.label;
  if(whyLab)whyLab.innerHTML=cfg.why;
  m.classList.add("open");
  setTimeout(()=>{const f=m.querySelector("input[name=name]");if(f)f.focus();},60);
}
function closeRec(){const m=$("#recModal");if(m)m.classList.remove("open");}
(function(){
  const modal=$("#recModal");if(!modal)return;
  modal.addEventListener("click",e=>{if(e.target.id==="recModal")closeRec();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeRec();});
  const form=$("#recForm"),statusEl=$("#recStatus"),btn=$("#recSubmit");
  form.addEventListener("input",e=>{const f=e.target.closest(".rec-field");if(f)f.classList.remove("invalid");});
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    statusEl.className="rec-status";statusEl.textContent="";
    // validation
    let firstBad=null;
    (REC_MODE==="contact"?["name","email"]:["name","email","book_title"]).forEach(n=>{
      const inp=form.elements[n],fld=inp.closest(".rec-field");
      let bad=!inp.value.trim();
      if(n==="email"&&inp.value.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inp.value.trim()))bad=true;
      if(bad){fld.classList.add("invalid");if(!firstBad)firstBad=inp;}
    });
    if(firstBad){statusEl.className="rec-status err";statusEl.textContent="Please fill in the highlighted fields.";firstBad.focus();return;}
    btn.disabled=true;const orig=btn.textContent;btn.textContent="Sending\u2026";
    try{
      const res=await fetch(REC_ENDPOINT,{method:"POST",headers:{"Accept":"application/json"},body:new FormData(form)});
      if(res.ok){
        modal.querySelector(".rec-sheet").innerHTML=
          '<button class="rec-close" aria-label="Close" onclick="closeRec()">&times;</button>'+
          '<div class="rec-done"><div class="rec-check"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>'+
          '<h3>Thank you!</h3><p>Your recommendation is on its way to Alex.</p></div>';
      } else {
        let msg="Something went wrong \u2014 please try again.";
        try{const d=await res.json();if(d&&d.errors&&d.errors.length)msg=d.errors.map(x=>x.message).join(", ");}catch(_){}
        statusEl.className="rec-status err";statusEl.textContent=msg;btn.disabled=false;btn.textContent=orig;
      }
    }catch(_){
      statusEl.className="rec-status err";statusEl.textContent="Network error \u2014 please try again.";btn.disabled=false;btn.textContent=orig;
    }
  });
})();



/* ===== Connections force graph (vanilla, canvas) ===== */

/* Replaces a cover <img> with the themed placeholder when the file is absent.
   This is the successor to the deleted probeImg chain: one real request per visible
   cover, no speculative probe, and no Open Library / Google Books fallback. */
function phCover(img) {
  const wrap = img.parentNode;
  if (!wrap) return;
  const b = BOOKS[+img.dataset.i];
  wrap.innerHTML = b ? phHTML(b) : '';
}
window.phCover = phCover;

/* Nav toggle for generated pages. */
on('#navToggle', 'click', toggleMenu);

/* Explore menu. A <details>, so it works with no JavaScript; this only closes it on an
   outside click or Escape, the way a menu is expected to behave. */
document.addEventListener('click', (e) => {
  const d = document.getElementById('exploreMenu');
  if (d && d.open && !d.contains(e.target)) d.open = false;
});

/* The Escape key closed three overlays in the SPA; two of them are retired. */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeSearch(); closeRec();
    const d = document.getElementById('exploreMenu');
    if (d && d.open) { d.open = false; d.querySelector('summary').focus(); }
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); openSearch(); }
  // "/" opens search from anywhere (26 Dec 2026), unless the visitor is typing somewhere.
  // Pressed again while the search box is still empty, it closes search instead of typing a "/".
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    const t = e.target, tag = (t && t.tagName) || '';
    const m = document.getElementById('searchModal');
    if (m && m.classList.contains('open')) {
      const q = document.getElementById('searchInput');
      if (q && !q.value) { e.preventDefault(); closeSearch(); }
      return;
    }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (t && t.isContentEditable)) return;
    e.preventDefault(); openSearch();
  }
});
window.bookHref = bookHref;
window.tname = tname;
window.loadBooks = loadBooks;

/* Themes hub share bar (26 Dec 2026): hide a theme's name when it would be cut off, and show
   the full name, count and share in a tip on hover or keyboard focus instead. */
(function () {
  const bar = document.querySelector('.tv-bar');
  if (!bar) return;
  const wrap = document.createElement('div'); wrap.className = 'tv-wrap';
  bar.parentNode.insertBefore(wrap, bar); wrap.appendChild(bar);
  const tip = document.createElement('div'); tip.className = 'tv-tip'; tip.setAttribute('aria-hidden', 'true'); wrap.appendChild(tip);
  const segs = [...bar.querySelectorAll('a')];
  function fit() {
    segs.forEach((a) => { a.classList.remove('tight'); const s = a.querySelector('span'); if (s && s.scrollWidth > s.clientWidth + 1) a.classList.add('tight'); });
  }
  function show(a) {
    const r = a.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    tip.style.setProperty('--c', a.style.getPropertyValue('--c'));
    tip.innerHTML = '<i></i>' + a.dataset.tip;
    tip.style.left = Math.min(Math.max(r.left + r.width / 2 - w.left, 90), w.width - 90) + 'px';
    tip.style.top = (r.top - w.top) + 'px';
    tip.classList.add('show');
  }
  const hide = () => tip.classList.remove('show');
  segs.forEach((a) => { a.addEventListener('mouseenter', () => show(a)); a.addEventListener('focus', () => show(a)); a.addEventListener('mouseleave', hide); a.addEventListener('blur', hide); });
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 120); });
})();
