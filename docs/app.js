import {
  activeSession, allTimeStandings, hasSessionDetails, initializeRoster, playerNameKey, playerTotals,
  round, settlement, startNewSession, totals,
} from './model.js';
import {createLedgerStorage} from './storage.js';
const $=id=>document.getElementById(id), ledgerStorage=createLedgerStorage();
let ledger = ledgerStorage.load(), state = activeSession(ledger);
let tab=state.closed?'settle':'play',pendingAction,toastTimer;
const playerDialog = $('player-dialog');
const playerName = $('player-name');
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
const number=n=>new Intl.NumberFormat('en-IN').format(n);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials=name=>name.split(/\s+/).map(s=>s[0]).slice(0,2).join('').toUpperCase();
const profitText = profit => profit === null ? '—' : `${profit > 0 ? '+' : ''}${money(profit)}`;
const profitClass = profit => profit === null ? '' : profit >= 0 ? 'positive' : 'negative';
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3200);}
function save(nextLedger = ledger) {
  const result = ledgerStorage.save(nextLedger);
  if (result === 'saved') {
    $('saved').textContent = '● Saved on this device';
    return true;
  }
  if (result === 'conflict') {
    $('saved').textContent = '⚠ Changed in another tab';
    toast('Another tab saved changes. Export any unsaved work before reloading.');
  } else {
    $('saved').textContent = '⚠ Browser storage unavailable';
    toast('Storage is unavailable. Export your session before leaving.');
  }
  return false;
}

function commit(message) {
  const saved = save();
  render();
  if (saved && message) toast(message);
}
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
 let html = tab === 'settle' ? `
   <div class="settlement-note">Enter final chips for everyone who bought in, including 0 for anyone who busted. Leave unused seats blank.</div>
   <dl class="settlement-totals">
     <div><dt>Total profit</dt><dd id="total-profit" class="positive"></dd></div>
     <div><dt>Total loss</dt><dd id="total-loss" class="negative"></dd></div>
   </dl>` : '';
 html += state.players.map((player, index) => {
   const {id, name, final} = player;
   const {buyins, chips, invested, profit} = playerTotals(state, id);
   const disabled = state.closed ? 'disabled' : '';
   return `<div class="player-row">
     <div class="avatar c${index % 4}">${esc(initials(name))}</div>
     <div class="player-info"><b>${esc(name)}</b><small>${buyins} buy-in${buyins === 1 ? '' : 's'} · ${number(chips)} chips${tab === 'settle' ? `<br>In: ${money(invested)}` : ''}</small></div>
     ${tab === 'play' ? `
       <div class="player-amount"><b>${money(invested)}</b><small>Total buy-in</small></div>
       <button class="buy-button" data-action="buy" data-id="${id}" aria-label="Add buy-in for ${esc(name)}" ${disabled}>＋ Add buy-in</button>
       <button class="icon-button" data-action="remove" data-id="${id}" aria-label="Remove ${esc(name)}" ${disabled}>×</button>` : `
       <label class="final-label">Final chips<input class="final-input" type="number" inputmode="numeric" min="0" max="1000000000" step="1" placeholder="0" aria-label="Final chips for ${esc(name)}" data-final="${id}" value="${final ?? ''}" ${disabled}></label>
       <div class="player-amount" style="min-width:68px"><b id="profit-${id}" class="${profitClass(profit)}">${profitText(profit)}</b><small>Profit / loss</small></div>`}
   </div>`;
 }).join('');
 if(tab==='settle')html+='<div id="reconcile"></div><div class="settlement-actions"><button class="secondary" data-action="export">↓ Export CSV</button><button class="primary" id="settle-button" data-action="settle"></button></div>';
 $('table-content').innerHTML=html;if(tab==='settle')renderReconcile();
}
function renderReconcile() {
  const {balanced, complete, counted, difference, totalPositive, totalNegative} = settlement(state);
  $('total-profit').textContent = `+${money(totalPositive)}`;
  $('total-loss').textContent = `−${money(Math.abs(totalNegative))}`;
  const reconcile = $('reconcile');
  reconcile.className = balanced ? 'reconcile good' : 'reconcile';
  if (balanced) {
    reconcile.textContent = `✓ All ${number(counted)} chips accounted for. The table is balanced.`;
  } else if (!complete) {
    reconcile.textContent = `Waiting for final counts. ${number(counted)} of ${number(counted - difference)} chips counted.`;
  } else {
    reconcile.textContent = `${number(Math.abs(difference))} ${difference > 0 ? 'extra' : 'missing'} chips. Check the counts before settling.`;
  }
  const button = $('settle-button');
  button.textContent = state.closed ? 'Reopen session' : 'Settle session';
  button.disabled = !state.closed && (!balanced || !state.events.length || Boolean($('table-content').querySelector('.final-input:invalid')));
}
function renderActivity(){const events=[...state.events].reverse();$('activity-count').textContent=`${events.length} entr${events.length===1?'y':'ies'}`;$('activity').innerHTML=events.length?events.map(e=>{const player=state.players.find(p=>p.id===e.playerId);return `<div class="activity-row"><span class="activity-dot">↗</span><div class="activity-info"><b>${esc(player?.name??'Player')}</b> added a buy-in<small>${new Date(e.time).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} · ${number(e.chips)} chips</small></div><span class="activity-value">+${money(e.amount)}</span>${state.closed?'':`<button class="undo" data-undo="${e.id}" aria-label="Undo ${esc(player?.name)} buy-in">Undo</button>`}</div>`;}).join(''):'<div class="activity-empty">No buy-ins yet. Your first one will appear here.</div>';}

