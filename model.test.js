import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,totals,playerTotals,settlement} from './docs/model.js';

test('new sessions start with a 200-chip buy-in at ₹0.50 per chip', () => {
  const session = newSession();
  assert.equal(session.tokens, 200);
  assert.equal(session.rate, 0.5);
});

test('custom chip rate, rebuys, zero-chip loss and balanced settlement',()=>{const s=newSession();s.rate=2.5;s.tokens=200;s.players=[{id:'a',final:600},{id:'b',final:0}];s.events=[{playerId:'a',chips:200,amount:500},{playerId:'a',chips:200,amount:500},{playerId:'b',chips:200,amount:500}];assert.deepEqual(totals(s),{pot:1500,chips:600,buyins:3});assert.equal(playerTotals(s,'a').profit,500);assert.equal(playerTotals(s,'b').profit,-500);assert.equal(settlement(s).balanced,true);});
test('incomplete or mismatched final counts cannot settle',()=>{const s=newSession();s.players=[{id:'a',final:null}];s.events=[{playerId:'a',chips:100,amount:10}];assert.equal(settlement(s).complete,false);s.players[0].final=90;assert.equal(settlement(s).difference,-10);assert.equal(settlement(s).balanced,false);s.players[0].final=101;assert.equal(settlement(s).difference,1);});
test('rupee arithmetic rounds to paise and removing a buy-in updates totals',()=>{const s=newSession();s.rate=.1;s.players=[{id:'a',final:3}];s.events=[{playerId:'a',chips:3,amount:.3},{playerId:'a',chips:3,amount:.3}];assert.equal(playerTotals(s,'a').profit,-.3);s.events.pop();assert.equal(totals(s).pot,.3);assert.equal(playerTotals(s,'a').profit,0);assert.equal(settlement(s).balanced,true);});
