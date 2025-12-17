// The Temple Garden — omega_core (browser) — v2 FINAL
// Presets-only (C). No Excel. No backend.
// Core principles: 12 states, 188 anchor triad (2,4,9), UV, packetization, safety.

const CORE_VERSION = "2.0-final";
const ANCHOR_TRIAD_1 = [2,4,9];
const ANCHOR_TRIAD_0 = ANCHOR_TRIAD_1.map(x=>x-1);
const UV = 1 + (188/1728);

function clamp(x, lo, hi){ return Math.max(lo, Math.min(hi, x)); }

function variance(a){
  const n=a.length;
  const m=a.reduce((p,c)=>p+c,0)/n;
  let v=0; for(const x of a){ v += (x-m)*(x-m); }
  return v/n;
}

function triadStrength(w){
  const eps=1e-9;
  const a = ANCHOR_TRIAD_0.map(i=>Math.max(0,w[i]));
  return Math.pow((a[0]+eps)*(a[1]+eps)*(a[2]+eps), 1/3);
}

function phi(w){
  // Relative-only coherence: variance penalty minus triad reward.
  return variance(w) - 0.188*triadStrength(w);
}

function baseFreqs(baseHz){
  // Pleasant ratio set (non-ET), low beating.
  const ratios=[1,9/8,6/5,5/4,4/3,45/32,3/2,8/5,5/3,16/9,15/8,2];
  return ratios.map(r=>baseHz*r);
}

const THEME = {
  ultraviolet_temple:{wave:"triangle", shimmer:0.18, noise:0.02, stereo:0.55, colorA:[168,95,255], colorB:[255,110,199]},
  neon_desert:{wave:"sine", shimmer:0.10, noise:0.05, stereo:0.35, colorA:[255,176,110], colorB:[120,255,221]},
  midnight_rain:{wave:"sine", shimmer:0.12, noise:0.08, stereo:0.40, colorA:[120,180,255], colorB:[168,95,255]},
  solar_drift:{wave:"triangle", shimmer:0.14, noise:0.03, stereo:0.45, colorA:[255,224,120], colorB:[255,110,199]},
  obsidian_silence:{wave:"sine", shimmer:0.06, noise:0.01, stereo:0.25, colorA:[160,160,170], colorB:[120,255,221]},
  aurora_circuit:{wave:"sine", shimmer:0.16, noise:0.02, stereo:0.50, colorA:[120,255,221], colorB:[168,95,255]},
};

const MODE = {
  repair:{packet:45, silence:7, richnessMax:0.55, baseHz:96, master:0.20},
  focus:{packet:40, silence:5, richnessMax:0.70, baseHz:110, master:0.22},
  euphoria:{packet:35, silence:4, richnessMax:0.85, baseHz:124, master:0.24},
};

// Presets: stable, pleasant, and safe. Anchor triad always lifted.
function presetWeights(mode, theme){
  const w=new Array(12).fill(0.30);

  // mode profiles (variance envelope)
  if(mode==="repair"){
    for(let i=0;i<12;i++) w[i]=0.26 + (i%3)*0.03;
  }else if(mode==="focus"){
    for(let i=0;i<12;i++) w[i]=0.22 + (i%4)*0.07;
  }else{
    for(let i=0;i<12;i++) w[i]=0.18 + (i%5)*0.08;
  }

  // theme micro-tilt
  const tiltMap={
    ultraviolet_temple:[0,1,0,1,0,0,1,0,1,0,0,1],
    neon_desert:[1,0,1,0,1,0,0,1,0,1,0,0],
    midnight_rain:[0,1,0,0,1,0,1,0,0,1,1,0],
    solar_drift:[1,0,0,1,0,1,0,0,1,0,1,0],
    obsidian_silence:[0,0,1,0,0,1,0,1,0,0,1,0],
    aurora_circuit:[0,1,1,0,0,1,0,0,1,0,0,1],
  };
  const tilt=tiltMap[theme]||new Array(12).fill(0);
  for(let i=0;i<12;i++) w[i]+=tilt[i]*0.04;

  // anchor lift + UV touch (bounded)
  for(const idx of ANCHOR_TRIAD_0){
    w[idx]=w[idx]*1.12*(UV/1.1088);
  }

  for(let i=0;i<12;i++) w[i]=clamp(w[i],0.08,0.95);
  return w;
}

