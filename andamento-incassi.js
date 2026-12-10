// CRUSCOTTO_ANDAMENTO_INCASSI_V1 — modulo opzionale di sola lettura.
// Il modulo non viene importato durante login/avvio del Cruscotto.
const fmtEuro = new Intl.NumberFormat('it-IT', {style:'currency',currency:'EUR'});
const fmtPct = new Intl.NumberFormat('it-IT', {minimumFractionDigits:1,maximumFractionDigits:1});
const dataLocale = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const inizioGiorno = d => new Date(d.getFullYear(),d.getMonth(),d.getDate());
function sposta(d,giorni) { const copy=inizioGiorno(d); copy.setDate(copy.getDate()+giorni);return copy; }
const giorniFra=(a,b)=>Math.round((Date.UTC(b.getFullYear(),b.getMonth(),b.getDate())-Date.UTC(a.getFullYear(),a.getMonth(),a.getDate()))/86400000);
export function periodoAndamento(tipo, oggi=new Date()) {
  const fine=inizioGiorno(oggi); let dal, dalPrecedente, alPrecedente;
  if(tipo==='7' || tipo==='30') {
    const n=Number(tipo);dal=sposta(fine,1-n);alPrecedente=sposta(dal,-1);dalPrecedente=sposta(dal,-n);
  } else if(tipo==='mese') {
    dal=new Date(fine.getFullYear(),fine.getMonth(),1);
    dalPrecedente=new Date(fine.getFullYear(),fine.getMonth()-1,1);
    const ultimoPrecedente=new Date(fine.getFullYear(),fine.getMonth(),0).getDate();
    alPrecedente=new Date(dalPrecedente.getFullYear(),dalPrecedente.getMonth(),Math.min(fine.getDate(),ultimoPrecedente));
  } else throw new Error('Periodo non valido.');
  return {tipo,dal:dataLocale(dal),fine:dataLocale(fine),precedenteDal:dataLocale(dalPrecedente),precedenteFine:dataLocale(alPrecedente),letturaDal:dataLocale(dalPrecedente)};
}
function gruppoPerData(oggetto,campo) {
  if(oggetto!==null && (typeof oggetto!=='object'||Array.isArray(oggetto))) throw new Error('Archivio ricevuto non valido.');
  const gruppi=new Map();
  for(const [id,r] of Object.entries(oggetto||{})) {
    if(!r || typeof r!=='object'||Array.isArray(r)) throw new Error('Movimento ricevuto non valido.');
    const data=r[campo];
    if(typeof data!=='string'||!/\d{4}-\d{2}-\d{2}/.test(data)) throw new Error('Data dello storico non valida.');
    if(!gruppi.has(data)) gruppi.set(data,{});
    gruppi.get(data)[id]=r;
  }
  return gruppi;
}
function parseData(s) { const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d); }
const arrotonda=v=>Math.round((v+Number.EPSILON)*100)/100;
export function calcolaAndamento(tipo, dati, riepiloga, oggi=new Date()) {
  if(!Array.isArray(dati)||dati.length!==3||typeof riepiloga!=='function') throw new Error('Dati dell’andamento non disponibili.');
  const periodo=periodoAndamento(tipo,oggi);
  const [live, vendite, movimenti]=dati;
  const v=gruppoPerData(vendite,'GIORNO'),m=gruppoPerData(movimenti,'data');
  const giornoOggi=dataLocale(oggi);
  const valori=[];
  for(let d=parseData(periodo.letturaDal);dataLocale(d)<=periodo.fine;d=sposta(d,1)) {
    const data=dataLocale(d);
    // riutilizza, SENZA modificarla, l'aggregazione V2 già collaudata.
    const r=riepiloga([data===giornoOggi?live:null,v.get(data)||null,m.get(data)||null]);
    valori.push({data,incasso:arrotonda(r.contanti+r.pos),saldo:arrotonda(r.totale),contanti:arrotonda(r.contanti),pos:arrotonda(r.pos),scontrini:r.scontrini,baseMedia:r.media*r.scontrini,entrate:r.entrate,uscite:r.uscite});
  }
  const attuali=valori.filter(r=>r.data>=periodo.dal&&r.data<=periodo.fine);
  const precedenti=valori.filter(r=>r.data>=periodo.precedenteDal&&r.data<=periodo.precedenteFine);
  const somma=(a,k)=>arrotonda(a.reduce((tot,r)=>tot+r[k],0));
  const corrente=somma(attuali,'incasso');const precedente=somma(precedenti,'incasso');
  const scontrini=somma(attuali,'scontrini');
  return {periodo,attuali,precedenti,incasso:corrente,precedente,percentuale:precedente===0?null:((corrente-precedente)/Math.abs(precedente))*100,
    contanti:somma(attuali,'contanti'),pos:somma(attuali,'pos'),saldo:somma(attuali,'saldo'),scontrini,
    mediaScontrino:scontrini>0?somma(attuali,'baseMedia')/scontrini:0,
    mediaGiornaliera:attuali.length?corrente/attuali.length:0,
    giornoMigliore:attuali.length?[...attuali].sort((a,b)=>b.incasso-a.incasso)[0]:null};
}
const CSS=`
.andamento-tabs{display:flex;gap:8px;margin:4px 0 14px;flex-wrap:wrap}
.andamento-tabs button{flex:1;min-width:68px;border:1px solid var(--bordo-forte);background:var(--superficie);color:var(--testo-2);border-radius:999px;padding:8px 10px;font-size:13px;font-weight:600;cursor:pointer}
.andamento-tabs button[aria-pressed="true"]{color:#fff;background:var(--accento);border-color:var(--accento)}
.andamento-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.andamento-kpi{min-width:0;border-radius:12px;background:var(--superficie-2);padding:10px 12px;overflow-wrap:anywhere}
.andamento-kpi small{display:block;color:var(--testo-2);font-size:12px;line-height:1.35;margin-bottom:4px}
.andamento-kpi strong{display:block;font-size:clamp(15px,4vw,19px);font-weight:600;font-variant-numeric:tabular-nums;color:var(--testo)}
.andamento-kpi.principale{grid-column:1/-1;background:var(--accento-tenue)}
.andamento-kpi.principale strong{font-size:26px;color:var(--accento-testo)}
.andamento-kpi .variazione{display:block;margin-top:4px;font-size:12px;font-weight:600}
.andamento-kpi .positivo{color:var(--positivo)}.andamento-kpi .negativo{color:var(--negativo)}.andamento-kpi .neutro{color:var(--testo-2)}
.andamento-chart-card{margin-top:12px;border:1px solid var(--bordo);border-radius:12px;background:var(--superficie);padding:12px 8px}
.andamento-chart-card h3{color:var(--testo);font-size:14px;font-weight:600;margin:0 0 8px 4px}
.andamento-plot{position:relative;width:100%;height:195px;display:block}
.andamento-plot .grid-line{stroke:var(--bordo);stroke-width:.8}
.andamento-plot .andamento-area{fill:var(--accento);fill-opacity:.12}
.andamento-plot .andamento-line{fill:none;stroke:var(--accento);stroke-width:2.25;stroke-linejoin:round;stroke-linecap:round}
.andamento-plot .plot-label{font-size:10px;fill:var(--testo-2)}
.andamento-plot circle{fill:var(--accento)}
.andamento-legenda{font-size:12px;color:var(--testo-2);margin:6px 4px 0}
.andamento-info{font-size:12px;color:var(--testo-2);line-height:1.5;margin-top:10px}
.andamento-stato{color:var(--testo-2);font-size:13px;padding:8px 2px}
.andamento-errore{color:var(--negativo)!important}
.andamento-riprova{display:block;border:1px solid var(--bordo-forte);border-radius:10px;background:var(--superficie);color:var(--accento);font-weight:600;padding:8px 14px;margin-top:8px;font-size:13px}
`;
function testo(tag,text,cls='') {const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;}
function grafico(dati) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 340 195');svg.classList.add('andamento-plot');
  svg.setAttribute('role','img');svg.setAttribute('aria-label','Grafico degli incassi netti giornalieri per il periodo selezionato');
  const vals=dati.map(d=>d.incasso), n=Math.max(vals.length,1), minimo=Math.min(0,...vals), massimo=Math.max(0,...vals);
  const distanza=massimo-minimo||1, sx=i=>34+(n===1?140:(i/(n-1))*295), sy=v=>162-(v-minimo)/distanza*130;
  const NS='http://www.w3.org/2000/svg';
  const elem=(tag,attrs)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));svg.append(e);return e;};
  for(let i=0;i<=3;i++){const val=minimo+(massimo-minimo)*i/3;const y=sy(val);
    elem('line',{x1:34,y1:y,x2:330,y2:y,class:'grid-line'});
    const l=elem('text',{x:30,y:y+3,'text-anchor':'end',class:'plot-label'});l.textContent=val>=1000?Math.round(val/1000)+'k':Math.round(val).toString();
  }
  if(!dati.length)return svg;
  const points=dati.map((d,i)=>[sx(i),sy(d.incasso)]);
  const zero=sy(0);const area=`M ${points[0][0]} ${zero} `+points.map(p=>`L ${p[0]} ${p[1]}`).join(' ')+` L ${points[points.length-1][0]} ${zero} Z`;
  elem('path',{d:area,class:'andamento-area'});
  elem('polyline',{points:points.map(p=>p.join(',')).join(' '),class:'andamento-line'});
  for(let i=0;i<dati.length;i++){
    if(i===0||i===dati.length-1||((dati.length<=10)?true:(i%Math.max(1,Math.ceil(dati.length/6))===0))){
      const l=elem('text',{x:sx(i),y:182,'text-anchor':'middle',class:'plot-label'});l.textContent=dati[i].data.slice(8);
    }
    if(dati.length<=7)elem('circle',{cx:points[i][0],cy:points[i][1],r:3});
  }
  return svg;
}
function mostra(d,root) {
  root.replaceChildren();
  const grid=testo('div','','andamento-grid');
  const elemento=(label,value,cls,optional)=>{const card=testo('div','','andamento-kpi '+(cls||''));card.append(testo('small',label),testo('strong',value));if(optional)card.append(optional);grid.append(card);};
  const variazione=testo('span',d.percentuale==null?'Confronto non disponibile':(d.percentuale>=0?'+':'')+fmtPct.format(d.percentuale)+'% rispetto al periodo precedente','variazione '+(d.percentuale==null?'neutro':d.percentuale>=0?'positivo':'negativo'));
  elemento('Incassi netti vendite',fmtEuro.format(d.incasso),'principale',variazione);
  elemento('Media giornaliera',fmtEuro.format(d.mediaGiornaliera));
  elemento('Contanti',fmtEuro.format(d.contanti));
  elemento('POS',fmtEuro.format(d.pos));
  elemento('Scontrini commerciali',String(d.scontrini));
  elemento('Media scontrino',fmtEuro.format(d.mediaScontrino));
  elemento('Saldo complessivo',fmtEuro.format(d.saldo));
  elemento('Giorno migliore',d.giornoMigliore?fmtEuro.format(d.giornoMigliore.incasso):'—');
  root.append(grid);
  const chart=testo('section','','andamento-chart-card');chart.append(testo('h3','Incassi netti per giornata'),grafico(d.attuali));
  chart.append(testo('div',`Dal ${d.periodo.dal.split('-').reverse().join('/')} al ${d.periodo.fine.split('-').reverse().join('/')} · confronto ${d.periodo.precedenteDal.split('-').reverse().join('/')}–${d.periodo.precedenteFine.split('-').reverse().join('/')}`,'andamento-legenda'));
  root.append(chart);
  root.append(testo('p','Incassi netti vendite = Contanti + POS, inclusi eventuali resi registrati; saldo complessivo = incassi + entrate extra − uscite. Media scontrino secondo le regole V2. Nessuna modifica ai dati Firebase.','andamento-info'));
  if(d.percentuale===null)root.append(testo('p','La percentuale non è calcolabile perché il periodo precedente ha incassi pari a zero.','andamento-info'));
}
export function montaAndamento(container,{leggiIntervallo,riepiloga,autenticato}) {
  if(typeof leggiIntervallo!=='function'||typeof riepiloga!=='function')throw new Error('Funzioni del Cruscotto non disponibili.');
  if(!document.getElementById('stile-andamento-v2')) {const el=document.createElement('style');el.id='stile-andamento-v2';el.textContent=CSS;document.head.append(el);}
  const buttons=testo('div','','andamento-tabs');const output=testo('div','','andamento-output');const stato=testo('div','','andamento-stato');
  let active=null,seq=0,controller=null;
  const all=[['7','7 giorni'],['30','30 giorni'],['mese','Questo mese']];
  const scegli=async tipo=>{
    controller?.abort();controller=new AbortController();const current=++seq;active=tipo;
    for(const b of buttons.children)b.setAttribute('aria-pressed',String(b.dataset.periodo===tipo));
    output.replaceChildren();stato.className='andamento-stato';stato.textContent='Caricamento andamento…';
    try {
      if(!autenticato())throw new Error('Sessione scaduta. Effettua nuovamente l’accesso.');
      const oggi=new Date();
      const p=periodoAndamento(tipo,oggi);
      const ris=await leggiIntervallo(p.letturaDal,p.fine,{signal:controller.signal});
      if(current!==seq||!container.isConnected)return;
      if(!autenticato())throw new Error('Sessione terminata.');
      mostra(calcolaAndamento(tipo,ris,riepiloga,oggi),output);
      stato.textContent='';
    }catch(error){if(current!==seq||!container.isConnected||controller.signal.aborted)return;
      stato.className='andamento-stato andamento-errore';stato.textContent=error?.message||'Impossibile leggere lo storico. Verifica permessi e connessione.';
      const retry=testo('button','Riprova','andamento-riprova');retry.type='button';retry.addEventListener('click',()=>scegli(active));stato.append(retry);
    }
  };
  for(const [value,label] of all){const b=testo('button',label);b.type='button';b.dataset.periodo=value;b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>scegli(value));buttons.append(b);}
  container.append(buttons,stato,output);
  scegli('7');
  return ()=>{seq++;controller?.abort();};
}
