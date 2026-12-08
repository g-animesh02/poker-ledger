import {newSession,totals,playerTotals,settlement,round} from './model.js';
import {createSessionStorage} from './storage.js';
const $=id=>document.getElementById(id), sessionStorage=createSessionStorage();
let state=sessionStorage.load(),tab=state.closed?'settle':'play',pendingAction,toastTimer;
const presetNames = [
  'Keyur', 'Hemang', 'Aryan', 'Anand', 'Raghav', 'Riyan', 'Shishant',
  'het', 'Sagar', 'Animesh', 'Chirag', 'Adwat', 'Aditya',
];
const playerDialog = $('player-dialog');
const playerName = $('player-name');
const playerOptions = $('player-options');
let activePlayerOption;
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
const number=n=>new Intl.NumberFormat('en-IN').format(n);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials=name=>name.split(/\s+/).map(s=>s[0]).slice(0,2).join('').toUpperCase();
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3200);}
function save(){if(sessionStorage.save(state)){$('saved').textContent='● Saved on this device';}else{$('saved').textContent='⚠ Browser storage unavailable';toast('Storage is unavailable. Export your session before leaving.');}}
function commit(){save();render();}
function confirmAction(title,message,action,label='Continue'){$('confirm-title').textContent=title;$('confirm-message').textContent=message;$('confirm-action').textContent=label;pendingAction=action;$('confirm-dialog').showModal();}
function buyin(playerId){if(state.closed)return;state.events.push({id:crypto.randomUUID(),playerId,amount:round(state.rate*state.tokens),chips:state.tokens,time:new Date().toISOString()});}
function render(){
 const total=totals(state),locked=state.events.length>0||state.closed;
 $('session-name').value=state.name;$('session-status').textContent=state.closed?'Settled':'Live session';
 $('pot').textContent=money(total.pot);$('player-count').textContent=String(state.players.length).padStart(2,'0');$('buyin-count').textContent=String(total.buyins).padStart(2,'0');$('chip-total').textContent=`${number(total.chips)} chips in play`;$('table-count').textContent=state.players.length;
 $('chip-value').value=state.rate;$('tokens').value=state.tokens;$('chip-value').disabled=locked;$('tokens').disabled=locked;$('settings-form').querySelector('button').disabled=locked;
 $('settings-hint').textContent=locked?'Locked to keep this session’s accounts consistent.':'Settings lock after the first buy-in.';
 $('add-player').disabled=state.closed;preview();renderTable();renderActivity();
}
function preview(){const rate=Number($('chip-value').value),chips=Number($('tokens').value);$('buyin-value').textContent=money(round(rate*chips)||0);$('rate-label').textContent=`${number(chips||0)} chips × ${money(rate||0)}`;}
function renderTable(){
 $('tab-play').setAttribute('aria-selected',tab==='play');$('tab-settle').setAttribute('aria-selected',tab==='settle');
 if(!state.players.length){$('table-content').innerHTML='<div class="empty"><div class="empty-symbol">♧</div><b>The table is yours.</b><p>Add your first player to get the night started.</p><button class="secondary" data-action="add">＋ Add first player</button></div>';return;}
 let html=tab==='settle'?'<div class="settlement-note">Enter final chips for every player, including 0 for anyone who busted. Profit / loss = final chip value − total buy-ins.</div>':'';
 html+=state.players.map((p,i)=>{const t=playerTotals(state,p.id);return `<div class="player-row"><div class="avatar c${i%4}">${esc(initials(p.name))}</div><div class="player-info"><b>${esc(p.name)}</b><small>${t.buyins} buy-in${t.buyins===1?'':'s'} · ${number(t.chips)} chips${tab==='settle'?`<br>In: ${money(t.invested)}`:''}</small></div>${tab==='play'?`<div class="player-amount"><b>${money(t.invested)}</b><small>Total buy-in</small></div><button class="buy-button" data-action="buy" data-id="${p.id}" ${state.closed?'disabled':''}>＋ Buy-in</button><button class="icon-button" data-action="remove" data-id="${p.id}" aria-label="Remove ${esc(p.name)}" ${state.closed?'disabled':''}>×</button>`:`<label class="final-label">Final chips<input class="final-input" type="number" inputmode="numeric" min="0" max="1000000000" step="1" placeholder="0" aria-label="Final chips for ${esc(p.name)}" data-final="${p.id}" value="${p.final??''}" ${state.closed?'disabled':''}></label><div class="player-amount" style="min-width:68px"><b id="profit-${p.id}" class="${t.profit===null?'':t.profit>=0?'positive':'negative'}">${t.profit===null?'—':`${t.profit>0?'+':''}${money(t.profit)}`}</b><small>Profit / loss</small></div>`}</div>`;}).join('');
 if(tab==='settle')html+='<div id="reconcile"></div><div class="settlement-actions"><button class="secondary" data-action="export">↓ Export CSV</button><button class="primary" id="settle-button" data-action="settle"></button></div>';
 $('table-content').innerHTML=html;if(tab==='settle')renderReconcile();
}
function renderReconcile(){const s=settlement(state);$('reconcile').className=`reconcile ${s.balanced?'good':''}`;$('reconcile').textContent=s.balanced?`✓ All ${number(s.counted)} chips accounted for. The table is balanced.`:!s.complete?`Enter a final chip count for all ${state.players.length} players. ${number(s.counted)} of ${number(totals(state).chips)} chips counted.`:`${number(Math.abs(s.difference))} ${s.difference>0?'extra':'missing'} chips. Check the counts before settling.`;const b=$('settle-button');b.textContent=state.closed?'Reopen session':'Settle session';b.disabled=!state.closed&&(!s.balanced||!state.events.length);}
function renderActivity(){const events=[...state.events].reverse();$('activity-count').textContent=`${events.length} entr${events.length===1?'y':'ies'}`;$('activity').innerHTML=events.length?events.map(e=>{const player=state.players.find(p=>p.id===e.playerId);return `<div class="activity-row"><span class="activity-dot">↗</span><div class="activity-info"><b>${esc(player?.name??'Player')}</b> added a buy-in<small>${new Date(e.time).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} · ${number(e.chips)} chips</small></div><span class="activity-value">+${money(e.amount)}</span>${state.closed?'':`<button class="undo" data-undo="${e.id}" aria-label="Undo ${esc(player?.name)} buy-in">Undo</button>`}</div>`;}).join(''):'<div class="activity-empty">No buy-ins yet. Your first one will appear here.</div>';}
$('chip-value').addEventListener('input',preview);$('tokens').addEventListener('input',preview);
$('settings-form').addEventListener('submit',e=>{e.preventDefault();if(state.events.length||state.closed)return;const rate=Number($('chip-value').value),tokens=Number($('tokens').value);if(!Number.isFinite(rate)||rate<.01||rate>1000000||!Number.isSafeInteger(tokens)||tokens<1||tokens>10000000)return;state.rate=round(rate);state.tokens=tokens;commit();toast('Table settings saved');});
$('session-name').addEventListener('input',e=>{state.name=e.target.value.trim()||'Poker night';save();});
function findTablePlayer(name) {
  return state.players.find(player => player.name.toLowerCase() === name.toLowerCase());
}

