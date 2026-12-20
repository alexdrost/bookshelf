/* Originally split out of the old single-page app. HAND-MAINTAINED: edit this file
   directly. (The splitter, tools/extract-js.mjs, and its source were deleted in Nov 2026.) */
let tyMetric="books";
function renderTime(){
  renderYearStack();
  const pre=BOOKS.filter(b=>b.yearRead&&b.yearRead<YEAR_FLOOR).length;
  $("#undatedNote").textContent=`${PRE_LABEL} is grouped \u2014 ${pre} books. Years are broken out from ${YEAR_FLOOR} on, though my Goodreads use only got consistent in 2023. ${BOOKS.filter(b=>!b.dateRead).length} undated reads aren\u2019t shown.`;
  renderYearReview();
  stackDetailDefault();
}
function renderYearStack(){
  const counts={};BOOKS.forEach(b=>{if(b.yearRead)counts[ybucket(b.yearRead)]=(counts[ybucket(b.yearRead)]||0)+1;});
  const years=yearOrder().filter(y=>counts[y]);
  const usePages=tyMetric==="pages";
  // theme totals per year, by chosen metric.
  // Each book is split fractionally across its themes (weight / themeCount) so the
  // stacked segments still show the theme mix but the column total equals the true
  // book count (or true page total) — not an inflated multi-counted sum.
  const ty={};years.forEach(y=>ty[y]={});
  BOOKS.forEach(b=>{if(!b.yearRead)return;const yk=ybucket(b.yearRead);if(!ty[yk])return;const nthemes=(b.themes&&b.themes.length)||0;if(!nthemes)return;const w=(usePages?num(b):1)/nthemes;b.themes.forEach(t=>{ty[yk][t]=(ty[yk][t]||0)+w;});});
  const colTotals=years.map(y=>Object.values(ty[y]).reduce((a,b)=>a+b,0));
  const stackMax=Math.max(...colTotals,1);
  const fmtTot=v=>usePages?(v>=1000?Math.round(v/1000)+"k":Math.round(v)):Math.round(v);
  $("#themeStack").innerHTML=years.map((y,idx)=>{
    const segs=THEME_ORDER.filter(t=>ty[y][t]).map(t=>{
      const frac=ty[y][t]/(colTotals[idx]||1);
      return `<div class="seg" data-t="${esc(t)}" data-y="${y}" style="height:${frac*100}%;background:${THEME_COLORS[t]}"></div>`;
    }).join("");
    const colH=Math.round(colTotals[idx]/stackMax*230);
    return `<div class="stackcol"><span class="stot">${fmtTot(colTotals[idx])}</span><div class="stackbar" style="height:${colH}px">${segs}</div><span class="yr">${y}</span></div>`;
  }).join("");
  $("#stackLegend").innerHTML=THEME_ORDER.map(t=>`<div class="it"><span class="sw" style="background:${THEME_COLORS[t]}"></span>${esc(tname(t))}</div>`).join("");
  /* The chart used to feed a 300px panel pinned to its right, which cost the stack a
     third of its width and left the panel empty until you hovered. The books now come
     to the cursor instead, in the same anchored popover the month chart uses — same
     interaction on both charts, and the stack gets the full column width back. */
  $$("#themeStack .seg").forEach(el=>{
    const t=el.dataset.t, y=el.dataset.y, col=el.closest(".stackcol");
    const list=BOOKS.filter(b=>ybucket(b.yearRead)===y&&(b.themes||[]).includes(t))
      .sort((a,b)=>(b.dateRead||"").localeCompare(a.dateRead||""));
    // The pre-floor bucket is a bucket, not a route; only real years have a page to send people to.
    const more=/^\d{4}$/.test(y)?"/"+y:"";
    el.addEventListener("mouseenter",()=>{
      keepListPop();
      markHot(col,"#themeStack .stackcol");
      el.classList.add("seg-hot");
      // Anchor to the whole column, not the band. Anchoring to a band put the card
      // halfway up the chart for a low segment and made it read as unattached.
      showBookListPop(col||el,tname(t),`${y} · ${list.length} book${list.length===1?"":"s"}`,list,THEME_COLORS[t],more);
    });
    el.addEventListener("mouseleave",()=>{
      el.classList.remove("seg-hot");
      if(col)col.classList.remove("col-hot");   // or the band stays lit behind you
      hideListPopSoon();
    });
  });
}

/* ---------------------------------------------------------------- shared chart popover
   One renderer for both charts. Rows are real anchors — Alex asked for the books in
   these charts to be reachable, and a popover you can put the pointer inside is the
   only way that works. #listpop gets `pick`, which turns pointer-events back on. */
function popRows(books,max,moreHref){
  const MAX=max||6;
  const rows=books.slice(0,MAX).map(b=>{
    const tc=(b.themes&&b.themes.length&&THEME_COLORS[b.themes[0]])||"#9aa0a6";
    return `<a class="mbk-row" href="${bookHref(b.id)}">`+
      `<img class="mbk-cov" loading="lazy" src="/covers/${b.id}.jpg" data-s="0" data-isbn="${b.isbn||''}" data-tc="${tc}" onerror="mtImgErr(this)">`+
      `<span class="mbk-meta"><span class="mbk-t">${esc(b.title.split(":")[0])}</span><span class="mbk-a">${esc(b.author)}</span></span>`+
    `</a>`;
  }).join("");
  if(books.length<=MAX)return rows;
  const n=books.length-MAX;
  // A dead "+31 more" is a dead end. Where there is a page holding the rest, link it.
  return rows+(moreHref
    ? `<a class="lpmore lpmore-link" href="${moreHref}">+${n} more \u2014 see them all \u2192</a>`
    : `<div class="lpmore">+${n} more</div>`);
}
function showBookListPop(el,title,sub,books,dot,moreHref){
  const lp=$("#listpop"); if(!lp)return;
  lp.classList.add("mtpop","pick");
  lp.innerHTML=`<div class="lph">${dot?`<span class="lpdot" style="background:${dot}"></span>`:""}${esc(title)}</div>`+
    `<div class="lpsub">${esc(sub)}</div>`+
    `<div class="mbk-rows">${books.length?popRows(books,6,moreHref):`<div class="sd-empty">No books here.</div>`}</div>`;
  lp.classList.add("show");
  anchorPop(el);
}
/* Highlight the column the pointer is actually on. Without it the popover floats
   above a wall of identical bars with nothing saying which one it belongs to. */
function markHot(col,scope){
  $$(scope).forEach(c=>c.classList.remove("col-hot"));
  if(col)col.classList.add("col-hot");
}