const sessionDate = new Intl.DateTimeFormat('en-IN', {
  day:'numeric', month:'short', year:'numeric', hour:'numeric', minute:'2-digit',
});

function renderHistory() {
  const standings = allTimeStandings(ledger.sessions);
  $('standings-empty').hidden = standings.length > 0;
  $('standings-table').hidden = standings.length === 0;
  $('standings').innerHTML = standings.map(({name, games, profit}) => {
    const colour = profit > 0 ? 'positive' : profit < 0 ? 'negative' : '';
    return `<tr><th scope="row">${esc(name)}</th><td>${number(games)}</td><td class="${colour}">${profit > 0 ? '+' : ''}${money(profit)}</td></tr>`;
  }).join('');

  const sessions = ledger.sessions.filter(record => hasSessionDetails(record.session)).reverse();
  $('sessions-empty').hidden = sessions.length > 0;
  $('saved-sessions').innerHTML = sessions.map(({id, session}) => {
    const date = new Date(session.events[0]?.time);
    const played = Number.isFinite(date.getTime()) ? sessionDate.format(date) : 'No buy-ins yet';
    const status = session.closed ? 'Settled' : 'In progress';
    const current = id === ledger.activeId ? ' · Current' : '';
    const action = session.closed ? 'View' : 'Resume';
    return `<li class="player-row">
      <div class="player-info"><b>${esc(session.name)}</b><small>${esc(played)} · ${status}${current}</small></div>
      <button class="secondary" data-session-id="${esc(id)}" aria-label="${action} ${esc(session.name)}">${action}</button>
    </li>`;
  }).join('');
}

function showHistory() {
  renderHistory();
  $('session-view').hidden = true;
  $('history-view').hidden = false;
  $('history-title').focus();
}

function showTable(focusTarget) {
  $('history-view').hidden = true;
  $('session-view').hidden = false;
  $(focusTarget).focus();
}

function changeSession(nextLedger) {
  if (!save(nextLedger)) return false;
  ledger = nextLedger;
  state = activeSession(ledger);
  tab = state.closed ? 'settle' : 'play';
  render();
  showTable('session-view');
  return true;
}

$('show-history').addEventListener('click', showHistory);
$('back-to-table').addEventListener('click', () => showTable('show-history'));
$('saved-sessions').addEventListener('click', e => {
  const button = e.target.closest('[data-session-id]');
  if (!button) return;
  const activeId = button.dataset.sessionId;
  if (activeId === ledger.activeId) {
    showTable('session-view');
  } else {
    changeSession({...ledger, activeId});
  }
});
$('new-session').addEventListener('click', () => {
  if (changeSession(startNewSession(ledger))) toast('A fresh table is ready');
});