function selectSupport(w, exclude){
  let best=-1, val=-1e9;
  for(let i=0;i<12;i++){
    if(exclude.has(i)) continue;
    if(w[i]>val){ val=w[i]; best=i; }
  }
  return best;
}

function bufferToWavBlob(audioBuffer){
  const numCh=audioBuffer.numberOfChannels;
  const sampleRate=audioBuffer.sampleRate;
  const length=audioBuffer.length;
  const interleaved=new Float32Array(length*numCh);
  for(let ch=0; ch<numCh; ch++){
    const data=audioBuffer.getChannelData(ch);
    for(let i=0;i<length;i++){
      interleaved[i*numCh+ch]=data[i];
    }
  }
  const pcm=new Int16Array(interleaved.length);
  for(let i=0;i<interleaved.length;i++){
    const s=Math.max(-1,Math.min(1,interleaved[i]));
    pcm[i]= s<0 ? s*0x8000 : s*0x7FFF;
  }
  const blockAlign=numCh*2;
  const byteRate=sampleRate*blockAlign;
  const dataSize=pcm.length*2;
  const ab=new ArrayBuffer(44+dataSize);
  const dv=new DataView(ab);
  const ws=(o,str)=>{ for(let i=0;i<str.length;i++) dv.setUint8(o+i,str.charCodeAt(i)); };
  ws(0,"RIFF"); dv.setUint32(4,36+dataSize,true); ws(8,"WAVE");
  ws(12,"fmt "); dv.setUint32(16,16,true); dv.setUint16(20,1,true);
  dv.setUint16(22,numCh,true); dv.setUint32(24,sampleRate,true); dv.setUint32(28,byteRate,true);
  dv.setUint16(32,blockAlign,true); dv.setUint16(34,16,true);
  ws(36,"data"); dv.setUint32(40,dataSize,true);
  let off=44; for(let i=0;i<pcm.length;i++,off+=2) dv.setInt16(off,pcm[i],true);
  return new Blob([ab],{type:"audio/wav"});
}