/* THEMES */
let mtMetric="books";
function renderMonthTrend(){
  const usePages=mtMetric==="pages";
  const ymB={},ymP={},ymT={},ymTc={},ymBk={}; // ymT[k][theme]=metric value (fractional); ymTc[k][theme]=book count; ymBk[k]=book objects
  BOOKS.forEach(b=>{const m=/^(\d{4})\/(\d{2})/.exec(b.dateRead);if(!m)return;const k=m[1]+"/"+m[2];if(k<YEAR_FLOOR+"/01")return;
    ymB[k]=(ymB[k]||0)+1;ymP[k]=(ymP[k]||0)+num(b);(ymBk[k]=ymBk[k]||[]).push(b);
    const nthemes=(b.themes&&b.themes.length)||0;ymT[k]=ymT[k]||{};ymTc[k]=ymTc[k]||{};if(nthemes){const w=(usePages?num(b):1)/nthemes;b.themes.forEach(t=>{ymT[k][t]=(ymT[k][t]||0)+w;ymTc[k][t]=(ymTc[k][t]||0)+1;});}});
  const keys=Object.keys(ymB).sort();
  if(!keys.length){$("#mtBars").innerHTML="";return;}
  const [y0,m0]=keys[0].split("/").map(Number), [y1,m1]=keys[keys.length-1].split("/").map(Number);
  const span=[];for(let y=y0,m=m0;y<y1||(y===y1&&m<=m1);){span.push(y+"/"+String(m).padStart(2,"0"));m++;if(m>12){m=1;y++;}}
  const MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const totalOf=k=>{const o=ymT[k];return o?Object.values(o).reduce((a,b)=>a+b,0):0;};
  const max=Math.max(...span.map(totalOf),1);
  // which themes are actually present, for the legend
  const present=new Set();span.forEach(k=>{if(ymT[k])Object.keys(ymT[k]).forEach(t=>present.add(t));});
  $("#mtBars").innerHTML=span.map(k=>{
    const tot=totalOf(k);const h=tot/max*100;const o=ymT[k]||{};
    const segs=THEME_ORDER.filter(t=>o[t]).map(t=>`<div class="mseg" style="height:${o[t]/(tot||1)*100}%;background:${THEME_COLORS[t]}"></div>`).join("");
    const [y,m]=k.split("/");
    // label from the true monthly totals, not the fractional theme-split sum
    const rawBooks=ymB[k]||0, rawPages=ymP[k]||0;
    const label=rawBooks>0?(usePages?(rawPages/1000).toFixed(1)+"k":String(Math.round(rawBooks))):"";
    const tag=rawBooks>0?'a':'div', href=rawBooks>0?` href="/${y}#m-${m}"`:'';
    return `<${tag}${href} class="mt-col ${tot===0?'zero':''} ${m==='01'?'jan':''}" data-k="${k}"><span class="mt-n">${label}</span><div class="mt-bar" style="height:${h}%">${segs}</div></${tag}>`;
  }).join("");
  // year axis labels positioned by first month of each year present in span
  const years=[...new Set(span.map(k=>k.split("/")[0]))];
  $("#mtAxis").innerHTML=years.map(yr=>{
    const widthMonths=span.filter(k=>k.startsWith(yr)).length;
    return `<div class="mt-yr" style="flex:${widthMonths} 0 0">${yr}</div>`;
  }).join("");
  $("#mtLegend").innerHTML=THEME_ORDER.filter(t=>present.has(t)).map(t=>`<div class="it"><span class="sw" style="background:${THEME_COLORS[t]}"></span>${esc(tname(t))}</div>`).join("");
  $$("#mtBars .mt-col").forEach(el=>{
    const k=el.dataset.k;const [y,m]=k.split("/");
    const label=MN[+m-1]+" "+y;
    const nb=ymB[k]||0;
    const pages=Math.round(ymP[k]||0);
    // chronological within the month (oldest first) — reads naturally on a timeline
    const list=(ymBk[k]||[]).slice().sort((a,b)=>(a.dateRead||"").localeCompare(b.dateRead||""));
    bindMonthPop(el,label,nb,pages,list);
  });
}
function bindMonthPop(el,label,nb,pages,books){
  // Anchored, not cursor-tracked: see anchorPop() in app.js. The popover stops
  // skittering, the column it belongs to lights up, and its rows can be clicked.
  el.addEventListener("mouseenter",()=>{
    keepListPop();
    markHot(el,"#mtBars .mt-col");
    showMonthPop(el,label,nb,pages,books);
  });
  el.addEventListener("mouseleave",()=>{el.classList.remove("col-hot");hideListPopSoon();});
}
function showMonthPop(el,label,nb,pages,books){
  const lp=$("#listpop"); if(!lp)return;
  lp.classList.add("mtpop","pick"); // fixed-width mode: no resize as you sweep across months
  if(nb===0){
    lp.innerHTML=`<div class="lph">${esc(label)}</div><div class="lpsub">no books finished</div>`;
    lp.classList.add("show");anchorPop(el);return;
  }
  lp.innerHTML=`<div class="lph">${esc(label)}</div>`+
    `<div class="mp-tot"><span><b>${nb}</b> book${nb===1?"":"s"}</span><span><b>${pages.toLocaleString()}</b> pages</span></div>`+
    `<div class="mbk-rows">${popRows(books,6,el.getAttribute&&el.getAttribute("href")||"")}</div>`;
  lp.classList.add("show");anchorPop(el);
}
on("#mtToggle","click",e=>{const b=e.target.closest("button");if(!b)return;mtMetric=b.dataset.m;$$("#mtToggle button").forEach(x=>x.classList.toggle("on",x===b));renderMonthTrend();});
on("#tyToggle","click",e=>{const b=e.target.closest("button");if(!b)return;tyMetric=b.dataset.m;$$("#tyToggle button").forEach(x=>x.classList.toggle("on",x===b));renderYearStack();});

function renderYearReview(only){
  // Was a hardcoded ["2025","2024","2023","2022"], which had already gone stale —
  // it never showed 2026 and never showed 2021. Derived from the data now, newest
  // first, from the year floor up, so it cannot drift again.
  // `only` renders a single year's card — the year page puts its own card on top.
  const host=$("#yearReview"); if(!host)return;
  const years=[...new Set(BOOKS.map(b=>b.yearRead).filter(y=>y&&y>=YEAR_FLOOR))].sort().reverse()
    .filter(y=>!only||y===only);
  const MNF=["January","February","March","April","May","June","July","August","September","October","November","December"];
  const html=years.map(y=>{
    const list=BOOKS.filter(b=>b.yearRead===y);
    const pages=list.map(num).filter(n=>n>0);
    const totPages=pages.reduce((a,b)=>a+b,0);
    const avgPages=pages.length?Math.round(totPages/pages.length):0;
    const authors=new Set(list.map(b=>b.author)).size;
    // theme tallies
    const tc={};list.forEach(b=>b.themes.forEach(t=>tc[t]=(tc[t]||0)+1));
    const themeEntries=Object.entries(tc).sort((a,b)=>b[1]-a[1]);
    const topThemes=themeEntries.slice(0,4);
    const themeTot=themeEntries.reduce((a,b)=>a+b[1],0)||1;
    // busiest month
    const mc={};list.forEach(b=>{const m=/^\d{4}\/(\d{2})/.exec(b.dateRead||"");if(m)mc[+m[1]-1]=(mc[+m[1]-1]||0)+1;});
    const busiest=Object.entries(mc).sort((a,b)=>b[1]-a[1])[0];
    // longest-read callout
    const byLen=[...list].filter(b=>num(b)>0).sort((a,b)=>num(b)-num(a));
    const longest=byLen[0];
    // Standout reads: the Notion `Standout` checkbox, for books read this year. A year
    // with no picks shows none — no most-connected stand-in, because nobody chose those.
    const standoutBase=list.filter(b=>b.standout===true);
    // same titles every load, but shuffled into a fresh order each time (Fisher-Yates)
    const standout=standoutBase.slice();
    for(let i=standout.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[standout[i],standout[j]]=[standout[j],standout[i]];}
    // reading pace (books per month) — for the in-progress year, divide by elapsed months
    const partial=(y===String(new Date().getFullYear()));
    const now=new Date();
    const elapsedMonths = partial ? Math.max(1, now.getMonth()+1) : 12;
    const pace = list.length ? (list.length/elapsedMonths) : 0;
    const paceStr = pace>=10 ? Math.round(pace)+"" : pace.toFixed(1);
    // shortest legit read: ignore implausible page counts (audiobook/data-error entries
    // sit at 1-12pp; the next real book jumps to ~100+, so a 60pp floor cleanly excludes them)
    const shortCandidates=byLen.filter(b=>num(b)>=60);
    const shortest=shortCandidates.length?shortCandidates[shortCandidates.length-1]:null;
    const stats=[
      [totPages.toLocaleString(),"pages"],
      [authors,"authors"],
      [avgPages||"\u2014","avg pp"],
      ["~"+paceStr,"books / month"]
    ];
    // theme-mix proportional bar — every theme gets its own color across the full bar
    const barSegs=themeEntries.map(([t,c])=>`<span class="yir-mixseg" data-tt="${esc(tname(t))}" data-ts="${Math.round(c/themeTot*100)}% \u00b7 ${c} book${c===1?"":"s"}" style="flex:${c};background:${THEME_COLORS[t]||'#8a8f98'}"></span>`).join("");
    // legend pills: only the larger themes (keep to ~two lines) — the full mix stays in the bar + hover
    const chipThemes=themeEntries.filter(([,c],i)=>i<4||c/themeTot>=0.08).slice(0,7);
    const themeChips=chipThemes.map(([t,c])=>`<span class="yir-th" style="background:${THEME_COLORS[t]||'#8a8f98'}"><span>${esc(tname(t))}</span><span class="yc">${Math.round(c/themeTot*100)}%</span></span>`).join("");
    const books=standout.map(b=>`<a class="yir-bk" href="${bookHref(b.id)}" onmouseenter="showBookPop(event,${ID2I[b.id]})" onmousemove="moveBookPop(event)" onmouseleave="hideBookPop()">${yirCover(b)}<div class="yir-bk-meta"><div class="yc-t">${esc(b.title.split(":")[0])}</div><div class="yc-a">${esc(b.author)}</div></div></a>`).join("");
    // highlight callouts
    const calls=[];
    if(busiest)calls.push(`<span class="yir-call"><span class="yir-call-l">Busiest month</span><span class="yir-call-v">${MNF[+busiest[0]]} \u00b7 ${busiest[1]} book${busiest[1]===1?"":"s"}</span></span>`);
    if(longest)calls.push(`<span class="yir-call"><span class="yir-call-l">Longest read</span><span class="yir-call-v">${esc(longest.title.split(":")[0])} \u00b7 ${num(longest)}pp</span></span>`);
    if(shortest&&shortest!==longest)calls.push(`<span class="yir-call"><span class="yir-call-l">Shortest read</span><span class="yir-call-v">${esc(shortest.title.split(":")[0])} \u00b7 ${num(shortest)}pp</span></span>`);
    return `<div class="yir-card" id="yir-${y}">
      <div class="yir-top">
        <div class="yir-yr">${y}</div>
        <div class="yir-hero"${only?"":` onclick="location.href='/${y}'" title="See all ${list.length} books from ${y}"`}>
          <div class="yir-hero-n">${list.length}</div>
          <div class="yir-hero-l">books read in ${y}</div>
        </div>
      </div>
      <div class="yir-stats">${stats.map(s=>`<div class="yir-stat"><div class="v">${s[0]}</div><div class="l">${s[1]}</div></div>`).join("")}</div>
      <div class="yir-main">
        <div class="yir-col">
          <div class="yir-h">Theme mix</div>
          <div class="yir-mix">${barSegs}</div>
          <div class="yir-themes">${themeChips}</div>
          <div class="yir-calls">${calls.join("")}</div>
        </div>
        <div class="yir-col">
          ${books?`<div class="yir-h">Standout reads</div>
          <div class="yir-books">${books}</div>`:""}
          ${only?"":`<button class="yir-seeall" onclick="location.href='/${y}'">See my full ${y} <span class="arr" aria-hidden="true">&rarr;</span></button>`}
        </div>
      </div>
    </div>`;
  }).join("");
  host.innerHTML=html;
  $$("#yearReview .yir-mixseg").forEach(el=>{ if(el.dataset.tt) bindTip(el,el.dataset.tt,el.dataset.ts||""); });
  observeYirCovers();
}
function sdRows(list){
  if(!list.length)return `<div class="sd-empty">No books here.</div>`;
  return list.map(b=>`<a class="sd-item" href="${bookHref(b.id)}"><span class="si-t">${esc(b.title.split(":")[0])}</span><span class="si-a">${esc((b.author||"").split(" ").slice(-1)[0])}</span></a>`).join("");
}
/* The stacked charts no longer ship a side panel — the hover popover replaced it, so
   the stack can run full width. These two are kept, guarded, because the page-boot
   scripts still call them and a hard throw there would kill the rest of the render. */
