/* MATCH/INTEL offline UI reference only. Sample records are invented and are NOT customer data. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const main = $('main');
  const modal = $('modal');
  const routes = [
    ['Overview','/overview','overview','ANALYTICS'],
    ['Leaderboards','/leaderboards','trophy','ANALYTICS'],
    ['Players','/players/zyrox','user','ANALYTICS'],
    ['Teams','/teams','users','ANALYTICS'],
    ['Tournaments','/tournaments','calendar','ANALYTICS'],
    ['Time Analysis','/time-analysis','chart','ANALYTICS'],
    ['Integrity Alerts','/integrity','shield','INVESTIGATION'],
    ['Data Imports','/imports','database','DATA'],
    ['Warehouse','/warehouse','stack','DATA'],
    ['API & Exports','/api','code','DATA'],
    ['Settings','/settings','settings','SYSTEM'],
    ['Help & Docs','/help','help','SYSTEM']
  ];
  const svgPaths = {
    overview:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 10h18M10 3v18"/>',
    trophy:'<path d="M7 3h10v9a5 5 0 0 1-10 0V3ZM7 6H3v3a4 4 0 0 0 4 4M17 6h4v3a4 4 0 0 1-4 4M12 17v4M7 21h10"/>',
    user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    users:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M17 5a3 3 0 0 1 0 6M19 14a5 5 0 0 1 3 5v1"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',
    chart:'<path d="M3 20h18M4 17l5-6 4 3 7-9"/>',
    shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    database:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 4 18 4 18 0V5M3 12c0 4 18 4 18 0"/>',
    stack:'<path d="m12 2 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 17l9 5 9-5"/>',
    code:'<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 4l-4 16"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="m4 9 2-3 3 1 3-3 3 3 3-1 2 3-2 3 2 3-2 3-3-1-3 3-3-3-3 1-2-3 2-3-2-3Z"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 1c0 2-3 2-3 4M12 18h.01"/>'
  };
  const ico = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24">${svgPaths[name] || svgPaths.overview}</svg>`;
  const state = {tab:'Overview',range:'1Y',watchlist:false,sortDesc:true,search:'',page:1, drawer:false, game:'Valorant'};
  const demoMatches = [
    {date:'Dec 28, 2024',tournament:'Regional Qualifier',opponent:'NOVA',map:'Ascent',result:'W 13–9',kda:'24 / 16 / 7',adr:'198.4',score:'312.6',rating:'1.65'},
    {date:'Dec 26, 2024',tournament:'Regional Qualifier',opponent:'ZEN',map:'Haven',result:'W 13–11',kda:'22 / 18 / 9',adr:'185.1',score:'298.4',rating:'1.56'},
    {date:'Dec 24, 2024',tournament:'Regional Qualifier',opponent:'HEX',map:'Split',result:'W 13–7',kda:'20 / 14 / 6',adr:'176.3',score:'282.1',rating:'1.61'},
    {date:'Dec 20, 2024',tournament:'Showdown Cup',opponent:'APX',map:'Bind',result:'L 9–13',kda:'16 / 18 / 5',adr:'154.7',score:'240.3',rating:'1.38'},
    {date:'Dec 18, 2024',tournament:'Showdown Cup',opponent:'ORN',map:'Lotus',result:'W 13–5',kda:'21 / 10 / 8',adr:'201.2',score:'318.7',rating:'1.62'}
  ];
  const players = [
    ['Zyrox','Sentinel Esports','142','1.42','68.3%','1.56'],
    ['RazeGod','Nova Collective','139','1.38','66.9%','1.49'],
    ['Flicker','Apex Raiders','145','1.36','64.1%','1.47'],
    ['SkyeOP','Velocity Gaming','141','1.34','63.8%','1.44'],
    ['Nexus','Obsidian','138','1.33','62.9%','1.43'],
    ['ViperX','Eclipse Esports','136','1.31','62.4%','1.41']
  ];
  function nav() {
    let old='ANALYTICS'; $('main-nav').innerHTML = routes.map(([label,path,icon,grp]) => {
      const heading=grp!==old ? `<div class="rail-label">${grp}</div>`:''; old=grp;
      return heading+`<a class="nav-item" href="#${path}" data-path="${path}">${ico(icon)}<span class="nav-label">${label}</span>${label==='Integrity Alerts'?'<span class="nav-count" aria-label="3 sample alerts">3</span>':''}</a>`;
    }).join('');
    [...document.querySelectorAll('.nav-item')].forEach(x=>x.addEventListener('click',closeNav));
  }
  const pathNow = () => (location.hash.slice(1).split('?')[0] || '/players/zyrox');
  function setSelectedPath(path) { document.querySelectorAll('.nav-item').forEach(a => {const selected = path===a.dataset.path || (path.startsWith('/players/') && a.dataset.path === '/players/zyrox'); a.classList.toggle('active',selected); if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}); }
  function notify(msg) { const n=$('toast'); n.textContent=msg; n.classList.add('show'); clearTimeout(notify.timer); notify.timer=setTimeout(()=>n.classList.remove('show'),4500); }
  function showDialog(title,body) { $('modal-content').innerHTML=`<h2>${title}</h2><div class="notch"></div><div>${body}</div>`; if(typeof modal.showModal==='function') modal.showModal();else notify('Dialog unsupported in this browser'); }
  function drawLine(values, labels, isPoints=false) {
    const W=620,H=150,L=40,R=8,T=9,B=24, mn=Math.min(...values)-.06,mx=Math.max(...values)+.06, innerW=W-L-R,innerH=H-T-B;
    const pts=values.map((v,i)=>[L+(innerW*i)/(values.length-1),T+innerH-(v-mn)/(mx-mn)*innerH]);
    const points=pts.map(p=>p.join(',')).join(' '),area=`${pts[0][0]},${T+innerH} ${points} ${pts.at(-1)[0]},${T+innerH}`;
    const lines=Array.from({length:4},(_,i)=>{const v=mn+(mx-mn)*(3-i)/3,y=T+(innerH*i)/3;return `<line class="gridline" x1="${L}" x2="${W-R}" y1="${y}" y2="${y}"/><text x="${L-7}" y="${y+3}" text-anchor="end">${isPoints?Math.round(v):v.toFixed(2)}</text>`;}).join('');
    const xlabels=labels.map((v,i)=>`<text x="${pts[i][0]}" y="${H-3}" text-anchor="middle">${v}</text>`).join('');
    const dots=pts.map((p,i)=>`<circle class="dot" cx="${p[0]}" cy="${p[1]}" r="3.5"><title>${labels[i]}: ${isPoints?Math.round(values[i]):values[i].toFixed(2)}</title></circle>`).join('');
    return `<svg role="img" aria-label="Illustrative player rating trend from ${isPoints?Math.round(values[0]):values[0].toFixed(2)} to ${isPoints?Math.round(values.at(-1)):values.at(-1).toFixed(2)} over ${labels.length} time points" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="ratingFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15d6b9" stop-opacity=".27"/><stop offset="1" stop-color="#15d6b9" stop-opacity="0"/></linearGradient></defs>${lines}<polygon class="area" points="${area}"/><polyline class="line" points="${points}"/>${dots}${xlabels}</svg>`;
  }
  function miniSpark(){return '<svg aria-hidden="true" viewBox="0 0 70 25"><path d="M1 17 C10 3 15 20 23 11 S35 3 41 10 S55 16 69 2"/></svg>';}
  function panel(title,inner,cls='',extra=''){return `<section class="panel ${cls}"><div class="panel-header"><h2>${title}</h2>${extra}</div><div class="panel-content">${inner}</div></section>`;}
  function pct(n){return `<span class="metric-pill">${n}</span>`;}
  function renderPlayer(){
    const time=state.range;const year=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];let vals=[1.17,1.23,1.27,1.23,1.31,1.36,1.35,1.4,1.44,1.47,1.51,1.56],labels=year;
    if(time==='90D'){ vals=vals.slice(-4);labels=labels.slice(-4);}else if(time==='30D'){vals=vals.slice(-3);labels=['W1','W2','W3'];}else if(time==='7D'){vals=[1.45,1.52,1.56];labels=['Mon','Wed','Fri'];}
    const tabNames=['Overview','Match History','Map Performance','Rank History','Trends'];
    const header=`<div class="breadcrumbs">Players <span>›</span> <b>Zyrox</b></div><section class="player-hero"><div class="hero-top"><div class="hero-identity"><div class="portrait"><svg aria-hidden="true" viewBox="0 0 70 78"><circle cx="35" cy="25" r="18"/><path d="M6 75c2-26 14-30 29-30 16 0 28 4 30 30Z"/></svg></div><div><h1 class="hero-title">Zyrox <span class="tag-id">#7134</span></h1><div class="identity-meta"><b>Sentinel Esports</b><span class="meta-sep"></span><span>Duelist</span><span class="meta-sep"></span><span>India</span></div></div></div><div class="hero-actions"><button id="watch-btn" class="button btn-outline" aria-pressed="${state.watchlist}">${state.watchlist?'★ In watchlist':'☆ Watchlist'}</button><button id="share-btn" class="button btn-outline">Copy link</button></div></div><div class="tabs" role="tablist" aria-label="Player profile sections">${tabNames.map((s,i)=>`<button class="tab ${state.tab===s?'active':''}" id="tab-${i}" role="tab" aria-selected="${state.tab===s}" tabindex="${state.tab===s?0:-1}" data-tab="${s}" aria-controls="tab-panel">${s}</button>`).join('')}</div></section>`;
    const kpis=[['1.42','Rating','+5.8%'],['68.3%','Win rate','+4.2 pp'],['1.56','K/D',''],['173.1','ADR',''],['274.6','Score/round*',''],['142','Matches','']];
    const tiles=`<div class="kpis">${kpis.map(([value,label,delta])=>`<div class="kpi"><div><div class="value">${value}</div><div class="caption">${label}</div>${delta?`<div class="delta">${delta} demo</div>`:''}</div>${miniSpark()}</div>`).join('')}</div>`;
    const chart=`<div class="chart-wrap">${drawLine(vals,labels)}<div class="chart-overlay"><strong>${labels.at(-1)} — ${vals.at(-1).toFixed(2)}</strong>Illustrative rating</div></div><div class="chart-bottom"><span>Rating by time period</span><span>All numbers are demo-only</span></div>`;
    const timePicker=`<div class="segmented" aria-label="Rating chart range">${['7D','30D','90D','1Y'].map(r=>`<button data-range="${r}" class="${r===state.range?'active':''}" aria-pressed="${r===state.range}">${r}</button>`).join('')}</div>`;
    const bars=`<div class="stats-bars">${[['KPR',79],['ADR',87],['Win rate',68],['Headshot kills',41],['Assists/round',62]].map(([k,v])=>`<div class="bar-item"><span>${k}</span><span class="track"><span style="width:${v}%"></span></span><b>${v}*</b></div>`).join('')}</div><div class="chart-bottom">*Illustrative relative scales; validate methodology in real product.</div>`;
    const role=`<div class="facts"><div class="fact"><span>Primary role</span><span class="metric-pill">Duelist</span></div><div class="fact"><span>Playstyle</span><span>Unavailable*</span></div><div class="fact"><span>Entry success</span><span>N/A*</span></div><div class="fact"><span>First bloods / match</span><span>N/A*</span></div><div class="fact"><span>Clutch win rate</span><span>N/A*</span></div></div><p class="panel-subtitle">*Not present in core ADBMS data.</p>`;
    const maps=`<table class="mini-table"><thead><tr><th>Map</th><th>Matches</th><th>Win rate</th><th>Rating</th></tr></thead><tbody>${[['Ascent',24,'75.0%','1.48'],['Haven',20,'65.0%','1.44'],['Split',19,'68.2%','1.39'],['Bind',18,'61.1%','1.33'],['Lotus',16,'62.5%','1.31']].map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${pct(r[2])}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table>`;
    const ranks=`<div class="chart-wrap">${drawLine([1120,1180,1210,1200,1270,1310,1360,1410,1450,1480,1530,1570],year,true)}</div><div class="chart-bottom"><span>Illustrative rating points (not numbered leaderboard position)</span><span>Real history = tier + points, not # rank</span></div><button id="rank-as-of" class="button" style="margin-top:8px">Check rank as-of date</button>`;
    const form=`<div class="win-tiles">${[['W','1.49'],['W','1.56'],['W','1.61'],['L','1.38'],['W','1.65']].map(([r,v])=>`<div class="win-tile ${r==='L'?'loss':''}"><strong>${r}</strong><small>${v}</small></div>`).join('')}</div><div class="form-summary"><div><span class="panel-subtitle">Last five · avg rating</span><strong>1.54</strong></div><span class="badge">+8.4% demo</span></div>`;
    const matches=`<div class="table-wrap"><table class="match-table"><thead><tr><th>Date</th><th>Tournament</th><th>Opponent</th><th>Map</th><th>Result</th><th>K/D/A</th><th>ADR</th><th>Score/round</th><th>Rating</th><th>Details</th></tr></thead><tbody>${demoMatches.map((m,i)=>`<tr><td>${m.date}</td><td>${m.tournament}</td><td>${m.opponent}</td><td>${m.map}</td><td><span class="result ${m.result.startsWith('L')?'loss':''}">${m.result}</span></td><td>${m.kda}</td><td>${m.adr}</td><td>${m.score}</td><td>${pct(m.rating)}</td><td><button class="small-action" data-match="${i}" aria-label="Open illustrative match ${i+1}">View ↗</button></td></tr>`).join('')}</tbody></table></div><div class="table-footer"><span>Showing 5 of 5 illustrative entries</span><span>Source: offline demo</span></div>`;
    const sections=`<div class="grid" id="tab-panel" role="tabpanel" aria-labelledby="tab-${tabNames.indexOf(state.tab)}">
      ${panel('Rating history',chart,'rating',timePicker)}
      ${panel('Performance overview',bars,'breakdown')}
      ${panel('Role & playstyle',role,'playstyle')}
      ${panel('Map performance',maps,'maps')}
      ${panel('Rank tier & points history',ranks,'ranks')}
      ${panel('Recent form (last 5)',form,'form')}
      ${panel('Recent matches',matches,'matches')}
    </div>`;
    main.innerHTML=`<div class="page">${header}${tiles}<div class="demo-note"><strong>Illustrative visual reference:</strong> values, identity and statistics are sample data. The production frontend must use V3 APIs. Player art/verification and official game-specific metrics require provenance checks.</div>${sections}</div>`;
    if(state.tab!=='Overview'){const target={'Match History':'.matches','Map Performance':'.maps','Rank History':'.ranks','Trends':'.rating'}[state.tab]; const el=main.querySelector(target); if(el){el.style.borderColor='#348b7d';}};
    $('watch-btn').addEventListener('click',()=>{state.watchlist=!state.watchlist;$('watch-btn').setAttribute('aria-pressed',String(state.watchlist));$('watch-btn').textContent=state.watchlist?'★ In watchlist':'☆ Watchlist';notify('Design demo: watchlist state changed locally; no server save.');});
    $('share-btn').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.href);notify('Demo link copied.');}catch{showDialog('Copy URL',`<p>Copy this local demo URL from your address bar.</p>`);}});
    document.querySelectorAll('[data-range]').forEach(b=>b.addEventListener('click',()=>{state.range=b.dataset.range;$('period').value=state.range;renderPlayer();notify(`Illustrative range updated to ${state.range}.`);}));
    document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
    document.querySelectorAll('[data-match]').forEach(b=>b.addEventListener('click',()=>{const m=demoMatches[Number(b.dataset.match)];showDialog('Match detail — illustrative',`<p>${m.date} · ${m.tournament}</p><div class="statpair"><div><small>Opponent</small><strong>${m.opponent}</strong></div><div><small>Result</small><strong>${m.result}</strong></div><div><small>Player K/D/A</small><strong>${m.kda}</strong></div><div><small>Rating</small><strong>${m.rating}</strong></div></div><p>This is a UI demonstration, not a connected match report.</p>`);}));
    $('rank-as-of').addEventListener('click',()=>showDialog('As-of rank — UX reference',`<p>Production behavior: choose an actual timestamp, then query V3 <code>/players/{id}/rank-as-of</code> for the stored <b>rank tier</b> and <b>rating points</b> valid in that interval.</p><p>Do not display invented numbered placement. This offline demo has no rank-history database.</p>`));
    const selected=main.querySelector('[data-tab].active');selected?.addEventListener('keydown',tabKeys);
    document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('keydown',tabKeys));
  }
  function tabKeys(e){if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault();const tabs=Array.from(document.querySelectorAll('[data-tab]'));let idx=tabs.indexOf(e.currentTarget);if(e.key==='ArrowRight')idx=(idx+1)%tabs.length;else if(e.key==='ArrowLeft')idx=(idx-1+tabs.length)%tabs.length;else if(e.key==='Home')idx=0;else idx=tabs.length-1;setTab(tabs[idx].dataset.tab);document.querySelectorAll('[data-tab]')[idx]?.focus();}
  function setTab(name){state.tab=name;renderPlayer();document.querySelector('[data-tab].active')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
  function normalPage(title,desc,content,side){main.innerHTML=`<div class="page"><div class="page-head"><div><div class="breadcrumbs">MATCH/INTEL <span>›</span> ${title}</div><h1>${title}</h1><p>${desc}</p></div><div class="inline-flex"><span class="badge yellow">DESIGN DEMO</span><button class="button btn-outline" id="back-profile">Open player profile</button></div></div><div class="demo-note">Offline interactive reference. All figures and rows shown here are fictional design samples; the real app must load V3 data and preserve all permissions.</div><div class="grid"><section class="panel ${side?'wide-panel':'full-panel'}">${content}</section>${side?`<aside class="panel side-panel">${side}</aside>`:''}</div></div>`;$('back-profile').onclick=()=>{location.hash='#/players/zyrox';};}
  function renderOverview(){let content=`<h2 class="subheading">Competition overview</h2><div class="statpair"><div><small>Matches · sample</small><strong>6,028</strong></div><div><small>Performance rows · sample</small><strong>60,412</strong></div></div><div class="notch"></div><h3>Player rating trend (sample)</h3><div class="chart-wrap">${drawLine([1.18,1.23,1.25,1.22,1.3,1.34,1.36,1.4,1.41,1.46,1.49,1.52],['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'])}</div><p class="muted">Production: distinguish matches from player-performance rows, and show data freshness/source.</p>`;
  let side=`<h2 class="subheading">Analysis shortcuts</h2><div class="list-row">Compare teams <button class="button" data-jump="/teams">Open</button></div><div class="list-row">Open leaderboard <button class="button" data-jump="/leaderboards">Open</button></div><div class="list-row">Review unusual patterns <button class="button" data-jump="/integrity">Open</button></div>`;
  normalPage('Overview','Compact match analytics and evidence-led insights',content,side);document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>location.hash='#'+b.dataset.jump);}
  function renderLeaderboard(){let arr=[...players];if(!state.sortDesc)arr.reverse();const content=`<div class="inline-flex" style="justify-content:space-between"><div><h2 class="subheading">Players leaderboard</h2><p class="muted">Illustrative sample rows · select a player to view their profile</p></div><button class="button" id="sort-btn">Rating ${state.sortDesc?'↓':'↑'}</button></div><div class="table-wrap"><table class="page-table" style="min-width:730px"><thead><tr><th>Player</th><th>Team</th><th>Matches</th><th>Average rating</th><th>Win rate</th><th>K/D</th></tr></thead><tbody>${arr.map(p=>`<tr><td><button class="text-link" data-player="${p[0]}">${p[0]}</button></td><td>${p[1]}</td><td>${p[2]}</td><td><span class="metric-pill">${p[3]}</span></td><td>${p[4]}</td><td>${p[5]}</td></tr>`).join('')}</tbody></table></div>`; normalPage('Leaderboards','Player cohorts, explicit sample sizes and authoritative sorting',content);$('sort-btn').onclick=()=>{state.sortDesc=!state.sortDesc;renderLeaderboard();};document.querySelectorAll('[data-player]').forEach(b=>b.onclick=()=>{location.hash='#/players/zyrox';if(b.dataset.player!=='Zyrox')notify('Only Zyrox has a detailed mock profile in this design reference.');});}
  function renderTeams(){let content=`<h2 class="subheading">Team comparison — sample</h2><p class="muted">Match-grain team statistics; never count player rows as unique matches.</p><div class="statpair"><div><small>Nova Esports · demo win rate</small><strong>68.2%</strong></div><div><small>Zenith Gaming · demo win rate</small><strong>64.8%</strong></div></div><div class="notch"></div><h3>Map strength preview</h3>${[['Ascent',75,68],['Haven',68,71],['Split',65,62],['Bind',63,60],['Lotus',61,57]].map(([m,a,b])=>`<div class="list-row"><strong>${m}</strong><div style="width:65%"><div style="display:flex;justify-content:space-between;font-size:11px"><span>Nova ${a}%</span><span>Zenith ${b}%</span></div><div class="track"><span style="width:${a}%"></span></div></div></div>`).join('')}`; normalPage('Teams','Head-to-head, form and map advantage by match',content);}
  function renderIntegrity(){let content=`<h2 class="subheading">Integrity investigation queue</h2><p class="muted">Statistical triggers are signals for human review, not proof of misconduct.</p><div class="table-wrap"><table class="page-table" style="min-width:570px"><thead><tr><th>Player</th><th>Detected signal</th><th>Severity</th><th>Case</th></tr></thead><tbody>${[['VoltX','Unusual headshot-kill ratio','High'],['Kairo','Rating deviation','Medium'],['NovaX','Short-term performance spike','Medium']].map((m,i)=>`<tr><td>${m[0]}</td><td>${m[1]}</td><td><span class="badge ${m[2]==='High'?'red':'yellow'}">${m[2]}</span></td><td><button class="small-action" data-case="${i}">Inspect</button></td></tr>`).join('')}</tbody></table></div>`;
  let side=`<h2 class="subheading">Analyst safeguards</h2><p>Never label a flagged player as confirmed cheating without due process and authorized case review.</p><p>Production write operations require reviewer permissions, persisted audit entries and explicit rationale.</p>`;
  normalPage('Integrity Alerts','Review statistical anomalies and support evidence-based decisions',content,side);document.querySelectorAll('[data-case]').forEach(b=>b.onclick=()=>showDialog('Example review case',`<p>This panel represents the evidence workspace. In the real app, load authenticated API data, permitted actions, review history, and immutable audit references.</p><p>No offline review decision can be submitted.</p>`));}
  function renderOther(path){let data=routes.find(r=>r[1]===path)||routes.at(-1);let title=data[0];let explanations={
    '/tournaments':['Tournament → stage → match drilldowns','Date range, stage, map, teams, final score and actual match detail; preserve history.'],
    '/time-analysis':['Roll-up, drill-down, slice, dice, CUBE','Choose time grain and filters; present comparable weighted metrics and accurate time boundaries.'],
    '/imports':['Validated asynchronous import flow','Upload → preview → validation errors → commit → audit → final status; Admin only.'],
    '/warehouse':['Data-warehouse operations and status','Real materialized-view refresh job, partition metadata and query evidence with permission checks.'],
    '/api':['Versioned API and secure exports','Show documentation, bounded CSV export and role-appropriate access; no direct SQL execution in browser.'],
    '/settings':['User preferences and authorized administration','Accessibility, display density, permissions and accurate user session information.'],
    '/help':['Guided product documentation','Metric definitions, keyboard shortcuts, data provenance, support and anti-cheat disclaimer.']
  };const [heading,explanation]=explanations[path]||['Product route','Build the full route as specified in the handoff.'];normalPage(title,heading,`<h2 class="subheading">${heading}</h2><p>${explanation}</p><div class="demo-note">Route wireframe only. Read the detailed route specification in <code>04_PAGE_SPECS/</code> before implementing in the actual application.</div>`);}
  function render(){let path=pathNow();setSelectedPath(path);document.title=`MATCH/INTEL — ${routes.find(r=>r[1]===path)?.[0]||'Player profile'} (Offline Demo)`;if(path.startsWith('/players/'))renderPlayer();else if(path==='/overview')renderOverview();else if(path==='/leaderboards')renderLeaderboard();else if(path==='/teams')renderTeams();else if(path==='/integrity')renderIntegrity();else renderOther(path);}
  function closeNav(){state.drawer=false;$('sidebar').classList.remove('open');$('open-nav').setAttribute('aria-expanded','false');$('backdrop').hidden=true;}
  function openNav(){state.drawer=true;$('sidebar').classList.add('open');$('open-nav').setAttribute('aria-expanded','true');$('backdrop').hidden=false;}
  function attach(){nav();window.addEventListener('hashchange',()=>{closeNav();render();main.focus({preventScroll:true});});$('game').addEventListener('change',e=>{state.game=e.target.value;notify(`Visual prototype scope: ${state.game}. Real data requires game-scoped API.`);});$('period').addEventListener('change',e=>{state.range=e.target.value;render();});$('region').addEventListener('change',()=>notify('Region selected in offline design demo; production must requery all dependent metrics.'));$('open-nav').addEventListener('click',()=>state.drawer?closeNav():openNav());$('backdrop').addEventListener('click',closeNav);document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('global-search').focus();}if(e.key==='Escape'&&state.drawer){closeNav();$('open-nav').focus();}});$('global-search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();let q=e.currentTarget.value.trim();if(!q)return;if(/zyrox|player/i.test(q)){location.hash='#/players/zyrox';notify('Opened illustrative Zyrox profile.');}else if(/nova|zen|team/i.test(q)){location.hash='#/teams';notify('Opened example Teams page.');}else{notify('No matching local illustrative record; production uses authenticated search.');}}});render();}
  attach();
})();