function updatePlayerAction() {
  const atTable = Boolean(findTablePlayer(playerName.value.trim()));
  const amount = money(round(state.rate * state.tokens));
  $('first-buyin-label').hidden = atTable;
  $('first-buyin-text').textContent = `Include first buy-in (${amount})`;
  $('player-submit').textContent = atTable ? `Record ${amount} buy-in` : 'Add player';
}

function setActivePlayerOption(option) {
  activePlayerOption?.setAttribute('aria-selected', 'false');
  activePlayerOption = option;
  if (option) {
    option.setAttribute('aria-selected', 'true');
    playerName.setAttribute('aria-activedescendant', option.id);
  } else {
    playerName.removeAttribute('aria-activedescendant');
  }
}

function closePlayerOptions() {
  playerOptions.hidden = true;
  playerName.setAttribute('aria-expanded', 'false');
  setActivePlayerOption(null);
}

function showPlayerOptions() {
  const query = playerName.value.trim().toLowerCase();
  const names = new Map(presetNames.map(name => [name.toLowerCase(), {name, atTable:false}]));
  for (const player of state.players) {
    names.set(player.name.toLowerCase(), {name:player.name, atTable:true});
  }

  closePlayerOptions();
  const matches = [...names.values()].filter(({name}) => name.toLowerCase().includes(query));
  playerOptions.replaceChildren(...matches.map(({name, atTable}, index) => {
    const option = document.createElement('li');
    option.id = `player-option-${index}`;
    option.dataset.name = name;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    option.textContent = name;
    if (atTable) {
      const status = document.createElement('small');
      status.textContent = 'At table';
      option.append(status);
    }
    return option;
  }));
  if (matches.length) {
    playerOptions.scrollTop = 0;
    playerOptions.hidden = false;
    playerName.setAttribute('aria-expanded', 'true');
  }
}

function selectPlayerOption(option) {
  playerName.value = option.dataset.name;
  playerName.setCustomValidity('');
  updatePlayerAction();
  closePlayerOptions();
}

function openPlayer() {
  $('player-form').reset();
  playerName.setCustomValidity('');
  updatePlayerAction();
  playerDialog.showModal();
}

$('add-player').addEventListener('click',openPlayer);
$('player-form').addEventListener('submit', e => {
  e.preventDefault();
  if (state.closed) return;
  const name = playerName.value.trim();
  if (!name) {
    playerName.setCustomValidity('Enter a player name.');
    playerName.reportValidity();
    return;
  }

  const existing = findTablePlayer(name);
  if (existing) {
    buyin(existing.id);
  } else {
    const id = crypto.randomUUID();
    state.players.push({id, name, final:null});
    if ($('first-buyin').checked) buyin(id);
  }
  playerDialog.close();
  commit();
  toast(existing ? `Buy-in added for ${existing.name}` : `${name} joined the table`);
});