function stackDetail(theme,year){
  if(!$("#stackDetail"))return;
  const full=BOOKS.filter(b=>ybucket(b.yearRead)===year&&b.themes.includes(theme)).sort((a,b)=>(b.dateRead||"").localeCompare(a.dateRead||""));
  const list=full.slice(0,8);
  $("#sdDot").style.background=THEME_COLORS[theme]||"#8a8f98";
  $("#sdTitle").textContent=tname(theme);
  $("#sdSub").textContent=full.length>8?`${year} \u00b7 ${full.length} books \u00b7 showing 8`:`${year} \u00b7 ${full.length} book${full.length===1?"":"s"}`;
  $("#sdList").innerHTML=sdRows(list);
}
function stackDetailDefault(){
  if(!$("#stackDetail"))return;
  const recent=BOOKS.filter(b=>b.dateRead).sort((a,b)=>(b.dateRead||"").localeCompare(a.dateRead||"")).slice(0,8);
  $("#sdDot").style.background="var(--blue)";
  $("#sdTitle").textContent="Recent reads";
  $("#sdSub").textContent="Hover a segment to see its books";
  $("#sdList").innerHTML=sdRows(recent);
}
function renderProfile(L){
  L=L||BOOKS;
  const traits=[];
  const isAll=!(LENS.year||LENS.theme||LENS.author);
  const lensYears=[...new Set(L.map(b=>b.yearRead).filter(Boolean))];
  // recency
  const gaps=L.map(b=>(b.yearRead&&/-?\d/.test(b.yearPub||""))?(+b.yearRead-parseInt(b.yearPub)):null).filter(g=>g!=null&&g>=0).sort((a,b)=>a-b);
  if(gaps.length>=4){const med=gaps[Math.floor(gaps.length/2)];const sameYr=gaps.filter(g=>g===0).length;
    traits.push(["A recency reader",`Half these books were published within ${med} year${med===1?"":"s"} of when I read them, and ${sameYr} I read the same year they came out.`]);}
  // day
  const wd=Array(7).fill(0);const WN=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  L.forEach(b=>{const w=weekdayOf(b);if(w>=0)wd[w]++;});
  const top=wd.indexOf(Math.max(...wd));const wtot=wd.reduce((a,b)=>a+b,0);
  if(wtot>=5)traits.push([`${WN[top]} is the finish line`,`More books get closed out on ${WN[top]}s than any other day here \u2014 ${Math.round(wd[top]/wtot*100)}% of finishes.`]);
  // depth vs breadth
  const authors=lensAuthorCounts(L);const repeat=Object.values(authors).filter(x=>x.length>1).reduce((a,x)=>a+x.length,0);
  const topA=Object.entries(authors).sort((a,b)=>b[1].length-a[1].length)[0];
  if(topA&&topA[1].length>1)traits.push(["Deep on a few voices",`${Math.round(repeat/L.length*100)}% comes from authors I return to \u2014 led by ${topA[0]} at ${topA[1].length} books.`]);
  // dominant theme (skip if a single theme is the lens)
  if(!LENS.theme){const tc={};L.forEach(b=>b.themes.forEach(t=>tc[t]=(tc[t]||0)+1));const ts=Object.entries(tc).sort((a,b)=>b[1]-a[1]);
    if(ts.length>=3)traits.push([`Anchored in ${tname(ts[0][0])}`,`It touches ${Math.round(ts[0][1]/L.length*100)}% here, with ${tname(ts[1][0])} and ${tname(ts[2][0])} close behind.`]);}
  // pace (only meaningful across multiple years)
  const yc={};L.forEach(b=>{if(b.yearRead)yc[ybucket(b.yearRead)]=(yc[ybucket(b.yearRead)]||0)+1;});
  const full=fullYears().filter(y=>yc[y]);
  if(full.length>=2){const avg=Math.round(full.reduce((a,y)=>a+yc[y],0)/full.length);
    traits.push(["A steady ~"+avg+"-a-year habit",`Across the full years ${spanLabel(full)} that's roughly ${avg} books a year \u2014 about one every ${Math.round(365/avg)} days.`]);}
  else if(LENS.year && LENS.year!==PRE_LABEL && yc[LENS.year]){traits.push([`${L.length} books in ${LENS.year}`,`That's about one every ${Math.round(365/L.length)} days through the year.`]);}
  // length
  const pages=L.map(num).filter(n=>n>0);
  if(pages.length){const avgp=Math.round(pages.reduce((a,b)=>a+b,0)/pages.length);const med=Math.round(median(pages));
    traits.push(["Mid-length by taste",`Typical read here is about ${med} pages (mean ${avgp}) \u2014 substantial nonfiction, rarely a doorstop.`]);}
  // theme-lens specific opener
  if(LENS.theme){traits.unshift([`${L.length} ${tname(LENS.theme)} books`,`How this corner of the shelf behaves on its own.`]);}
  if(LENS.author){traits.unshift([`Everything by ${LENS.author}`,`${L.length} book${L.length===1?"":"s"} in the library.`]);}
  $("#profile h3").textContent = isAll ? "My reading profile" : "Reading profile \u2014 "+[LENS.year,LENS.theme&&tname(LENS.theme),LENS.author].filter(Boolean).join(" \u00b7 ");
  $("#traits").innerHTML=traits.map(t=>`<div class="trait"><div class="th">${t[0]}</div><div class="tb">${t[1]}</div></div>`).join("");
}
const WD=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
function weekdayOf(b){const m=/^(\d{4})\/(\d{2})\/(\d{2})/.exec(b.dateRead);if(!m)return -1;const d=new Date(+m[1],+m[2]-1,+m[3]);return (d.getDay()+6)%7;}
function decadeOf(b){const y=parseInt(b.yearPub);return isFinite(y)?Math.floor(y/10)*10:null;}
function lenBucket(b){const p=num(b);if(!p)return null;if(p<150)return"<150";if(p<250)return"150\u2013250";if(p<350)return"250\u2013350";if(p<450)return"350\u2013450";if(p<600)return"450\u2013600";return"600+";}
const LEN_ORDER=["<150","150\u2013250","250\u2013350","350\u2013450","450\u2013600","600+"];
function freshBand(b){if(!b.yearRead||!/-?\d/.test(b.yearPub||""))return null;const g=+b.yearRead-parseInt(b.yearPub);if(g<0)return null;if(g===0)return"same year";if(g===1)return"within 1 yr";if(g<=3)return"2\u20133 yrs";if(g<=10)return"4\u201310 yrs";return"10+ yrs";}
const FRESH_ORDER=["same year","within 1 yr","2\u20133 yrs","4\u201310 yrs","10+ yrs"];
const FRESH_COLORS={"same year":"#245a96","within 1 yr":"#2e6fb5","2\u20133 yrs":"#5b97d4","4\u201310 yrs":"#9a6b4f","10+ yrs":"#d98c1f"};

