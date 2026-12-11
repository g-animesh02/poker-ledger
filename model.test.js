import test from 'node:test';
import assert from 'node:assert/strict';
import {allTimeStandings,newSession,totals,playerTotals,settlement} from './docs/model.js';

test('new sessions start with a 200-chip buy-in at ₹0.50 per chip', () => {
  const session = newSession();
  assert.equal(session.tokens, 200);
  assert.equal(session.rate, 0.5);
});

test('the default roster starts without any buy-ins and is independent in each session', () => {
  const session = newSession();
  assert.deepEqual(session.players.map(({name}) => name), [
    'Keyur', 'Hemang', 'Aryan', 'Anand', 'Raghav', 'Riyan', 'Shishant',
    'het', 'Sagar', 'Animesh', 'Chirag', 'Adwat', 'Aditya',
  ]);
  for (const player of session.players) {
    assert.equal(playerTotals(session, player.id).buyins, 0);
    assert.equal(player.final, null);
  }
  session.players[0].final = 200;
  assert.equal(newSession().players[0].final, null);
});

test('settlement totals wins and losses as final counts are entered and skips unused seats', () => {
  const session = newSession();
  const [winner, firstLoser, secondLoser] = session.players;
  session.events = [winner, firstLoser, secondLoser].map(({id}) => ({playerId:id, chips:200, amount:100}));

  winner.final = 500;
  firstLoser.final = 100;
  assert.deepEqual(settlement(session), {
    complete:false, counted:600, difference:0, balanced:false, totalPositive:150, totalNegative:-50,
  });

  secondLoser.final = 0;
  assert.deepEqual(settlement(session), {
    complete:true, counted:600, difference:0, balanced:true, totalPositive:150, totalNegative:-150,
  });
  session.closed = true;
  assert.deepEqual(allTimeStandings([{session}]), [
    {name:winner.name, games:1, profit:150},
    {name:firstLoser.name, games:1, profit:-50},
    {name:secondLoser.name, games:1, profit:-100},
  ]);
});

test('custom chip rate, rebuys, zero-chip loss and balanced settlement',()=>{const s=newSession();s.rate=2.5;s.tokens=200;s.players=[{id:'a',final:600},{id:'b',final:0}];s.events=[{playerId:'a',chips:200,amount:500},{playerId:'a',chips:200,amount:500},{playerId:'b',chips:200,amount:500}];assert.deepEqual(totals(s),{pot:1500,chips:600,buyins:3});assert.equal(playerTotals(s,'a').profit,500);assert.equal(playerTotals(s,'b').profit,-500);assert.equal(settlement(s).balanced,true);});
test('incomplete or mismatched final counts cannot settle',()=>{const s=newSession();s.players=[{id:'a',final:null}];s.events=[{playerId:'a',chips:100,amount:10}];assert.equal(settlement(s).complete,false);s.players[0].final=90;assert.equal(settlement(s).difference,-10);assert.equal(settlement(s).balanced,false);s.players[0].final=101;assert.equal(settlement(s).difference,1);});
test('rupee arithmetic rounds to paise and removing a buy-in updates totals',()=>{const s=newSession();s.rate=.1;s.players=[{id:'a',final:3}];s.events=[{playerId:'a',chips:3,amount:.3},{playerId:'a',chips:3,amount:.3}];assert.equal(playerTotals(s,'a').profit,-.3);s.events.pop();assert.equal(totals(s).pot,.3);assert.equal(playerTotals(s,'a').profit,0);assert.equal(settlement(s).balanced,true);});

test('standings combine wins and losses across settled sessions with different stakes', () => {
  const friday = {...newSession(), closed:true,
    players:[{id:'a', name:'Keyur', final:400}, {id:'b', name:'Hemang', final:0}],
    events:[{playerId:'a', amount:100, chips:200}, {playerId:'b', amount:100, chips:200}]};
  const saturday = {...newSession(), closed:true, rate:0.75,
    players:[{id:'c', name:' keyur ', final:100}, {id:'d', name:'HEMANG', final:500}],
    events:[{playerId:'c', amount:150, chips:200}, {playerId:'d', amount:150, chips:200},
      {playerId:'d', amount:150, chips:200}]};
  const draft = {...newSession(), players:[{id:'e', name:'Keyur', final:0}],
    events:[{playerId:'e', amount:100, chips:200}]};
  const sessions = [{session:friday}, {session:saturday}, {session:draft}];
  assert.deepEqual(allTimeStandings(sessions), [
    {name:'Keyur', games:2, profit:25}, {name:'Hemang', games:2, profit:-25},
  ]);

  saturday.closed = false;
  assert.deepEqual(allTimeStandings(sessions), [
    {name:'Keyur', games:1, profit:100}, {name:'Hemang', games:1, profit:-100},
  ]);
  saturday.players[0].final = 0;
  saturday.players[1].final = 600;
  saturday.closed = true;
  assert.deepEqual(allTimeStandings(sessions), [
    {name:'Hemang', games:2, profit:50}, {name:'Keyur', games:2, profit:-50},
  ]);
});
