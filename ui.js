// The Temple Garden — UI v2 FINAL (presets only)
const $ = (q)=>document.querySelector(q);

const state = {
  mode:"repair",
  theme:"ultraviolet_temple",
  minutes:9,
  lastBlob:null,
  lastMeta:null,
  lastUrl:null,
};

function setSelected(group, attr, val){
  group.querySelectorAll("button").forEach(b=>b.classList.toggle("sel", b.getAttribute(attr)===val));
}

function fmt(x){ return (Math.round(x*1000)/1000).toFixed(3); }

function setBar(deltaPhi){
  const v=Math.max(-0.20, Math.min(0.10, deltaPhi));
  const pct=85 - ((v+0.20)/0.30)*70;
  $("#bar").style.width = `${pct}%`;
}

function historyLoad(){
  const raw=localStorage.getItem("ttg_history");
  try{ return raw? JSON.parse(raw): []; }catch{ return []; }
}

function historySave(items){
  localStorage.setItem("ttg_history", JSON.stringify(items.slice(-100)));
}

function addHistory(meta){
  const items=historyLoad();
  items.push({
    t: meta.created_utc,
    mode: meta.mode,
    theme: meta.theme,
    minutes: meta.minutes,
    dphi: meta.delta_phi,
    phi0: meta.phi_start,
    phi1: meta.phi_end
  });
  historySave(items);
}

function renderHistory(){
  const list=$("#histList");
  const items=historyLoad().slice().reverse();
  if(items.length===0){
    list.innerHTML = '<div class="histItem"><div>No sessions yet.</div><div class="small">Run one to begin.</div></div>';
    return;
  }
  list.innerHTML = items.map(it=>{
    const when = new Date(it.t).toLocaleString();
    const verdict = it.dphi < -0.03 ? "↑" : (it.dphi < 0.01 ? "•" : "↓");
    return `<div class="histItem">
      <div>
        <div><b>${verdict}</b> ${it.mode} • ${it.minutes}m</div>
        <div class="small">${it.theme.replaceAll("_"," ")} • ${when}</div>
      </div>
      <div class="small">Φ ${fmt(it.phi0)}→${fmt(it.phi1)}</div>
    </div>`;
  }).join("");
}

function showModal(on){
  $("#modalWrap").style.display = on ? "flex" : "none";
}

function installHint(){
  alert("On iPhone: open in Safari → Share → Add to Home Screen. After first load, it works offline.");
}

function init(){
  const modes=$("#modes"), themes=$("#themes"), minutes=$("#minutes");

  // defaults
  setSelected(modes,"data-mode","repair");
  setSelected(themes,"data-theme","ultraviolet_temple");
  setSelected(minutes,"data-min","9");

  modes.addEventListener("click",(e)=>{
    const b=e.target.closest("button"); if(!b) return;
    state.mode=b.dataset.mode;
    setSelected(modes,"data-mode",state.mode);
  });

  themes.addEventListener("click",(e)=>{
    const b=e.target.closest("button"); if(!b) return;
    state.theme=b.dataset.theme;
    setSelected(themes,"data-theme",state.theme);
  });

  minutes.addEventListener("click",(e)=>{
    const b=e.target.closest("button"); if(!b) return;
    state.minutes=parseInt(b.dataset.min,10);
    setSelected(minutes,"data-min",String(state.minutes));
  });

  $("#savePreset").addEventListener("click",()=>{
    localStorage.setItem("ttg_preset", JSON.stringify({mode:state.mode, theme:state.theme, minutes:state.minutes}));
    $("#logLine").textContent="Preset saved 📌";
  });

  $("#historyBtn").addEventListener("click",()=>{
    renderHistory();
    showModal(true);
  });
  $("#closeModal").addEventListener("click",()=>showModal(false));
  $("#modalWrap").addEventListener("click",(e)=>{ if(e.target.id==="modalWrap") showModal(false); });

  $("#installHint").addEventListener("click", installHint);

  $("#download").addEventListener("click",()=>{
    if(!state.lastBlob) return;
    const a=document.createElement("a");
    const url=URL.createObjectURL(state.lastBlob);
    a.href=url;
    const ts=new Date().toISOString().replaceAll(":","").slice(0,15);
    a.download=`temple_garden_${state.mode}_${state.theme}_${state.minutes}min_${ts}.wav`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });

  $("#share").addEventListener("click", async ()=>{
    if(!state.lastBlob) return;
    try{
      const file = new File([state.lastBlob], "temple_garden.wav", {type:"audio/wav"});
      if(navigator.canShare && navigator.canShare({files:[file]})){
        await navigator.share({title:"The Temple Garden", text:"188 LOCKED session", files:[file]});
      }else{
        $("#logLine").textContent="Share not supported here. Use Download.";
      }
    }catch(err){
      console.log(err);
      $("#logLine").textContent="Share canceled.";
    }
  });

  // Field visualization
  startField();
  $("#go").addEventListener("click", onGo);
}

let fieldAnim = { running:true, phase:0, coherence:0.5, theme:"ultraviolet_temple", triPulse:0 };