let paceMetric="books";
/* Year lists derived from the DATA. These were hardcoded to 2023–2026 and would have
   silently dropped 2027 on 1 January. 2023 stays the floor: it is when the Goodreads
   dates became consistent. */
function yearsFrom(y0){return yearOrder().filter(v=>v!==PRE_LABEL&&v>=y0);}
function fullYears(){return yearsFrom("2023").filter(y=>!partialYear(y));}
function spanLabel(ys){if(!ys.length)return "";const a=ys[0],b=ys[ys.length-1];return a===b?a:a+"\u2013"+b.slice(2);}
let LENS={year:"",theme:"",author:""};
function lensList(){return BOOKS.filter(b=>{
  if(LENS.year){ if(LENS.year===PRE_LABEL){if(!(b.yearRead&&b.yearRead<YEAR_FLOOR))return false;} else if(ybucket(b.yearRead)!==LENS.year)return false; }
  if(LENS.theme && !b.themes.includes(LENS.theme))return false;
  if(LENS.author && b.author!==LENS.author)return false;
  return true;
});}
function v0(n){return n+" "+(n===1?"book":"books");}
function median(arr){if(!arr.length)return 0;const s=[...arr].sort((a,b)=>a-b);const m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;}
function deltaHTML(cur,prev,inv){
  if(prev==null||prev===0)return "";
  const d=Math.round((cur-prev)/prev*100);
  if(d===0)return `<span class="delta flat">\u2014</span>`;
  const cls=(d>0)?"up":"down";
  return `<span class="delta ${cls}">${d>0?"+":""}${d}%</span>`;
}

function renderAnalytics(){
  renderProfile(lensList());
  const L=lensList();
  const lensed=(LENS.year||LENS.theme||LENS.author);
  // scope label + populate selects once
  buildLensOptions();
  $("#lensScope").textContent=LENS.year?(`Showing ${LENS.year} \u2014 ${L.length} books`):`All years \u2014 ${L.length} books`;

  // ---- stat cards (lens-aware, with deltas vs full library where meaningful) ----
  const pages=L.map(num).filter(n=>n>0);
  const totalPages=pages.reduce((a,b)=>a+b,0);
  const avgPages=pages.length?Math.round(totalPages/pages.length):0;
  const medPages=pages.length?Math.round(median(pages)):0;
  const authors=lensAuthorCounts(L);
  const repeat=Object.values(authors).filter(x=>x.length>1).reduce((a,x)=>a+x.length,0);
  const yc={};L.forEach(b=>{if(b.yearRead)yc[ybucket(b.yearRead)]=(yc[ybucket(b.yearRead)]||0)+1;});
  const full=fullYears().filter(y=>yc[y]);
  const avgPerYear=full.length?Math.round(full.reduce((a,y)=>a+yc[y],0)/full.length):0;

  const cards=[
    [L.length,"books"+(lensed?" in lens":""),lensed?`of ${BOOKS.length} total`:"",""],
    [totalPages.toLocaleString(),"pages",pages.length+" with counts",""],
    [avgPages,"avg pages","median "+medPages,""],
    ["~"+avgPerYear,"books / year","full years "+spanLabel(full),""],
    [Object.keys(authors).length,"authors",Object.values(authors).filter(x=>x.length>1).length+" read >once",""],
    [L.length?Math.round(repeat/L.length*100)+"%":"0%","from repeat authors",repeat+" books",""],
  ];
  $("#statCards").innerHTML=cards.map(c=>`<div class="stat"><div class="big">${c[0]}</div><div class="lab">${c[1]}</div>${c[2]?`<div class="note">${c[2]}</div>`:""}</div>`).join("");

  renderPace();
  renderCompare();
  renderThemeDyn();

  // ---- month rhythm (lens) ----
  const MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const MNF=["January","February","March","April","May","June","July","August","September","October","November","December"];
  const mbk=Array.from({length:12},()=>[]);L.forEach(b=>{const m=/^\d{4}\/(\d{2})/.exec(b.dateRead);if(m)mbk[+m[1]-1].push(b);});
  const months=mbk.map(a=>a.length);const mmax=Math.max(...months,1);const mpeak=months.indexOf(mmax);
  const monAllLabel = LENS.year ? "" : " (all years)";
  $("#monthBars").innerHTML=months.map((v,i)=>`<div class="mc ${i===mpeak&&v>0?'peakmc':''}" data-mon="${i}"><div class="mb" style="height:${v/mmax*100}%"><span class="ml-v">${v||""}</span></div><span class="ml">${MN[i][0]}</span></div>`).join("");
  $$("#monthBars .mc").forEach(el=>{const i=+el.dataset.mon;const list=mbk[i].sort((a,b)=>(b.dateRead||"").localeCompare(a.dateRead||""));bindList(el,MNF[i],months[i]+" finished"+monAllLabel,list);});
  const mYr=$("#monthBarsYr");if(mYr){mYr.textContent=LENS.year?LENS.year:"";mYr.classList.toggle("on",!!LENS.year);}

  // ---- weekday bars (lens) ----
  const wkb=[[],[],[],[],[],[],[]];L.forEach(b=>{const w=weekdayOf(b);if(w>=0)wkb[w].push(b);});
  const wk=wkb.map(a=>a.length);const wmax=Math.max(...wk,1);const wpeak=wk.indexOf(wmax);
  const WDF=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  $("#weekHeat").innerHTML=wk.map((v,i)=>`<div class="wbcol ${i===wpeak?'peak':''}" data-wd="${i}"><div class="wbar" style="height:${v/wmax*100}%"><span class="wv">${v}</span></div><span class="wl">${WD[i]}</span></div>`).join("");
  $$("#weekHeat .wbcol").forEach(el=>{const i=+el.dataset.wd;const list=wkb[i].sort((a,b)=>(b.dateRead||"").localeCompare(a.dateRead||""));bindList(el,WDF[i]+"s",v0(wk[i])+" books finished",list);});
  const wYr=$("#weekHeatYr");if(wYr){wYr.textContent=LENS.year?LENS.year:"";wYr.classList.toggle("on",!!LENS.year);}

  renderCrosstab(L);
  renderHeatmap(L);

  // ---- length dist (lens) ----
  const lbk={};L.forEach(b=>{const k=lenBucket(b);if(k)(lbk[k]=lbk[k]||[]).push(b);});const lb={};Object.keys(lbk).forEach(k=>lb[k]=lbk[k].length);
  const lmax=Math.max(...Object.values(lb),1);const lpeak=LEN_ORDER.reduce((p,k)=>((lb[k]||0)>(lb[p]||0)?k:p),LEN_ORDER[0]);
  $("#lenBars").innerHTML=LEN_ORDER.map(k=>`<div class="mc ${k===lpeak?'peakmc':''}" data-len="${k}"><div class="mb" style="height:${(lb[k]||0)/lmax*100}%"><span class="ml-v">${lb[k]||""}</span></div><span class="ml">${k}</span></div>`).join("");
  $$("#lenBars .mc").forEach(el=>{const k=el.dataset.len;const list=(lbk[k]||[]).sort((a,b)=>num(b)-num(a));bindList(el,k+" pages",(lb[k]||0)+" books",list);});

  // ---- decade (lens) ----
  const deck={};L.forEach(b=>{const d=decadeOf(b);if(d!=null)(deck[d]=deck[d]||[]).push(b);});const dec={};Object.keys(deck).forEach(d=>dec[d]=deck[d].length);
  const dk=Object.keys(dec).map(Number).sort((a,b)=>a-b);const dmax=Math.max(...Object.values(dec),1);const dpeak=dk.reduce((p,d)=>(dec[d]>dec[p]?d:p),dk[0]);
  $("#decadeBars").innerHTML=dk.map(d=>`<div class="mc ${d===dpeak?'peakmc':''}" data-dec="${d}"><div class="mb" style="height:${dec[d]/dmax*100}%"><span class="ml-v">${dec[d]||""}</span></div><span class="ml">'${String(d).slice(2)}</span></div>`).join("");
  $$("#decadeBars .mc").forEach(el=>{const d=+el.dataset.dec;const list=(deck[d]||[]).sort((a,b)=>(parseInt(a.yearPub)||0)-(parseInt(b.yearPub)||0));bindList(el,d+"s",dec[d]+" books published",list);});

  // ---- freshness (lens) ----
  const fbk={};L.forEach(b=>{const k=freshBand(b);if(k)(fbk[k]=fbk[k]||[]).push(b);});const fb={};Object.keys(fbk).forEach(k=>fb[k]=fbk[k].length);
  const ftot=Object.values(fb).reduce((a,b)=>a+b,0)||1;
  $("#freshBar").innerHTML=FRESH_ORDER.filter(k=>fb[k]).map(k=>{const pct=fb[k]/ftot*100;return `<div class="freshseg" data-f="${k}" style="flex:${fb[k]};background:${FRESH_COLORS[k]}">${pct>7?Math.round(pct)+"%":""}</div>`;}).join("");
  $$("#freshBar .freshseg").forEach(el=>{const k=el.dataset.f;const list=(fbk[k]||[]).sort((a,b)=>(b.dateRead||"").localeCompare(a.dateRead||""));bindList(el,"Read "+k+" after publication",fb[k]+" books",list);});
  $("#freshLegend").innerHTML=FRESH_ORDER.filter(k=>fb[k]).map(k=>`<div class="it"><span class="sw" style="background:${FRESH_COLORS[k]}"></span>${k} &middot; ${fb[k]}</div>`).join("");

  renderRecords(L);
}