playerName.addEventListener('focus', showPlayerOptions);
playerName.addEventListener('click', () => {
  if (playerOptions.hidden) showPlayerOptions();
});
playerName.addEventListener('input', () => {
  playerName.setCustomValidity('');
  updatePlayerAction();
  showPlayerOptions();
});
playerName.addEventListener('keydown', e => {
  if (e.isComposing) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (playerOptions.hidden) showPlayerOptions();
    if (playerOptions.hidden) return;
    e.preventDefault();
    const options = [...playerOptions.children];
    const current = options.indexOf(activePlayerOption);
    const next = e.key === 'ArrowDown' ? Math.min(current + 1, options.length - 1)
      : current === -1 ? options.length - 1 : Math.max(current - 1, 0);
    setActivePlayerOption(options[next]);
    options[next].scrollIntoView({block:'nearest'});
  } else if (e.key === 'Enter' && activePlayerOption) {
    e.preventDefault();
    selectPlayerOption(activePlayerOption);
  } else if (e.key === 'Escape' && !playerOptions.hidden) {
    e.preventDefault();
    closePlayerOptions();
  } else if (e.key === 'Tab') {
    closePlayerOptions();
  }
});
playerOptions.addEventListener('mousedown', e => {
  if (e.target.closest('[role="option"]')) e.preventDefault();
});
playerOptions.addEventListener('click', e => {
  const option = e.target.closest('[role="option"]');
  if (option) selectPlayerOption(option);
});
playerDialog.addEventListener('click', e => {
  if (e.target !== playerName && !playerOptions.contains(e.target)) closePlayerOptions();
});
playerDialog.addEventListener('close', closePlayerOptions);
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
$('confirm-action').addEventListener('click',()=>{$('confirm-dialog').close();pendingAction?.();pendingAction=null;});
$('tab-play').addEventListener('click',()=>{tab='play';renderTable();});$('tab-settle').addEventListener('click',()=>{tab='settle';renderTable();});
$('table-content').addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const p=state.players.find(p=>p.id===b.dataset.id);switch(b.dataset.action){case 'add':openPlayer();break;case 'buy':buyin(p.id);commit();toast(`Buy-in added for ${p.name}`);break;case 'remove':if(state.closed)return;confirmAction(`Remove ${p.name}?`,'This removes the player and all their buy-ins from this session.',()=>{state.players=state.players.filter(x=>x.id!==p.id);state.events=state.events.filter(x=>x.playerId!==p.id);commit();},'Remove player');break;case 'export':exportCsv();break;case 'settle':if(state.closed){state.closed=false;commit();toast('Session reopened');}else if(settlement(state).balanced){state.closed=true;commit();toast('Session settled. All chips accounted for.');}break;}});
$('table-content').addEventListener('input',e=>{const id=e.target.dataset.final;if(!id||state.closed)return;const value=e.target.value;const n=Number(value);if(value!==''&&(!Number.isSafeInteger(n)||n<0||n>1000000000)){e.target.setCustomValidity('Enter a whole chip count between 0 and 1,000,000,000.');e.target.reportValidity();state.players.find(p=>p.id===id).final=null;save();const output=$('profit-'+id);output.textContent='\u2014';output.className='';renderReconcile();return;}e.target.setCustomValidity('');const p=state.players.find(p=>p.id===id);p.final=value===''?null:n;save();const t=playerTotals(state,id),output=$(`profit-${id}`);output.textContent=t.profit===null?'—':`${t.profit>0?'+':''}${money(t.profit)}`;output.className=t.profit===null?'':t.profit>=0?'positive':'negative';renderReconcile();});
$('activity').addEventListener('click',e=>{const b=e.target.closest('[data-undo]');if(!b||state.closed)return;confirmAction('Undo this buy-in?','This removes the selected buy-in from the pot and the player’s total.',()=>{state.events=state.events.filter(x=>x.id!==b.dataset.undo);commit();toast('Buy-in removed');},'Undo buy-in');});
$('new-session').addEventListener('click',()=>confirmAction('Start a new session?','Export your current session first if you want to keep it. Starting fresh clears this table and its activity log.',()=>{state=newSession();tab='play';commit();toast('A fresh table is ready');},'Start fresh'));
function exportCsv(){const cell=v=>{let s=String(v??'');if(/^[=+@-]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replaceAll('"','""')+'"';};const rows=[['Session',state.name],['Value per chip (INR)',state.rate],['Chips per buy-in',state.tokens],[],['Player','Buy-ins','Total in (INR)','Final chips','Cash out (INR)','Profit / loss (INR)'],...state.players.map(p=>{const t=playerTotals(state,p.id);return[p.name,t.buyins,t.invested,p.final,t.cashout,t.profit];}),[],['Activity','Player','Time','Chips','Amount (INR)'],...state.events.map(e=>['Buy-in',state.players.find(p=>p.id===e.playerId)?.name,e.time,e.chips,e.amount])];const blob=new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`poker-session-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Session exported');}
$('export').addEventListener('click',exportCsv);render();