$('chip-value').addEventListener('input',preview);$('tokens').addEventListener('input',preview);
$('settings-form').addEventListener('submit',e=>{e.preventDefault();if(state.events.length||state.closed)return;const rate=Number($('chip-value').value),tokens=Number($('tokens').value);if(!Number.isFinite(rate)||rate<.01||rate>1000000||!Number.isSafeInteger(tokens)||tokens<1||tokens>10000000)return;state.rate=round(rate);state.tokens=tokens;commit('Table settings saved');});
$('session-name').addEventListener('input',e=>{state.name=e.target.value.trim()||'Poker night';save();});
function openPlayer() {
  $('player-form').reset();
  playerName.setCustomValidity('');
  playerDialog.showModal();
}

$('add-player').addEventListener('click',openPlayer);
$('player-form').addEventListener('submit', e => {
  e.preventDefault();
  if (state.closed) return;
  const name = playerName.value.trim();
  const key = playerNameKey(name);
  const existing = state.players.find(player => playerNameKey(player.name) === key);
  if (!name || existing) {
    playerName.setCustomValidity(existing ? `${existing.name} is already at the table.` : 'Enter a player name.');
    playerName.reportValidity();
    return;
  }

  state.players.push({id:crypto.randomUUID(), name, final:null});
  playerDialog.close();
  commit(`${name} joined the table`);
});

playerName.addEventListener('input', () => playerName.setCustomValidity(''));
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
$('confirm-action').addEventListener('click',()=>{$('confirm-dialog').close();pendingAction?.();pendingAction=null;});
$('tab-play').addEventListener('click',()=>{tab='play';renderTable();});$('tab-settle').addEventListener('click',()=>{tab='settle';renderTable();});
$('table-content').addEventListener('click', e => {
  const button = e.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const player = state.players.find(player => player.id === button.dataset.id);
  switch (button.dataset.action) {
    case 'add':
      openPlayer();
      break;
    case 'buy':
      buyin(player.id);
      commit(`Buy-in added for ${player.name}`);
      break;
    case 'remove':
      confirmAction(`Remove ${player.name}?`, 'This removes the player and all their buy-ins from this session.', () => {
        state.players = state.players.filter(entry => entry.id !== player.id);
        state.events = state.events.filter(event => event.playerId !== player.id);
        commit();
      }, 'Remove player');
      break;
    case 'export':
      exportCsv();
      break;
    case 'settle':
      if (state.closed) {
        Object.assign(state, initializeRoster({...state, closed:false}));
        commit('Session reopened. Settle it again to update the standings.');
      } else if (state.events.length && settlement(state).balanced) {
        state.closed = true;
        commit('Session settled and included in your standings.');
      }
      break;
  }
});
$('table-content').addEventListener('input', e => {
  const input = e.target;
  const id = input.dataset.final;
  if (!id || state.closed) return;
  const chips = Number(input.value);
  const invalid = input.validity.badInput || (input.value !== '' && (!Number.isSafeInteger(chips) || chips < 0 || chips > 1000000000));
  input.setCustomValidity(invalid ? 'Enter a whole chip count between 0 and 1,000,000,000.' : '');
  if (invalid) input.reportValidity();

  const player = state.players.find(player => player.id === id);
  player.final = invalid || input.value === '' ? null : chips;
  save();
  const {profit} = playerTotals(state, id);
  const output = $(`profit-${id}`);
  output.textContent = profitText(profit);
  output.className = profitClass(profit);
  renderReconcile();
});
$('activity').addEventListener('click',e=>{const b=e.target.closest('[data-undo]');if(!b||state.closed)return;confirmAction('Undo this buy-in?','This removes the selected buy-in from the pot and the player’s total.',()=>{state.events=state.events.filter(x=>x.id!==b.dataset.undo);commit('Buy-in removed');},'Undo buy-in');});
function exportCsv(){const cell=v=>{let s=String(v??'');if(/^[=+@-]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replaceAll('"','""')+'"';};const rows=[['Session',state.name],['Value per chip (INR)',state.rate],['Chips per buy-in',state.tokens],[],['Player','Buy-ins','Total in (INR)','Final chips','Cash out (INR)','Profit / loss (INR)'],...state.players.map(p=>{const t=playerTotals(state,p.id);return[p.name,t.buyins,t.invested,p.final,t.cashout,t.profit];}),[],['Activity','Player','Time','Chips','Amount (INR)'],...state.events.map(e=>['Buy-in',state.players.find(p=>p.id===e.playerId)?.name,e.time,e.chips,e.amount])];const blob=new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`poker-session-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Session exported');}
$('export').addEventListener('click',exportCsv);render();