function lensAuthorCounts(L){const m={};L.forEach(b=>{if(!b.author)return;(m[b.author]=m[b.author]||[]).push(b);});return m;}

let lensBuilt=false;
function buildLensOptions(){
  if(lensBuilt)return;lensBuilt=true;
  const ys=yearOrder().filter(y=>BOOKS.some(b=>ybucket(b.yearRead)===y));
  $("#lensYear").innerHTML='<option value="">All years</option>'+ys.map(y=>`<option value="${y}">${y}</option>`).join("");
  
  
  const cmpYears=ys.filter(y=>y!==PRE_LABEL);
  const opts=cmpYears.map(y=>`<option value="${y}">${y}</option>`).join("");
  $("#cmpA").innerHTML=opts;$("#cmpB").innerHTML=opts;
  if(cmpYears.length>=2){$("#cmpA").value=cmpYears[cmpYears.length-2];$("#cmpB").value=cmpYears[cmpYears.length-1];}
  on("#lensYear","change",e=>{LENS.year=e.target.value;renderAnalytics();writeState();});
  
  
  on("#lensReset","click",()=>{LENS={year:"",theme:"",author:""};$("#lensYear").value="";renderAnalytics();writeState();});
  on("#cmpA","change",renderCompare);on("#cmpB","change",renderCompare);
}

function periodBooks(y){return BOOKS.filter(b=>ybucket(b.yearRead)===y);}
/* A year still in progress. Today's date on the reader's clock, but only for the year
   the data says is the latest — a slow or fast clock can't invent or lose a year. */
function partialYear(y){
  const now=new Date();
  const latest=yearOrder().filter(v=>v!==PRE_LABEL).slice(-1)[0];
  if(y!==latest||+y!==now.getFullYear())return null;
  const start=new Date(now.getFullYear(),0,1), end=new Date(now.getFullYear()+1,0,1);
  const MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return {label:`${y} (to ${now.getDate()} ${MN[now.getMonth()]})`, factor:(end-start)/Math.max(1,now-start)};
}
function renderCompare(){
  const A=$("#cmpA").value,B=$("#cmpB").value;if(!A||!B)return;
  const la=periodBooks(A),lb=periodBooks(B);
  const pa=partialYear(A), pb=partialYear(B);
  const pg=l=>{const p=l.map(num).filter(n=>n>0);return p.length?Math.round(p.reduce((a,b)=>a+b,0)/p.length):0;};
  const topTheme=l=>{const c={};l.forEach(b=>b.themes.forEach(t=>c[t]=(c[t]||0)+1));const e=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];return e?e[0]:"\u2014";};
  // [label, A, B, additive?] — only additive metrics (counts that grow through the year)
  // get a pace-adjusted value; averages and distinct counts are left as they are.
  const rows=[
    ["Books read",la.length,lb.length,true],
    ["Pages read",la.map(num).reduce((a,b)=>a+b,0),lb.map(num).reduce((a,b)=>a+b,0),true],
    ["Avg pages/book",pg(la),pg(lb),false],
    ["Distinct authors",new Set(la.map(b=>b.author)).size,new Set(lb.map(b=>b.author)).size,false],
    ["Themes touched",new Set(la.flatMap(b=>b.themes)).size,new Set(lb.flatMap(b=>b.themes)).size,false],
  ];
  const partial=pa||pb;
  const adj=(v,p,add)=>(p&&add)?Math.round(v*p.factor):v;
  const fmt=v=>Number(v).toLocaleString();
  let h=`<tr><th>Metric</th><th class="n">${esc(pa?pa.label:A)}</th><th class="n">${esc(pb?pb.label:B)}</th>`+
    (partial?`<th class="n" title="The in-progress year scaled to a full year at its current pace">At full-year pace</th>`:"")+
    `<th class="n">Change${partial?" (at pace)":""}</th></tr>`;
  h+=rows.map(r=>{
    const a2=adj(r[1],pa,r[3]), b2=adj(r[2],pb,r[3]);
    const paceCell=partial?`<td class="n pace">${r[3]?(pa&&pb?`${fmt(a2)} / ${fmt(b2)}`:fmt(pa?a2:b2)):"\u2014"}</td>`:"";
    return `<tr><td>${r[0]}</td><td class="n">${fmt(r[1])}</td><td class="n">${fmt(r[2])}</td>${paceCell}<td class="n">${deltaHTML(b2,a2)}</td></tr>`;
  }).join("");
  h+=`<tr><td>Top theme</td><td class="n">${esc(tname(topTheme(la)))}</td><td class="n">${esc(tname(topTheme(lb)))}</td>${partial?'<td class="n"></td>':""}<td class="n"></td></tr>`;
  $("#cmpBody").innerHTML=h;
}

