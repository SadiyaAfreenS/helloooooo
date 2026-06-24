// SPA core: initialize animations, particles, charts, network visualization hooks

const API = {
  graph: '/api/graph-data',
  search: '/search',
  user: id => `/api/user/${id}`,
  recommend: '/api/recommend',
  stats: '/api/stats',
  trending: '/api/trending',
  shortest: '/api/shortest-path'
};

let network, nodesDS, edgesDS, lastGraphData = null;

const getJSON = async (url, opts) => { const r = await fetch(url, opts); return r.ok ? r.json() : {}; };
const postJSON = async (url, data) => { const r = await fetch(url, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data)}); return r.ok ? r.json() : {}; };

function initParticles(){ if(window.particlesJS) particlesJS('particles-bg', {particles:{number:{value:70,density:{enable:true,value_area:900}},color:{value:['#00D4FF','#8B5CF6','#FF6FA7']},line_linked:{enable:true,opacity:0.04},move:{speed:0.5}}); }

function buildVis(data){
  const container = document.getElementById('network'); if(!container) return;
  nodesDS = new vis.DataSet(data.nodes.map(n=>({id:n.id,label:n.label, title:n.label, meta: n.meta||{}})));
  edgesDS = new vis.DataSet(data.edges.map((e,i)=>({id:i,from:e.from,to:e.to,width:2,color:{color:'rgba(110,231,255,0.08)'}})));
  const commMap = {};
  (data.communities||[]).forEach((c,i)=>c.forEach(id=>commMap[id]=i));
  nodesDS.forEach(n=>{ const idx = commMap[n.id]||0; const col = ['#00D4FF','#5EE2A8','#8B5CF6','#FF6FA7'][idx%4]; nodesDS.update({id:n.id,color:{background:col,border:'#071029'},physics:true}); });
  const d = {nodes: nodesDS, edges: edgesDS};
  const opts = {physics:{stabilization:false,barnesHut:{gravitationalConstant:-1800}},interaction:{hover:true,navigationButtons:true,zoomView:true,dragView:true}};
  network = new vis.Network(container, d, opts);
  network.on('click', params=>{ if(params.nodes && params.nodes.length) openProfile(params.nodes[0]); });
}

async function loadGraph(){ try{ const d = await getJSON(API.graph); if(d && d.nodes) { lastGraphData = d; buildVis(d); } }catch(e){ console.error(e); } }

async function refreshStats(){ try{ const s = await getJSON(API.stats); if(s){ const el = id=>document.getElementById(id); if(el('stat-users')) el('stat-users').textContent = s.total_users||'-'; if(el('stat-conns')) el('stat-conns').textContent = s.total_connections||'-'; if(el('stat-density')) el('stat-density').textContent = s.density||'-'; if(el('stat-comms')) el('stat-comms').textContent = s.communities||'-'; } }catch(e){}}

async function renderTrending(){ const t = await getJSON(API.trending); const out = document.getElementById('trending'); if(!out) return; out.innerHTML=''; (t.top_connected||[]).forEach(u=>{ const el=document.createElement('div'); el.className='trending-item p-2 rounded-md cursor-pointer'; el.textContent = `${u.name} (${u.cnt||u.count||0})`; el.onclick=()=>openProfile(u.id); out.appendChild(el); }); }

function renderRecCard(r){ const tpl = document.getElementById('rec-card-tpl'); if(!tpl) return document.createElement('div'); const node = tpl.content.cloneNode(true);
  const name = node.querySelector('.rec-name'); if(name) name.textContent = r.user.name;
  const meta = node.querySelector('.rec-meta'); if(meta) meta.textContent = `📍 ${r.user.location||'Unknown'} • 🤝 ${r.mutual||0} mutual • 🧭 ${r.shared||0} shared`;
  const score = node.querySelector('.score-num'); if(score) score.textContent = `${r.similarity || r.compatibility || 0}%`;
  const img = node.querySelector('.rec-avatar'); if(img) img.style.backgroundImage = `url(${r.user.avatar || '/static/images/default-avatar.png'})`;
  const connectBtn = node.querySelector('.connect-btn'); if(connectBtn) connectBtn.addEventListener('click', e=>{ e.stopPropagation(); console.log('connect', r.user.id); });
  const ignoreBtn = node.querySelector('.ignore-btn'); if(ignoreBtn) ignoreBtn.addEventListener('click', e=>{ e.stopPropagation(); node.querySelector('.rec-card').remove(); });
  node.querySelector('.rec-card')?.addEventListener('click', ()=>openProfile(r.user.id));
  return node;
}

function renderRecommendations(list){ const out = document.getElementById('recommendations'); if(!out) return; out.innerHTML=''; list.forEach(r=> out.appendChild(renderRecCard(r))); const stat = document.getElementById('stat-rec'); if(stat) stat.textContent = list.length; }

function highlightNode(id){ if(network){ network.selectNodes([id]); network.focus(id,{scale:1.6,animation:{duration:600}}); } }

function highlightNeighbors(id){ if(!network) return; const neigh = network.getConnectedNodes(id); const updates = []; nodesDS.forEach(n=> updates.push({id:n.id, color:{background: neigh.includes(n.id) || n.id==id ? '#00D4FF' : '#071029'}})); nodesDS.update(updates); }

function highlightInfluencers(){ if(!lastGraphData) return; const nodes = lastGraphData.nodes || []; const sorted = nodes.slice().sort((a,b)=> (b.meta?.betweenness||0) - (a.meta?.betweenness||0)).slice(0,5); const top = sorted.map(s=>s.id); const updates = []; nodesDS.forEach(n=> updates.push({id:n.id, color:{background: top.includes(n.id) ? '#FFB86B' : '#071029'}})); nodesDS.update(updates); }

function highlightPath(path){ if(!path || path.length<2 || !edgesDS) return; edgesDS.forEach(e=> edgesDS.update({id:e.id, color:{color:'rgba(110,231,255,0.08)'}, width:2})); for(let i=0;i<path.length-1;i++){ const a=path[i], b=path[i+1]; const items = edgesDS.get({filter: e=> (e.from==a && e.to==b) || (e.from==b && e.to==a)}); items.forEach(e=> edgesDS.update({id:e.id, color:{color:'#00D4FF'}, width:5})); } }

async function doSearch(q){ if(!q) return; const res = await getJSON(API.search + '?q=' + encodeURIComponent(q)); if(res && res.length>0){ const uid = res[0].id; const rec = await postJSON(API.recommend, {user_id: uid}); renderRecommendations(rec.results || rec); highlightNode(uid); } }

function wireUI(){
  const input = document.getElementById('search-input'); const btn = document.getElementById('search-btn'); const sugg = document.getElementById('suggestions');
  if(input){ let timer; input.addEventListener('input', ()=>{ clearTimeout(timer); timer=setTimeout(async ()=>{ const q = input.value.trim(); if(!q){ if(sugg) sugg.style.display='none'; return; } const r = await getJSON(API.search+'?q='+encodeURIComponent(q)); if(!sugg) return; sugg.innerHTML=''; if(r.length){ r.slice(0,8).forEach(it=>{ const d=document.createElement('div'); d.className='sugg p-2 rounded'; d.textContent = it.name + (it.location?(' • '+it.location):''); d.onclick = ()=>{ input.value = it.name; sugg.style.display='none'; doSearch(it.name); }; sugg.appendChild(d); }); sugg.style.display='block'; } else { sugg.style.display='none'; } },120); });
    input.addEventListener('keydown', e=>{ if(e.key==='Enter'){ btn && btn.click(); } });
  }
  btn && btn.addEventListener('click', ()=> doSearch(input.value.trim()));
  document.querySelectorAll('[data-action="fit"]').forEach(el=> el.addEventListener('click', ()=> network && network.fit()));
}

async function openProfile(uid){ try{ const u = await getJSON(API.user(uid)); const modal = document.getElementById('profile-modal'); const body = document.getElementById('modal-body'); if(!modal||!body) return; const recs = await postJSON(API.recommend,{user_id:uid}); body.innerHTML = `<div class="p-4"><button id="modal-close" class="btn">Close</button><div class="flex items-center gap-4"><div class="w-20 h-20 rounded-lg" style="background-image:url(${u.avatar||'/static/images/default-avatar.png'});background-size:cover"></div><div><h3 class="text-xl font-bold">${u.name}</h3><div class="muted small">${u.title||''} • ${u.location||''}</div></div></div><div class="mt-4">Interests: ${u.interests||'—'}</div><div class="mt-2">Friends: ${u.num_friends||0}</div><h4 class="mt-4">Top Matches</h4></div>`; const list = document.createElement('div'); list.className='mt-3 space-y-2'; (recs.results||[]).slice(0,6).forEach(r=>{ const el = document.createElement('div'); el.className='rec-card p-2 rounded-md'; el.textContent = `${r.user.name} — ${r.similarity||r.compatibility||0}%`; list.appendChild(el); }); body.appendChild(list); modal.hidden = false; highlightNode(uid); document.getElementById('modal-close').addEventListener('click', ()=> modal.hidden = true); }catch(e){ console.error(e); } }

async function buildCharts(){ try{ const d = lastGraphData || await getJSON(API.graph); if(!d) return; const users = []; // avoid heavy calls
    const cityCount = {}, interestCount = {};
    (d.nodes||[]).slice(0,80).forEach(n=>{ const loc = n.meta?.location || (n.location||'Unknown'); cityCount[loc] = (cityCount[loc]||0)+1; (n.meta?.interests||'').split(',').map(s=>s.trim()).filter(Boolean).forEach(i=> interestCount[i] = (interestCount[i]||0)+1); });
    const cu = document.getElementById('chart-users'); if(cu) new Chart(cu.getContext('2d'),{type:'bar',data:{labels:Object.keys(cityCount),datasets:[{data:Object.values(cityCount),backgroundColor:['#00D4FF','#8B5CF6','#5EE2A8','#FFD166']}]},options:{responsive:true,plugins:{legend:{display:false}}}});
  }catch(e){ console.error(e); } }

async function init(){ initParticles(); await refreshStats(); await loadGraph(); await renderTrending(); await buildCharts(); wireUI(); gsap.from('.rec-card',{y:20,opacity:0,duration:0.8,stagger:0.06}); }

window.addEventListener('DOMContentLoaded', init);