function startField(){
  const c=$("#field");
  const ctx=c.getContext("2d");
  const W=c.width, H=c.height;
  let last=performance.now();

  function draw(now){
    const dt=(now-last)/1000; last=now;
    fieldAnim.phase += dt*0.25;
    fieldAnim.triPulse = Math.max(0, fieldAnim.triPulse - dt*0.6);

    // bg
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle="rgba(0,0,0,.12)";
    ctx.fillRect(0,0,W,H);

    const th = window.TTG.THEME[fieldAnim.theme] || window.TTG.THEME.ultraviolet_temple;
    const a=th.colorA, b=th.colorB;

    // glow
    const grad=ctx.createRadialGradient(W*0.35,H*0.35,20,W*0.5,H*0.5,Math.max(W,H));
    grad.addColorStop(0, `rgba(${a[0]},${a[1]},${a[2]},0.26)`);
    grad.addColorStop(1, `rgba(${b[0]},${b[1]},${b[2]},0.04)`);
    ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);

    const cx=W*0.5, cy=H*0.52;
    const R=Math.min(W,H)*0.32*(0.85+0.25*fieldAnim.coherence);

    // 12 nodes
    const pts=[];
    for(let i=0;i<12;i++){
      const ang = fieldAnim.phase + i*(Math.PI*2/12);
      const wob = 1 + 0.06*Math.sin(fieldAnim.phase*2 + i);
      const x = cx + Math.cos(ang)*R*wob;
      const y = cy + Math.sin(ang)*R*wob*0.75;
      pts.push([x,y]);
    }

    // connections (subtle)
    ctx.strokeStyle="rgba(255,255,255,.08)";
    ctx.lineWidth=1;
    ctx.beginPath();
    for(let i=0;i<12;i++){
      const j=(i+4)%12;
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[j][0], pts[j][1]);
    }
    ctx.stroke();

    // anchor triad highlight (2,4,9) => (1,3,8) 0-based
    const tri=[1,3,8];
    ctx.strokeStyle=`rgba(${b[0]},${b[1]},${b[2]},${0.28+0.35*fieldAnim.triPulse})`;
    ctx.lineWidth=2;
    ctx.beginPath();
    ctx.moveTo(...pts[tri[0]]);
    ctx.lineTo(...pts[tri[1]]);
    ctx.lineTo(...pts[tri[2]]);
    ctx.closePath();
    ctx.stroke();

    // nodes
    for(let i=0;i<12;i++){
      const [x,y]=pts[i];
      const isAnchor = (i===tri[0]||i===tri[1]||i===tri[2]);
      const r = isAnchor ? 5.2 : 4.0;
      ctx.fillStyle = isAnchor ? `rgba(${b[0]},${b[1]},${b[2]},0.80)` : "rgba(244,240,255,.55)";
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    }

    // text overlay
    ctx.fillStyle="rgba(244,240,255,.70)";
    ctx.font="12px system-ui";
    ctx.fillText("Temple Field • triad (2,4,9) • packet rhythm", 12, 20);

    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

async function onGo(){
  const go=$("#go");
  go.disabled=true;
  $("#download").disabled=true;
  $("#share").disabled=true;
  $("#logLine").textContent="Generating… (offline render)";
  setBar(0.0);

  fieldAnim.theme = state.theme;
  fieldAnim.coherence = 0.55;

  let lastProg=0;
  const onProgress=(p)=>{
    // smooth bar by progress during render
    const pp = Math.max(lastProg, p); lastProg=pp;
    $("#bar").style.width = `${10 + pp*70}%`;
  };

  try{
    const {blob, meta} = await window.TTG.renderSession({
      mode: state.mode,
      theme: state.theme,
      minutes: state.minutes,
      onProgress
    });

    state.lastBlob=blob;
    state.lastMeta=meta;

    if(state.lastUrl) URL.revokeObjectURL(state.lastUrl);
    state.lastUrl = URL.createObjectURL(blob);

    const player=$("#player");
    player.src=state.lastUrl;
    player.play().catch(()=>{});

    $("#download").disabled=false;
    $("#share").disabled=false;

    setBar(meta.delta_phi);

    const verdict = meta.delta_phi < -0.03 ? "Coherence ↑" : (meta.delta_phi < 0.01 ? "Stable" : "Simplified");
    $("#logLine").textContent = `${verdict} • Φ ${fmt(meta.phi_start)}→${fmt(meta.phi_end)} • Anchor ${fmt(meta.anchor_strength_avg)} • 188 triad active`;

    // update field animation (pulse on completion)
    fieldAnim.triPulse = 1.0;
    // interpret coherence visually (relative)
    fieldAnim.coherence = clamp(0.35 + Math.max(0, -meta.delta_phi)*2.8, 0.35, 1.0);

    addHistory(meta);

  }catch(err){
    console.error(err);
    $("#logLine").textContent="Render failed. Try a shorter duration.";
  }finally{
    go.disabled=false;
  }
}

document.addEventListener("DOMContentLoaded", init);