function renderThemeDyn(){
  const yShare=(y)=>{const l=periodBooks(y);const tot=l.length||1;const c={};l.forEach(b=>b.themes.forEach(t=>c[t]=(c[t]||0)+1));const s={};THEME_ORDER.forEach(t=>s[t]=(c[t]||0)/tot);return s;};
  const allYears=yearsFrom("2023").filter(y=>periodBooks(y).length);
  const cap=$("#dynCap");

  if(LENS.year && LENS.year!==PRE_LABEL){
    // Year-lens focus: this year vs the prior year
    const yi=allYears.indexOf(LENS.year);
    const prev=yi>0?allYears[yi-1]:null;
    const cur=yShare(LENS.year), pr=prev?yShare(prev):null;
    if(cap)cap.innerHTML=prev?`Change in each theme&rsquo;s share, ${prev} &rarr; <strong>${LENS.year}</strong>.`:`Each theme&rsquo;s share of my reading in <strong>${LENS.year}</strong>.`;
    const rows=THEME_ORDER.map(t=>({t,b:cur[t],d:pr?(cur[t]-pr[t]):cur[t]})).filter(r=>r.b||(pr&&pr[r.t])).sort((a,b)=>b.d-a.d);
    $("#themeDyn").innerHTML=rows.map(r=>{
      const pp=Math.round(r.d*100);const share=Math.round(r.b*100);
      const arrow=prev?(pp>0?"\u25b2":pp<0?"\u25bc":"\u2014"):"\u00b7";
      const cls=pp>0?"up":pp<0?"down":"flat";
      const tag=prev?`${arrow} ${pp>0?"+":""}${pp}pp`:`${share}%`;
      return `<div class="dynrow"><span class="ds" style="background:${THEME_COLORS[r.t]}"></span><span class="dn">${esc(tname(r.t))}</span><span class="dd" style="color:${!prev?'var(--ink2)':cls==='up'?'#2f8a6a':cls==='down'?'#b3564c':'var(--faint)'}">${tag}</span></div>`;
    }).join("");
  } else {
    // Default: full year-by-year trajectory across all years
    if(cap)cap.innerHTML=`Each theme&rsquo;s share of my reading across ${allYears[0]}&ndash;${allYears[allYears.length-1]}, with the net shift over the span.`;
    const shares={};allYears.forEach(y=>shares[y]=yShare(y));
    const rows=THEME_ORDER.map(t=>{
      const seq=allYears.map(y=>shares[y][t]);
      const net=seq[seq.length-1]-seq[0];
      return {t,seq,net,present:seq.some(v=>v>0)};
    }).filter(r=>r.present).sort((a,b)=>b.net-a.net);
    const smax=Math.max(...rows.flatMap(r=>r.seq),0.01);
    $("#themeDyn").innerHTML=rows.map(r=>{
      const pp=Math.round(r.net*100);const arrow=pp>0?"\u25b2":pp<0?"\u25bc":"\u2014";
      const cls=pp>0?"up":pp<0?"down":"flat";
      const spark=r.seq.map((v,i)=>`<span class="dsp-b" title="${allYears[i]}: ${Math.round(v*100)}%" style="height:${Math.max(v/smax*100,4)}%;background:${THEME_COLORS[r.t]}"></span>`).join("");
      return `<div class="dynrow traj"><span class="ds" style="background:${THEME_COLORS[r.t]}"></span><span class="dn">${esc(tname(r.t))}</span><span class="dspark">${spark}</span><span class="dd" style="color:${cls==='up'?'#2f8a6a':cls==='down'?'#b3564c':'var(--faint)'}">${arrow} ${pp>0?"+":""}${pp}pp</span></div>`;
    }).join("");
  }
  // diversity note
  const H=(y)=>{const l=periodBooks(y);const c={};l.forEach(b=>b.themes.forEach(t=>c[t]=(c[t]||0)+1));const tot=Object.values(c).reduce((a,b)=>a+b,0)||1;let h=0;Object.values(c).forEach(v=>{const p=v/tot;if(p>0)h-=p*Math.log(p);});return h;};
  const first=allYears[0],last=allYears[allYears.length-1];
  $("#diversityNote").textContent=`Theme diversity (Shannon index): ${H(first).toFixed(2)} in ${first} \u2192 ${H(last).toFixed(2)} in ${last}. Higher means a broader spread across themes.`;
}

function renderCrosstab(L){
  const byT={};L.forEach(b=>{b.themes.forEach(t=>{(byT[t]=byT[t]||[]).push(b);});});
  const rows=THEME_ORDER.filter(t=>byT[t]&&byT[t].length>=2).map(t=>{
    const ps=byT[t].map(num).filter(n=>n>0);
    const fg=byT[t].map(b=>(b.yearRead&&/-?\d/.test(b.yearPub||""))?(+b.yearRead-parseInt(b.yearPub)):null).filter(g=>g!=null&&g>=0);
    return {t,pages:ps.length?Math.round(median(ps)):0,fresh:fg.length?Math.round(median(fg)):null,n:byT[t].length};
  });
  const pmax=Math.max(...rows.map(r=>r.pages),1);
  const fmax=Math.max(...rows.map(r=>r.fresh||0),1);
  $("#crosstab").innerHTML=rows.sort((a,b)=>b.pages-a.pages).map(r=>`
    <div class="ctrow">
      <span class="cn"><span class="ds" style="background:${THEME_COLORS[r.t]}"></span>${esc(tname(r.t))}</span>
      <div class="ctcell"><i style="width:${r.pages/pmax*100}%;background:${THEME_COLORS[r.t]}"></i><span>${r.pages}pp</span></div>
      <div class="ctcell"><i style="width:${(r.fresh||0)/fmax*100}%;background:var(--blue-br)"></i><span>${r.fresh==null?"\u2014":r.fresh+"y"}</span></div>
    </div>`).join("");
}

function renderRecords(L){
  if(!L.length){$("#records").innerHTML="";return;}
  const pubs=L.filter(b=>/-?\d/.test(b.yearPub||"")&&parseInt(b.yearPub));
  const byPub=[...pubs].sort((a,b)=>parseInt(a.yearPub)-parseInt(b.yearPub));
  const byLen=L.filter(b=>num(b)>0).sort((a,b)=>num(b)-num(a));
  const recs=[];
  if(byPub.length){recs.push(["Oldest",byPub[0].yearPub,byPub[0]]);recs.push(["Newest",byPub[byPub.length-1].yearPub,byPub[byPub.length-1]]);}
  if(byLen.length){
    recs.push(["Longest",num(byLen[0])+" pp",byLen[0]]);
    // shortest legit read: skip implausibly low page counts (data errors / audiobook stubs)
    const shortLegit=byLen.filter(b=>num(b)>=50);
    const shortest=shortLegit.length?shortLegit[shortLegit.length-1]:byLen[byLen.length-1];
    recs.push(["Shortest",num(shortest)+" pp",shortest]);
  }
  $("#records").innerHTML=recs.map(r=>`<a class="rec" href="${bookHref(r[2].id)}"><div class="rl">${r[0]}</div><div class="rv">${esc(String(r[1]))}</div><div class="rt">${esc(r[2].title.split(":")[0])}</div></a>`).join("");
}

