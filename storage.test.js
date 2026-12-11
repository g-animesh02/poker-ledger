import test from 'node:test';
import assert from 'node:assert/strict';
import {createLedgerStorage, STORAGE_KEY} from './docs/storage.js';
import {activeSession, allTimeStandings, newSession, playerTotals, settlement, startNewSession} from './docs/model.js';

function browserStorage() {
  const values = new Map();
  return {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
}

test('starting a new table preserves old games and refresh restores the active table', () => {
  const localStorage = browserStorage();
  const store = createLedgerStorage(() => localStorage);
  const firstGame = store.load();
  const session = {...newSession(), name:'Friday poker', rate:2.5, tokens:200,
    players:[{id:'a', name:'Aarav', final:400}, {id:'b', name:'Maya', final:0}],
    events:[{id:'1', playerId:'a', chips:200, amount:500, time:'2026-11-03T12:00:00Z'},
      {id:'2', playerId:'b', chips:200, amount:500, time:'2026-11-03T12:01:00Z'}], closed:true};
  Object.assign(activeSession(firstGame), session);
  const nextGame = startNewSession(firstGame);
  const draft = activeSession(nextGame);
  assert.deepEqual(draft, newSession());
  draft.players.push({id:'c', name:'Neha', final:null});
  assert.equal(store.save(nextGame), 'saved');

  const refreshedStore = createLedgerStorage(() => localStorage);
  const afterRefresh = refreshedStore.load();
  assert.deepEqual(activeSession(afterRefresh), draft);
  const restoredSession = afterRefresh.sessions.find(game => game.id === firstGame.activeId).session;
  assert.deepEqual(restoredSession, session);
  assert.notEqual(restoredSession, session);
  assert.equal(playerTotals(restoredSession, 'a').profit, 500);
  assert.equal(settlement(restoredSession).balanced, true);

  assert.equal(refreshedStore.save({...afterRefresh, activeId:firstGame.activeId}), 'saved');
  const resumed = createLedgerStorage(() => localStorage).load();
  assert.deepEqual(activeSession(resumed), session);
  assert.deepEqual(resumed.sessions.find(game => game.id === nextGame.activeId).session, draft);
  assert.equal(resumed.sessions.length, 2);
});

test('a previously settled version-one session carries into the new history and standings', () => {
  const localStorage = browserStorage();
  const old = {...newSession(), name:'Existing table', rate:1, tokens:1000, closed:true,
    players:[{id:'a', name:'Keyur', final:1000}],
    events:[{id:'1', playerId:'a', chips:1000, amount:1000, time:'2026-11-03T12:00:00Z'}]};
  localStorage.setItem('poker-ledger-v1', JSON.stringify(old));
  const store = createLedgerStorage(() => localStorage);
  const ledger = store.load();
  assert.deepEqual(activeSession(ledger), old);
  assert.deepEqual(allTimeStandings(ledger.sessions), [{name:'Keyur', games:1, profit:0}]);
  assert.equal(store.save(startNewSession(ledger)), 'saved');
  localStorage.setItem('poker-ledger-v1', JSON.stringify({...old, name:'Old tab'}));
  assert.deepEqual(store.load().sessions[0].session, old);
});

test('starting fresh ignores an untouched table and retains a configured draft', () => {
  const localStorage = browserStorage();
  const fresh = startNewSession(createLedgerStorage(() => localStorage).load());
  assert.equal(fresh.sessions.length, 1);
  activeSession(fresh).name = 'Sunday table';
  const next = startNewSession(fresh);
  assert.equal(next.sessions.length, 2);
  assert.equal(next.sessions[0].session.name, 'Sunday table');
  assert.equal(activeSession(next).name, 'Poker night');
});

test('existing live tables gain missing roster members without duplicating names or losing buy-ins', () => {
  const localStorage = browserStorage();
  const old = {version:1, name:'Friday table', rate:0.5, tokens:200, closed:false,
    players:[{id:'player-1', name:'keyur', final:200}, {id:'player-2', name:'Neha', final:null}],
    events:[{id:'buy-in-1', playerId:'player-1', chips:200, amount:100, time:'2026-11-03T12:00:00Z'}]};
  localStorage.setItem('poker-ledger-v1', JSON.stringify(old));
  const store = createLedgerStorage(() => localStorage);
  const ledger = store.load();
  const table = activeSession(ledger);
  assert.equal(table.players.length, 14);
  assert.deepEqual(table.players.slice(0, 2), old.players);
  assert.deepEqual(table.events, old.events);
  assert.equal(playerTotals(table, 'preset-hemang').buyins, 0);

  table.players = table.players.filter(({name}) => name !== 'Hemang');
  assert.equal(store.save(ledger), 'saved');
  assert.deepEqual(activeSession(createLedgerStorage(() => localStorage).load()), table);
});

test('a stale tab cannot overwrite the sessions already saved by another tab', () => {
  const localStorage = browserStorage();
  const first = createLedgerStorage(() => localStorage);
  const second = createLedgerStorage(() => localStorage);
  const original = first.load();
  const stale = second.load();
  activeSession(original).name = 'Friday table';
  const updated = startNewSession(original);
  assert.equal(first.save(updated), 'saved');
  assert.equal(second.save(startNewSession(stale)), 'conflict');
  assert.deepEqual(second.load(), updated);
});

test('empty or malformed data and blocked storage are handled without crashing', () => {
  const localStorage = browserStorage();
  const store = createLedgerStorage(() => localStorage);
  assert.deepEqual(activeSession(store.load()), newSession());
  localStorage.setItem(STORAGE_KEY, '{broken');
  assert.deepEqual(activeSession(store.load()), newSession());
  localStorage.setItem(STORAGE_KEY, JSON.stringify({version:1}));
  assert.deepEqual(activeSession(store.load()), newSession());

  const blocked = createLedgerStorage(() => {throw new Error('Storage disabled');});
  const blank = blocked.load();
  assert.deepEqual(activeSession(blank), newSession());
  assert.equal(blocked.save(blank), 'unavailable');
  const full = createLedgerStorage(() => ({
    getItem: key => localStorage.getItem(key),
    setItem(){throw new Error('Quota exceeded');},
  }));
  assert.equal(full.save(startNewSession(full.load())), 'unavailable');
  assert.equal(localStorage.getItem(STORAGE_KEY), JSON.stringify({version:1}));
});