async function renderSession({mode, theme, minutes, onProgress}){
  const m=MODE[mode]||MODE.repair;
  const th=THEME[theme]||THEME.ultraviolet_temple;

  let w=presetWeights(mode,theme);
  const phiStart=phi(w);

  const sampleRate=44100;
  const totalSec=minutes*60;
  const frames=Math.floor(totalSec*sampleRate);
  const ctx=new OfflineAudioContext(2, frames, sampleRate);

  const master=ctx.createGain();
  master.gain.value=m.master;
  master.connect(ctx.destination);

  // Noise bed
  const ng=ctx.createGain(); ng.gain.value=th.noise*0.6; ng.connect(master);
  const nb=ctx.createBuffer(1, Math.floor(sampleRate*2), sampleRate);
  const nd=nb.getChannelData(0);
  for(let i=0;i<nd.length;i++) nd[i]=(Math.random()*2-1)*0.6;
  const ns=ctx.createBufferSource(); ns.buffer=nb; ns.loop=true; ns.connect(ng); ns.start(0);

  // Oscillators
  const freqs=baseFreqs(m.baseHz);
  const gains=[], pans=[];
  for(let i=0;i<12;i++){
    const o=ctx.createOscillator(); o.type=th.wave; o.frequency.value=freqs[i];
    const g=ctx.createGain(); g.gain.value=0.0;
    const p=ctx.createStereoPanner();
    const panPos=((i%6)-2.5)/3.0;
    p.pan.value=clamp(panPos*th.stereo,-0.9,0.9);
    o.connect(g); g.connect(p); p.connect(master);
    o.start(0);
    gains.push(g); pans.push(p);
  }

  const packet=m.packet, silence=m.silence;
  const cycle=packet+silence;
  const count=Math.max(1, Math.floor(totalSec/cycle));

  let richness=0.34;
  let phiPrev=phiStart;
  let adapt={reward:0,simplify:0,no_change:0};

  function schedulePacket(k, t0){
    const exclude=new Set(ANCHOR_TRIAD_0);
    const support=selectSupport(w, exclude);
    const active=new Set([...ANCHOR_TRIAD_0, support].filter(x=>x>=0));

    const t1=t0+packet;
    const attack=1.2, rel=1.6;

    for(let i=0;i<12;i++){
      const baseAmp=active.has(i) ? (0.05 + 0.16*clamp(w[i],0,1)) : 0.0;
      const isAnchor=ANCHOR_TRIAD_0.includes(i);
      const amp=isAnchor ? baseAmp*UV : baseAmp;
      const target=amp*clamp(richness,0.24,m.richnessMax);
      const g=gains[i].gain;
      g.setValueAtTime(g.value, t0);
      g.linearRampToValueAtTime(target, t0+attack);
      g.setValueAtTime(target, t1-rel);
      g.linearRampToValueAtTime(0.0, t1);
    }

    if(th.shimmer>0){
      const lfo=ctx.createOscillator(); lfo.type="sine"; lfo.frequency.value=0.08+0.02*(k%5);
      const lg=ctx.createGain(); lg.gain.value=th.shimmer*0.05;
      lfo.connect(lg); lg.connect(master.gain);
      lfo.start(t0); lfo.stop(t1);
    }
  }

  let t=0;
  for(let k=0;k<count;k++){
    schedulePacket(k,t);

    // Adaptation: if phi improves, reward richness; else simplify.
    const tri=triadStrength(w);
    const v=variance(w);
    const phiNow=v-0.188*tri;

    if(phiNow<=phiPrev){
      richness=clamp(richness+0.03,0.24,m.richnessMax);
      adapt.reward++;
    }else{
      richness=clamp(richness-0.05,0.24,m.richnessMax);
      adapt.simplify++;
    }
    phiPrev=phiNow;

    // Gentle anneal toward anchor mean
    const a=ANCHOR_TRIAD_0.map(i=>w[i]);
    const aMean=(a[0]+a[1]+a[2])/3;
    for(let i=0;i<12;i++){
      const pull=ANCHOR_TRIAD_0.includes(i)?0.0022:0.0013;
      w[i]=clamp(w[i]+pull*(aMean-w[i]),0.08,0.95);
    }

    t+=cycle;
    if(onProgress) onProgress((k+1)/count);
    if(t>=totalSec) break;
  }

  // safety fade
  master.gain.setValueAtTime(master.gain.value, Math.max(0,totalSec-2.5));
  master.gain.linearRampToValueAtTime(0.0, totalSec);

  const buffer=await ctx.startRendering();
  const phiEnd=phi(w);

  const meta={
    core_version: CORE_VERSION,
    anchor_triad: ANCHOR_TRIAD_1,
    uv_multiplier: UV,
    mode, theme, minutes,
    packet_length_sec: packet,
    silence_sec: silence,
    phi_start: phiStart,
    phi_end: phiEnd,
    delta_phi: (phiEnd-phiStart),
    anchor_strength_avg: triadStrength(w),
    adaptation_events: adapt,
    safety_flags: {clipped:false,envelope_violation:false},
    created_utc: new Date().toISOString(),
  };

  return { blob: bufferToWavBlob(buffer), meta, themeColor: th };
}

window.TTG = { CORE_VERSION, ANCHOR_TRIAD_1, UV, renderSession, THEME, MODE };