function renderHeatmap(L){
  // All-years lens -> compact monthly grid; single-year lens -> day calendar.
  if(LENS.year){ renderHeatDays(L); }
  else { renderHeatMonths(L); }
}
function renderHeatMonths(L){
  var _hc=document.getElementById("heatCap");if(_hc)_hc.innerHTML='Books finished each month since 2023 \u2014 darker means more. <span class="hint">Pick a year above to switch to a day view.</span>';
  const MNs=["J","F","M","A","M","J","J","A","S","O","N","D"];
  const MNF=["January","February","March","April","May","June","July","August","September","October","November","December"];
  const cells={}; // 'YYYY/MM' -> books[]
  L.forEach(b=>{const m=/^(\d{4})\/(\d{2})/.exec(b.dateRead||"");if(m&&m[1]>="2023"){const k=m[1]+"/"+m[2];(cells[k]=cells[k]||[]).push(b);}});
  const years=yearsFrom("2023").map(Number).filter(y=>L.some(b=>(b.yearRead||"")===String(y)));
  if(!years.length){$("#heatGrid").innerHTML='<div class="sd-empty" style="grid-column:1/-1">No dated books since 2023 in this lens.</div>';$("#heatScale").innerHTML="";return;}
  const cmax=Math.max(...Object.values(cells).map(a=>a.length),1);
  const col=n=>!n?"var(--paper2)":`color-mix(in srgb,var(--blue) ${Math.round(18+82*(n/cmax))}%,transparent)`;
  const today=new Date(); const cy=today.getFullYear(), cm=today.getMonth()+1;
  let html='<div class="hm-grid" id="hmGrid"><div class="hm-hh"></div>'+MNs.map(m=>`<div class="hm-hh">${m}</div>`).join("");
  years.forEach(y=>{
    html+=`<div class="hm-yl">${y}</div>`;
    for(let mo=1;mo<=12;mo++){
      const k=y+"/"+String(mo).padStart(2,"0");const list=cells[k]||[];const n=list.length;
      const future=(y>cy)||(y===cy&&mo>cm);
      const tcolor=n&&(n/cmax>0.55)?"#fff":"var(--muted)";
      html+=`<div class="hm-cell" data-k="${k}" data-mo="${mo}" data-y="${y}" style="background:${future?'transparent':col(n)};color:${tcolor};${future?'opacity:.25':''}">${n||""}</div>`;
    }
  });
  html+="</div>";
  $("#heatGrid").innerHTML=html;
  $$("#heatGrid .hm-cell").forEach(el=>{
    const k=el.dataset.k;const list=(cells[k]||[]).sort((a,b)=>(a.dateRead||"").localeCompare(b.dateRead||""));
    const mo=+el.dataset.mo,y=el.dataset.y; if(!list.length)return;
    bindList(el,MNF[mo-1]+" "+y,list.length+" book"+(list.length===1?"":"s")+" finished",list);
  });
  $("#heatScale").innerHTML=`Fewer <span class="sw" style="background:var(--paper2)"></span><span class="sw" style="background:color-mix(in srgb,var(--blue) 35%,transparent)"></span><span class="sw" style="background:color-mix(in srgb,var(--blue) 70%,transparent)"></span><span class="sw" style="background:var(--blue)"></span> More \u00b7 peak month = ${cmax} books`;
}
function renderHeatDays(L){
  // Single-year lens -> 12 months across, 4 week-buckets down. Each cell = books finished
  // in that week of that month (week 1 = days 1-7, 2 = 8-14, 3 = 15-21, 4 = 22-end).
  const yr=parseInt(LENS.year)||new Date().getFullYear();
  var _hc=document.getElementById("heatCap");if(_hc)_hc.innerHTML='Each column is a month of '+yr+', split into four weeks \u2014 darker means more books finished that week. <span class="hint">Hover a cell for the titles. Pick another year above, or clear the year for the all-years view.</span>';
  const pad=x=>String(x).padStart(2,"0");
  const MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const MNF=["January","February","March","April","May","June","July","August","September","October","November","December"];
  const daysIn=m=>new Date(yr,m,0).getDate(); // m is 1-based
  const weekOf=d=>d<=7?0:d<=14?1:d<=21?2:3; // 4 buckets
  const WKLAB=["1\u20137","8\u201314","15\u201321","22+"];
  // bucket books -> cells[mo][week] = books[]
  const cells={};
  L.forEach(b=>{const m=/^(\d{4})\/(\d{2})\/(\d{2})/.exec(b.dateRead||"");if(!m)return;if(m[1]!==String(yr))return;
    const mo=+m[2], wk=weekOf(+m[3]); const key=mo+":"+wk; (cells[key]=cells[key]||[]).push(b);});
  const counts=Object.values(cells).map(a=>a.length);
  if(!counts.length){$("#heatGrid").style.gridTemplateColumns="";$("#heatGrid").innerHTML='<div class="sd-empty">No dated books in '+yr+'.</div>';$("#heatScale").innerHTML="";return;}
  const cmax=Math.max(...counts,1);
  const col=n=>!n?"var(--paper2)":`color-mix(in srgb,var(--blue) ${Math.round(18+82*(n/cmax))}%,transparent)`;
  const today=new Date(); today.setHours(0,0,0,0);
  const peakMonthCount=(()=>{const mt={};Object.keys(cells).forEach(k=>{const mo=+k.split(":")[0];mt[mo]=(mt[mo]||0)+cells[k].length;});return Math.max(...Object.values(mt),0);})();
  // header row: month labels
  let head='<div class="wk-corner"></div>'+MN.map(m=>`<div class="wk-mlab">${m}</div>`).join("");
  let body="";
  for(let wk=0;wk<4;wk++){
    body+=`<div class="wk-rl">${WKLAB[wk]}</div>`;
    for(let mo=1;mo<=12;mo++){
      const key=mo+":"+wk; const list=cells[key]||[]; const n=list.length;
      // future check: is the start of this week-bucket beyond today?
      const startDay=wk*7+1; const future=new Date(yr,mo-1,Math.min(startDay,daysIn(mo)))>today;
      body+=`<div class="wk-cell${n?' has':''}" data-k="${key}" data-mo="${mo}" data-wk="${wk}" style="background:${future?'transparent':col(n)};${future?'opacity:.25':''}"></div>`;
    }
  }
  $("#heatGrid").style.gridTemplateColumns="";
  $("#heatGrid").innerHTML=`<div class="wk-grid">${head}${body}</div>`;
  $$("#heatGrid .wk-cell.has").forEach(el=>{
    const key=el.dataset.k; const list=(cells[key]||[]); if(!list.length)return;
    const mo=+el.dataset.mo, wk=+el.dataset.wk;
    bindList(el,`${MNF[mo-1]} ${WKLAB[wk]}, ${yr}`,list.length+" book"+(list.length===1?"":"s")+" finished",list.slice().sort((a,b)=>(a.dateRead||"").localeCompare(b.dateRead||"")));
  });
  $("#heatScale").innerHTML=`Fewer <span class="sw" style="background:var(--paper2)"></span><span class="sw" style="background:color-mix(in srgb,var(--blue) 35%,transparent)"></span><span class="sw" style="background:color-mix(in srgb,var(--blue) 70%,transparent)"></span><span class="sw" style="background:var(--blue)"></span> More \u00b7 busiest week = ${cmax} book${cmax===1?"":"s"} \u00b7 busiest month = ${peakMonthCount} book${peakMonthCount===1?"":"s"}`;
}
let paceGran="month";
function renderPace(){
  if(!$("#paceChart"))return;   // the chart left /analytics in Phase 1; kept for safety
  const _src=(typeof LENS!=="undefined")?lensList():BOOKS;
  const W=800,H=220,padL=44,padR=16,padT=18,padB=34;
  const plotW=W-padL-padR, plotH=H-padT-padB;
  let labels=[], vals=[], clickKeys=[], trend=null;
  if(paceGran==="year"){
    const yrB={},yrP={};_src.forEach(b=>{if(!b.yearRead)return;const yk=ybucket(b.yearRead);yrB[yk]=(yrB[yk]||0)+1;yrP[yk]=(yrP[yk]||0)+num(b);});
    labels=yearOrder().filter(y=>yrB[y]);
    vals=labels.map(y=>paceMetric==="books"?yrB[y]:Math.round(yrP[y]));
    clickKeys=labels.slice();
    
  } else {
    // monthly, 2022+
    const mB={},mP={};_src.forEach(b=>{const m=/^(\d{4})\/(\d{2})/.exec(b.dateRead);if(!m||m[0]<YEAR_FLOOR+"/01")return;const k=m[1]+"/"+m[2];mB[k]=(mB[k]||0)+1;mP[k]=(mP[k]||0)+num(b);});
    const keys=Object.keys(mB).sort();
    if(keys.length){const [y0,m0]=keys[0].split("/").map(Number),[y1,m1]=keys[keys.length-1].split("/").map(Number);labels=[];for(let y=y0,mo=m0;y<y1||(y===y1&&mo<=m1);){labels.push(y+"/"+String(mo).padStart(2,"0"));mo++;if(mo>12){mo=1;y++;}}}
    vals=labels.map(k=>paceMetric==="books"?(mB[k]||0):Math.round(mP[k]||0));
    clickKeys=labels.slice();
    // 3-month centered moving average
    trend=vals.map((_,i)=>{let s=0,c=0;for(let j=Math.max(0,i-1);j<=Math.min(vals.length-1,i+1);j++){s+=vals[j];c++;}return s/c;});
    
  }
  const max=Math.max(...vals,1);
  const x=i=>padL+plotW*(labels.length<2?0.5:i/(labels.length-1));
  const yv=v=>padT+plotH*(1-v/max);
  const pts=vals.map((v,i)=>[x(i),yv(v)]);
  const line=pts.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" ");
  const area=`M${x(0)} ${H-padB} `+pts.map(p=>"L"+p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" ")+` L${x(labels.length-1)} ${H-padB} Z`;
  const gl=[0,.5,1].map(f=>{const gy=padT+plotH*f;const gv=Math.round(max*(1-f));return `<line class="gl" x1="${padL}" y1="${gy}" x2="${W-padR}" y2="${gy}"/><text class="axl" x="${padL-8}" y="${gy+4}" text-anchor="end">${gv}</text>`;}).join("");
  // x labels: years for year mode; year boundaries for monthly
  let xl="";
  if(paceGran==="year"){xl=labels.map((y,i)=>`<text class="axl" x="${x(i)}" y="${H-padB+20}" text-anchor="middle">${y}</text>`).join("");}
  else{const seen={};labels.forEach((k,i)=>{const yr=k.slice(0,4);if(!seen[yr]){seen[yr]=1;xl+=`<text class="axl" x="${x(i)}" y="${H-padB+20}" text-anchor="middle">${yr}</text>`;}});}
  let trendPath="";
  if(trend){const tp=trend.map((v,i)=>[x(i),yv(v)]);trendPath=`<path d="${tp.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" ")}" fill="none" stroke="var(--amber)" stroke-width="2" stroke-dasharray="5 4" opacity=".9"/>`;}
  const dotR=paceGran==="month"?3:5;
  const dots=pts.map((p,i)=>`<circle class="dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${dotR}" data-i="${i}"/>`).join("");
  $("#paceChart").innerHTML=`<defs><linearGradient id="grad" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#2e6fb5" stop-opacity=".35"/><stop offset="100%" stop-color="#2e6fb5" stop-opacity="0"/></linearGradient></defs>${gl}<path class="area" d="${area}"/><path class="ln" d="${line}"/>${trendPath}${dots}${xl}`;
  const MNF=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  $$("#paceChart .dot").forEach(el=>{const i=+el.dataset.i,key=clickKeys[i];
    const lbl=paceGran==="year"?key:(MNF[+key.slice(5,7)-1]+" "+key.slice(0,4));
    bindTip(el,lbl,vals[i]+(paceMetric==="books"?" books":" pages"));
  });
}
on("#paceToggle","click",e=>{const b=e.target.closest("button");if(!b)return;paceMetric=b.dataset.m;$$("#paceToggle button").forEach(x=>x.classList.toggle("on",x===b));renderPace();});


