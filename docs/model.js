export const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
export const playerNameKey = name => name.trim().toLowerCase();

const defaults = {name:'Poker night', rate:0.5, tokens:200};
const presetNames = [
  'Keyur', 'Hemang', 'Aryan', 'Anand', 'Raghav', 'Riyan', 'Shishant',
  'het', 'Sagar', 'Animesh', 'Chirag', 'Adwat', 'Aditya',
];
const presetIds = new Map(presetNames.map(name => [playerNameKey(name), `preset-${playerNameKey(name)}`]));

export function initializeRoster(session) {
  if (session.closed || session.rosterInitialized) return session;
  const existingNames = new Set(session.players.map(player => playerNameKey(player.name)));
  const missingPlayers = presetNames.filter(name => !existingNames.has(playerNameKey(name)))
    .map(name => ({id:presetIds.get(playerNameKey(name)), name, final:null}));
  return {...session, players:[...session.players, ...missingPlayers], rosterInitialized:true};
}

export const newSession = () => initializeRoster({version:1, ...defaults, players:[], events:[], closed:false});

export function newLedger(session = newSession(), id = crypto.randomUUID()) {
  return {version:2, activeId:id, sessions:[{id, session}]};
}

export function activeSession(ledger) {
  return ledger.sessions.find(record => record.id === ledger.activeId).session;
}

export function hasSessionDetails(session) {
  return session.events.length > 0 || session.closed ||
    session.name !== defaults.name || session.rate !== defaults.rate || session.tokens !== defaults.tokens ||
    (session.rosterInitialized === true && session.players.length !== presetNames.length) ||
    session.players.some(player => player.final != null || presetIds.get(playerNameKey(player.name)) !== player.id);
}

export function startNewSession(ledger) {
  const next = newLedger();
  next.sessions.unshift(...ledger.sessions.filter(record => hasSessionDetails(record.session)));
  return next;
}

export function totals(state) {
  return {pot:round(state.events.reduce((n,e)=>n+e.amount,0)),chips:state.events.reduce((n,e)=>n+e.chips,0),buyins:state.events.length};
}
export function playerTotals(state,id) {
  const events=state.events.filter(e=>e.playerId===id);
  const invested=round(events.reduce((n,e)=>n+e.amount,0));
  const player=state.players.find(p=>p.id===id);
  return {buyins:events.length,invested,chips:events.reduce((n,e)=>n+e.chips,0),cashout:player.final===null?null:round(player.final*state.rate),profit:player.final===null?null:round(player.final*state.rate-invested)};
}
export function settlement(state) {
  const boughtIn = new Set(state.events.map(event => event.playerId));
  const players = state.players.filter(player => boughtIn.has(player.id) || player.final != null);
  const complete = players.length > 0 && players.every(({final}) => Number.isSafeInteger(final) && final >= 0);
  const counted = players.reduce((sum, {final}) => sum + (final ?? 0), 0);
  const difference = counted - totals(state).chips;
  let totalPositive = 0;
  let totalNegative = 0;
  for (const player of players) {
    if (player.final == null) continue;
    const {profit} = playerTotals(state, player.id);
    if (profit > 0) totalPositive += profit;
    if (profit < 0) totalNegative += profit;
  }
  return {complete, counted, difference, balanced:complete && difference === 0,
    totalPositive:round(totalPositive), totalNegative:round(totalNegative)};
}

export function allTimeStandings(sessions) {
  const players = new Map();
  for (const {session} of sessions) {
    if (!session.closed) continue;
    for (const player of session.players) {
      const {buyins, profit} = playerTotals(session, player.id);
      if (!buyins && !player.final) continue;
      const key = playerNameKey(player.name);
      const total = players.get(key) ?? {name:player.name, games:0, profit:0};
      total.games += 1;
      total.profit = round(total.profit + profit);
      players.set(key, total);
    }
  }
  return [...players.values()].sort((a, b) => b.profit - a.profit || a.name.localeCompare(b.name));
}