/* MODAL */

/* Retired with the SPA hash router. Stubbed so the extracted bodies stay verbatim. */
function writeState(){}

/* ============================================================================
   SESSION 2 Step 6 — the two additions that need their own rendering.
   Publication lag and cumulative pages. Nothing existing is removed or changed.
   ========================================================================== */

const LAG_BUCKETS = [
  { label: 'same yr', test: (g) => g === 0 },
  { label: '1', test: (g) => g === 1 },
  { label: '2', test: (g) => g === 2 },
  { label: '3–5', test: (g) => g >= 3 && g <= 5 },
  { label: '6–10', test: (g) => g >= 6 && g <= 10 },
  { label: '11–25', test: (g) => g >= 11 && g <= 25 },
  { label: '25+', test: (g) => g > 25 },
];

function renderLagBars() {
  const host = $('#lagBars');
  if (!host) return;
  const L = (typeof lensList === 'function' ? lensList() : BOOKS).filter((b) => b.shelf === 'read');
  const buckets = LAG_BUCKETS.map((b) => ({ ...b, books: [] }));
  for (const b of L) {
    if (!b.yearRead || !/\d/.test(b.yearPub || '')) continue;
    const g = +b.yearRead - parseInt(b.yearPub, 10);
    if (!isFinite(g) || g < 0) continue;
    const hit = buckets.find((x) => x.test(g));
    if (hit) hit.books.push(b);
  }
  const max = Math.max(...buckets.map((b) => b.books.length), 1);
  const peak = buckets.reduce((p, c) => (c.books.length > p.books.length ? c : p), buckets[0]);
  host.innerHTML = buckets.map((b) =>
    `<div class="mc ${b === peak ? 'peakmc' : ''}" data-lag="${b.label}"><div class="mb" style="height:${b.books.length / max * 100}%"><span class="ml-v">${b.books.length || ''}</span></div><span class="ml">${b.label}</span></div>`
  ).join('');
  host.querySelectorAll('.mc').forEach((el) => {
    const b = buckets.find((x) => x.label === el.dataset.lag);
    if (b && b.books.length) bindList(el, `Read ${b.label === 'same yr' ? 'the same year' : b.label + ' years'} after publication`, b.books.length + ' books', b.books.slice().sort((x, y) => (y.dateRead || '').localeCompare(x.dateRead || '')));
  });
}

function renderCumulative() {
  const svg = $('#cumChart');
  if (!svg) return;
  const byMonth = new Map();
  for (const b of BOOKS) {
    if (b.shelf !== 'read') continue;
    const m = /^(\d{4})\/(\d{2})/.exec(b.dateRead || '');
    const p = parseInt(b.pages, 10);
    if (!m || !isFinite(p) || p <= 0) continue;
    const k = m[1] + '-' + m[2];
    byMonth.set(k, (byMonth.get(k) || 0) + p);
  }
  const keys = [...byMonth.keys()].sort();
  if (!keys.length) return;
  let run = 0;
  const pts = keys.map((k) => ({ k, v: (run += byMonth.get(k)) }));
  // Drawn in the chart's REAL pixel width. With a fixed 800-wide viewBox and
  // preserveAspectRatio="none", a phone squeezed the text to ~40% of its width: the axis
  // labels were unreadable slivers. Now text is true size at every width, and the year
  // spacing rule below thins the ticks on a narrow screen by itself.
  const W = Math.max(300, Math.round(svg.getBoundingClientRect().width) || 800), H = 220;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const narrow = W < 560;
  const padL = narrow ? 44 : 56, padR = 16, padT = 18, padB = 34;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const max = pts[pts.length - 1].v;
  // x is TIME, not the index of a month with books: the sparse early years used to
  // bunch up at the left edge and print their labels on top of each other ("20192020").
  const mIdx = (k) => +k.slice(0, 4) * 12 + (+k.slice(5, 7) - 1);
  const m0 = mIdx(pts[0].k), mSpan = Math.max(1, mIdx(pts[pts.length - 1].k) - m0);
  const x = (i) => padL + plotW * (pts.length < 2 ? 0.5 : (mIdx(pts[i].k) - m0) / mSpan);
  const y = (v) => padT + plotH * (1 - v / max);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ');
  const area = `M${x(0)} ${H - padB} ` + pts.map((p, i) => 'L' + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ') + ` L${x(pts.length - 1)} ${H - padB} Z`;
  const gl = [0, 0.5, 1].map((f) => {
    const gy = padT + plotH * f;
    const gv = Math.round(max * (1 - f));
    return `<line class="gl" x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}"/><text class="axl" x="${padL - 8}" y="${gy + 4}" text-anchor="end">${gv >= 1000 ? Math.round(gv / 1000) + 'k' : gv}</text>`;
  }).join('');
  // One label per year, at January of that year on the time axis, skipped if it would
  // land within 52 units of the previous one.
  let xl = '', lastX = -1e9;
  const y0 = +pts[0].k.slice(0, 4), y1 = +pts[pts.length - 1].k.slice(0, 4);
  for (let yr = y0; yr <= y1; yr++) {
    const xx = padL + plotW * Math.max(0, (yr * 12 - m0) / mSpan);
    if (xx - lastX < (narrow ? 64 : 52)) continue;
    lastX = xx;
    xl += `<text class="axl" x="${xx.toFixed(1)}" y="${H - padB + 20}" text-anchor="${xx <= padL + 1 ? 'start' : 'middle'}">${yr}</text>`;
  }
  svg.innerHTML = `<defs><linearGradient id="cumgrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#2e6fb5" stop-opacity=".35"/><stop offset="100%" stop-color="#2e6fb5" stop-opacity="0"/></linearGradient></defs>` +
    `${gl}<path class="area" d="${area}" fill="url(#cumgrad)"/><path class="ln" d="${line}"/>${xl}`;
}

let _cumResize = null;
function renderExtras() {
  renderLagBars();
  renderCumulative();
  // The cumulative chart is drawn to its pixel width, so redraw it when that changes.
  if (!_cumResize) {
    _cumResize = true;
    let t = null;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(renderCumulative, 150); });
  }
}
window.renderExtras = renderExtras;
