/* poidh Wrapped 2026 — free, read-only year in review. Built for poidh bounty #1592. */
(() => {
'use strict';

// ---------- config ----------
const REPO_URL = 'https://github.com/Kneba/poidh-wrapped-2026';
const BOUNTY_URL = 'https://poidh.xyz/base/bounty/1592';
const CHAINS = { 1: 'mainnet', 42161: 'arbitrum', 8453: 'base' };
const CHAIN_LABEL = { mainnet: 'Ethereum', arbitrum: 'Arbitrum', base: 'Base' };
const CHAIN_COLOR = { base: '#2f6bff', arbitrum: '#1aa3c4', mainnet: '#7b7f9b' };
const Y0 = Date.UTC(2026, 0, 1) / 1000, Y1 = Date.UTC(2027, 0, 1) / 1000;
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS_FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const app = document.getElementById('app');
const cache = new Map();
let SNAP = null;

// ---------- utils ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = (a) => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
const isAddr = (s) => /^0x[0-9a-fA-F]{40}$/.test(s);
const fmtInt = (n) => Number(n).toLocaleString('en-US');
function fmtEth(wei, maxDp = 4) {
  wei = BigInt(wei || 0);
  if (wei === 0n) return '0';
  const neg = wei < 0n; if (neg) wei = -wei;
  const whole = wei / 10n ** 18n;
  let frac = (wei % 10n ** 18n).toString().padStart(18, '0');
  if (whole === 0n) {
    // show up to 2 significant digits for tiny amounts, at least 4 dp
    const first = frac.search(/[1-9]/);
    const dp = Math.min(18, Math.max(maxDp, first + 3));
    frac = frac.slice(0, dp);
  } else {
    frac = frac.slice(0, maxDp);
    if (maxDp === 4 && frac.endsWith('0')) { const f5 = (wei % 10n ** 18n).toString().padStart(18, '0').slice(0, 5); if (!f5.endsWith('0')) frac = f5; }
  }
  frac = frac.replace(/0+$/, '');
  return (neg ? '-' : '') + whole.toLocaleString('en-US') + (frac ? '.' + frac : '');
}
const ethNum = (wei) => Number(BigInt(wei || 0)) / 1e18;
const fmtDate = (ts) => { const d = new Date(Number(ts) * 1000); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; };
const monthOf = (ts) => new Date(Number(ts) * 1000).getUTCMonth();
const in2026 = (ts) => { const t = Number(ts); return t >= Y0 && t < Y1; };
const plural = (n, one, many) => `${fmtInt(n)} ${n === 1 ? one : (many || one + 's')}`;
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2200); }
const bountyLink = (chain, id) => `https://poidh.xyz/${chain}/bounty/${id}`;
const claimLink = (chain, bid, cid) => `https://poidh.xyz/${chain}/bounty/${bid}?claim=${cid}`;

async function fetchJSON(url, tries = 3) {
  if (cache.has(url)) return cache.get(url);
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json' } });
      if (r.status === 404 || r.status === 400) { const e = new Error('not found'); e.code = r.status; throw e; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      cache.set(url, j);
      return j;
    } catch (e) {
      if (e.code) throw e;
      lastErr = e;
      await new Promise((res) => setTimeout(res, 500 * (i + 1) * (i + 1)));
    }
  }
  throw lastErr;
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (k < items.length) { const i = k++; out[i] = await fn(items[i], i); }
  }));
  return out;
}
async function loadSnapshot() {
  if (SNAP) return SNAP;
  try { SNAP = await fetchJSON('data/poidh-2026.json'); } catch (e) { SNAP = null; }
  return SNAP;
}

// ---------- ENS via Ethereum RPC (fallback when public resolver APIs fail) ----------
const RC = [0x00000001n,0x00008082n,0x800000000000808an,0x8000000080008000n,0x0000808bn,0x80000001n,0x8000000080008081n,0x8000000000008009n,0x0000008an,0x00000088n,0x80008009n,0x8000000an,0x8000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,0x8000000000008002n,0x8000000000000080n,0x0000800an,0x800000008000000an,0x8000000080008081n,0x8000000000008080n,0x80000001n,0x8000000080008008n];
const ROT = [[0,36,3,41,18],[1,44,10,45,2],[62,6,43,15,61],[28,55,25,21,56],[27,20,39,8,14]];
const M64 = (1n << 64n) - 1n;
const rotl = (x, n) => n === 0 ? x : (((x << BigInt(n)) | (x >> BigInt(64 - n))) & M64);
function keccakF(s) {
  for (let round = 0; round < 24; round++) {
    const C = new Array(5), D = new Array(5);
    for (let x = 0; x < 5; x++) C[x] = s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20];
    for (let x = 0; x < 5; x++) D[x] = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1);
    for (let i = 0; i < 25; i++) s[i] ^= D[i % 5];
    const B = new Array(25);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(s[x + 5 * y], ROT[x][y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) s[x + 5 * y] = B[x + 5 * y] ^ ((~B[(x + 1) % 5 + 5 * y]) & M64 & B[(x + 2) % 5 + 5 * y]);
    s[0] ^= RC[round];
  }
}
function keccak256(bytes) {
  const rate = 136;
  const s = new Array(25).fill(0n);
  const msg = new Uint8Array(bytes);
  const padLen = rate - (msg.length % rate);
  const p = new Uint8Array(msg.length + padLen); p.set(msg); p[msg.length] ^= 0x01; p[p.length - 1] ^= 0x80;
  for (let off = 0; off < p.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) { let lane = 0n; for (let b = 7; b >= 0; b--) lane = (lane << 8n) | BigInt(p[off + i * 8 + b]); s[i] ^= lane; }
    keccakF(s);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i++) { let lane = s[i]; for (let b = 0; b < 8; b++) { out[i * 8 + b] = Number(lane & 0xffn); lane >>= 8n; } }
  return out;
}
const toHex = (u) => [...u].map((b) => b.toString(16).padStart(2, '0')).join('');
function concatBytes(...arrs) { const n = arrs.reduce((a, b) => a + b.length, 0); const o = new Uint8Array(n); let k = 0; for (const a of arrs) { o.set(a, k); k += a.length; } return o; }
function namehash(name) {
  let node = new Uint8Array(32);
  if (name) { const labels = name.toLowerCase().split('.'); for (let i = labels.length - 1; i >= 0; i--) node = keccak256(concatBytes(node, keccak256(new TextEncoder().encode(labels[i])))); }
  return node;
}
async function resolveEnsOnchain(name) {
  const rpcs = ['https://ethereum-rpc.publicnode.com', 'https://cloudflare-eth.com'];
  const call = async (to, data) => {
    let last;
    for (const url of rpcs) {
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data }, 'latest'] }) });
        const j = await r.json();
        if (j.error) throw new Error(j.error.message);
        return j.result;
      } catch (e) { last = e; }
    }
    throw last;
  };
  const node = toHex(namehash(name));
  const res = await call('0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e', '0x0178b8bf' + node);
  const resolver = '0x' + res.slice(26);
  if (/^0x0+$/.test(resolver)) return null;
  try {
    const a = await call(resolver, '0x3b3b57de' + node); // addr(bytes32)
    const addr = '0x' + a.slice(26, 66);
    if (!/^0x0+$/.test(addr)) return addr.toLowerCase();
  } catch (e) { /* resolver may only implement the multicoin getter */ }
  try {
    const a = await call(resolver, '0xf1cb7e06' + node + (60).toString(16).padStart(64, '0')); // addr(bytes32,uint256)
    const off = parseInt(a.slice(2, 66), 16) * 2;
    const len = parseInt(a.slice(2 + off, 2 + off + 64), 16);
    if (len === 20) return ('0x' + a.slice(2 + off + 64, 2 + off + 64 + 40)).toLowerCase();
  } catch (e) { /* ignore */ }
  return null;
}

// ---------- identity ----------
async function resolveInput(raw) {
  const q = String(raw || '').trim().replace(/^@/, '');
  if (!q) throw Object.assign(new Error('empty'), { user: 'Type a wallet address or an ENS name first.' });
  if (isAddr(q)) return { address: q.toLowerCase(), input: q };
  if (/^0x/i.test(q)) throw Object.assign(new Error('bad'), { user: `“${q}” is not a valid wallet address. Addresses start with 0x and have 40 hex characters.` });
  if (/\./.test(q)) {
    const name = q.toLowerCase();
    const tries = [
      async () => { const j = await fetchJSON(`https://api.ensideas.com/ens/resolve/${encodeURIComponent(name)}`, 2); return j && j.address && isAddr(j.address) ? { address: j.address.toLowerCase(), avatar: j.avatar, ens: j.displayName || name } : null; },
      async () => { const r = await fetch(`https://ensdata.net/${encodeURIComponent(name)}`); if (!r.ok) return null; const j = await r.json(); return j && j.address && isAddr(j.address) ? { address: j.address.toLowerCase(), avatar: j.avatar, ens: name } : null; },
    ];
    for (const t of tries) {
      try { const r = await t(); if (r) return { ...r, input: q }; } catch (e) { /* try next resolver */ }
    }
    try { const a = await resolveEnsOnchain(name); if (a && isAddr(a)) return { address: a, ens: name, input: q }; } catch (e) { /* fall through */ }
    throw Object.assign(new Error('ens'), { user: `Could not resolve the ENS name “${q}”. Check the spelling, or paste the 0x address instead.` });
  }
  throw Object.assign(new Error('bad'), { user: `“${q}” doesn’t look like a wallet address or an ENS name. Try 0x… or name.eth.` });
}

// ---------- media ----------
const mediaCache = new Map();
function ipfsToHttp(u) {
  if (!u) return '';
  if (u.startsWith('ipfs://')) return 'https://beige-impossible-dragon-883.mypinata.cloud/ipfs/' + u.slice(7).replace(/^ipfs\//, '');
  return u;
}
async function resolveMedia(uri) {
  if (!uri || typeof uri !== 'string') return null;
  if (mediaCache.has(uri)) return mediaCache.get(uri);
  const p = (async () => {
    const url = ipfsToHttp(uri.trim());
    if (!/^https?:\/\//.test(url)) return null;
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 12000);
      const r = await fetch(url, { signal: ctl.signal }); clearTimeout(to);
      if (!r.ok) return null;
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      if (ct.startsWith('image/')) return { type: ct.includes('gif') ? 'image' : 'image', url };
      if (ct.startsWith('video/')) return { type: 'video', url };
      if (ct.includes('json') || ct.startsWith('text/')) {
        const txt = await r.text();
        try {
          const j = JSON.parse(txt);
          const img = ipfsToHttp(j.image || j.image_url || (j.properties && j.properties.image));
          const anim = ipfsToHttp(j.animation_url || '');
          if (img && /^https?:/.test(img)) return { type: 'image', url: img, anim: anim || null };
          if (anim && /^https?:/.test(anim)) return { type: 'video', url: anim };
        } catch (e) { return null; }
      }
      return null;
    } catch (e) { return null; }
  })();
  mediaCache.set(uri, p);
  return p;
}
function loadImage(url, timeout = 12000) {
  return new Promise((res) => {
    if (!url) return res(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const to = setTimeout(() => { img.src = ''; res(null); }, timeout);
    img.onload = () => { clearTimeout(to); res(img); };
    img.onerror = () => { clearTimeout(to); res(null); };
    img.src = url;
  });
}
async function videoPoster(url) {
  return new Promise((res) => {
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous'; v.muted = true; v.playsInline = true; v.preload = 'auto';
    const done = (x) => { clearTimeout(to); res(x); };
    const to = setTimeout(() => done(null), 12000);
    v.onloadeddata = () => { try { v.currentTime = Math.min(0.5, (v.duration || 1) / 3); } catch (e) { done(null); } };
    v.onseeked = () => {
      try { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); c.toDataURL(); done(c); }
      catch (e) { done(null); }
    };
    v.onerror = () => done(null);
    v.src = url;
  });
}
// returns an image-like object drawable on canvas, or null
async function drawableProof(media) {
  if (!media) return null;
  if (media.type === 'image') {
    const img = await loadImage(media.url);
    if (img) return img;
    if (media.anim) return videoPoster(media.anim);
    return null;
  }
  return videoPoster(media.url);
}

// ---------- data + counting ----------
async function buildWrap(identity, onProgress = () => {}) {
  const address = identity.address;
  onProgress(0.05, 'Reading poidh account data…');
  let acct;
  try { acct = await fetchJSON(`https://poidh.xyz/account/${address}/data`); }
  catch (e) { throw Object.assign(new Error('acct'), { user: 'poidh.xyz did not answer for this wallet. Please try again in a moment.' }); }

  const okChain = (cid) => CHAINS[cid] !== undefined;
  const rawB = (acct.bounties || []).filter((b) => okChain(b.chainId) && b.currency === 'eth' && in2026(b.createdAt));
  const rawC = (acct.claims || []).filter((c) => okChain(c.chainId) && in2026(c.createdAt) && (!c.bounty || c.bounty.currency === 'eth' || !c.bounty.currency));

  const bounties = rawB.map((b) => {
    const rel = b.relationship || {};
    const canceled = b.status === 'canceled' || !!b.isCanceled;
    return {
      id: b.bountyId, chainId: b.chainId, chain: CHAINS[b.chainId], title: b.title || 'Untitled bounty',
      createdAt: Number(b.createdAt), status: canceled ? 'canceled' : b.status, canceled,
      created: !!rel.createdByProfile, funded: !!rel.fundedByProfile,
      contrib: BigInt(rel.contributionAmount || '0'), pot: BigInt(b.amount || '0'),
      multi: !!b.isMultiplayer, url: bountyLink(CHAINS[b.chainId], b.bountyId),
    };
  }).sort((a, b) => b.createdAt - a.createdAt);

  const claims = rawC.map((c) => {
    const b = c.bounty || {};
    const chain = CHAINS[c.chainId];
    return {
      id: c.claimId, chainId: c.chainId, chain, title: c.title || 'Untitled claim',
      createdAt: Number(c.createdAt), won: !!c.isAccepted || c.claimStatus === 'won',
      status: c.claimStatus || (c.isAccepted ? 'won' : 'pending'),
      bountyId: b.bountyId, bountyTitle: b.title || '', bountyStatus: b.status, bountyMulti: !!b.isMultiplayer,
      proofUri: c.proofUri, earned: 0n,
      url: b.bountyId != null ? claimLink(chain, b.bountyId, c.claimId) : `https://poidh.xyz/account/${address}`,
      bountyUrl: b.bountyId != null ? bountyLink(chain, b.bountyId) : null,
    };
  }).sort((a, b) => b.createdAt - a.createdAt);

  // ETH earned: full pot of each bounty this wallet won (bounty JSON amount, in wei)
  const wins = claims.filter((c) => c.won && c.bountyId != null);
  let done = 0;
  await pool(wins, 4, async (c) => {
    try {
      const bd = await fetchJSON(`https://poidh.xyz/${c.chain}/bounty/${c.bountyId}/data`);
      c.earned = BigInt(bd.amount || '0');
      c.potUsd = bd.priceUsd;
    } catch (e) { c.earnedMissing = true; }
    done++; onProgress(0.1 + 0.6 * (done / Math.max(1, wins.length)), `Checking winning bounties… ${done}/${wins.length}`);
  });

  // proof media (for highlight + thumbnails)
  onProgress(0.75, 'Developing proof pics…');
  await pool(claims.slice(0, 60), 6, async (c) => { c.media = await resolveMedia(c.proofUri); });

  const created = bounties.filter((b) => b.created);
  const funded = bounties.filter((b) => b.funded);
  const contributed = funded.reduce((s, b) => s + (b.canceled ? 0n : b.contrib), 0n);
  const refunded = funded.reduce((s, b) => s + (b.canceled ? b.contrib : 0n), 0n);
  const won = claims.filter((c) => c.won);
  const earned = won.reduce((s, c) => s + c.earned, 0n);

  // months
  const months = Array.from({ length: 12 }, () => ({ bounties: 0, claims: 0 }));
  bounties.forEach((b) => months[monthOf(b.createdAt)].bounties++);
  claims.forEach((c) => months[monthOf(c.createdAt)].claims++);
  let busiest = -1, best = 0;
  months.forEach((m, i) => { const t = m.bounties + m.claims; if (t > best) { best = t; busiest = i; } });

  // chains
  const chains = {};
  for (const k of ['base', 'arbitrum', 'mainnet']) chains[k] = { bounties: 0, claims: 0, won: 0 };
  bounties.forEach((b) => chains[b.chain].bounties++);
  claims.forEach((c) => { chains[c.chain].claims++; if (c.won) chains[c.chain].won++; });
  const favChain = Object.entries(chains).sort((a, b) => (b[1].bounties + b[1].claims) - (a[1].bounties + a[1].claims))[0];

  // kind of bounty: open (multiplayer) vs solo, across bounties touched and bounties claimed on
  let open = 0, solo = 0;
  bounties.forEach((b) => (b.multi ? open++ : solo++));
  claims.forEach((c) => (c.bountyMulti ? open++ : solo++));

  // longest winning streak across claims in time order
  let streak = 0, cur = 0;
  [...claims].sort((a, b) => a.createdAt - b.createdAt).forEach((c) => { if (c.won) { cur++; streak = Math.max(streak, cur); } else cur = 0; });

  const decided = claims.filter((c) => c.status === 'won' || c.status === 'not_selected').length;
  const winRate = claims.length ? won.length / claims.length : 0;

  // biggest win
  const biggestWin = won.slice().sort((a, b) => (b.earned > a.earned ? 1 : b.earned < a.earned ? -1 : 0))[0] || null;
  // biggest bounty posted/funded
  const biggestPosted = funded.concat(created).sort((a, b) => (b.pot > a.pot ? 1 : -1))[0] || null;

  const first = [...bounties.map((b) => b.createdAt), ...claims.map((c) => c.createdAt)].sort((a, b) => a - b)[0] || null;
  const last = [...bounties.map((b) => b.createdAt), ...claims.map((c) => c.createdAt)].sort((a, b) => b - a)[0] || null;
  const activeMonths = months.filter((m) => m.bounties + m.claims > 0).length;

  const total = bounties.length + claims.length;
  const prof = acct.profile || {};
  const wrap = {
    address, identity, profile: prof,
    name: identity.ens || prof.name || (prof.farcasterHandle ? prof.farcasterHandle : null) || (prof.twitterHandle ? '@' + prof.twitterHandle : null) || short(address),
    pfp: prof.pfpUrl || identity.avatar || null,
    bounties, claims, created, funded, won,
    n: { created: created.length, funded: funded.length, claims: claims.length, won: won.length, contributed, refunded, earned },
    months, busiest, busiestCount: best, chains, favChain: favChain && (favChain[1].bounties + favChain[1].claims) ? favChain[0] : null,
    open, solo, streak, decided, winRate, biggestWin, biggestPosted, first, last, activeMonths, total,
    nfts: (acct.nfts || []).length,
  };
  wrap.persona = persona(wrap);
  onProgress(0.85, 'Ranking against poidh…');
  wrap.ranks = await ranks(wrap);
  onProgress(0.92, 'Picking your highlight…');
  wrap.highlight = await pickHighlight(wrap);
  onProgress(1, 'Done');
  return wrap;
}

function persona(w) {
  const n = w.n;
  if (w.total === 0) return { title: 'A Quiet Year', line: 'No poidh bounties or claims in 2026 yet. Every proof starts with one pic.' };
  if (n.won >= 3 && w.winRate >= 0.25) return { title: 'The Proof Machine', line: `${plural(n.won, 'win')} from ${plural(n.claims, 'claim')}. When you show up with pics, you tend to win.` };
  if (n.created >= 3 && n.created >= n.claims) return { title: 'The Bounty Host', line: `You posted ${plural(n.created, 'bounty', 'bounties')} in 2026 and put ${fmtEth(n.contributed)} ETH up for others to chase.` };
  if (n.funded > n.created && n.funded >= 2) return { title: 'The Patron', line: `You chipped in on ${plural(n.funded, 'bounty', 'bounties')}, helping other people’s bounties grow.` };
  if (n.won >= 1) return { title: 'The Proof Winner', line: `${plural(n.won, 'winning claim')} and ${fmtEth(n.earned)} ETH earned in 2026. Pics provided.` };
  if (n.claims >= 10) return { title: 'The Relentless Claimer', line: `${plural(n.claims, 'claim')} submitted in 2026. You kept showing up with proof.` };
  if (n.claims >= 1) return { title: 'The Proof Hunter', line: `${plural(n.claims, 'claim')} sent in 2026. The next win could be one pic away.` };
  if (n.funded >= 1) return { title: 'The Backer', line: `You funded ${plural(n.funded, 'bounty', 'bounties')} in 2026.` };
  return { title: 'The Curious One', line: 'A small but real footprint on poidh in 2026.' };
}

async function ranks(w) {
  const s = await loadSnapshot();
  if (!s || !s.wallets) return null;
  const rows = Object.entries(s.wallets);
  const N = rows.length;
  const me = w.address;
  const pct = (idx, mine, higherBetter = true) => {
    // share of wallets strictly below this wallet on the metric
    let below = 0, equal = 0;
    for (const [a, v] of rows) {
      const x = idx === 3 ? BigInt(v[3]) : v[idx];
      if (x < mine) below++; else if (x === mine) equal++;
    }
    return { below, equal, N, top: Math.max(1, Math.round(((N - below - equal + 1) / N) * 100)) };
  };
  const out = { N, snapshotAt: s.global && s.global.snapshotAt };
  if (w.n.claims > 0) out.claims = pct(1, w.n.claims);
  if (w.n.won > 0) out.won = pct(2, w.n.won);
  if (w.n.earned > 0n) out.earned = pct(3, w.n.earned);
  if (w.n.created > 0) out.created = pct(0, w.n.created);
  return out;
}

async function pickHighlight(w) {
  const order = [...w.won.sort((a, b) => (b.earned > a.earned ? 1 : -1)), ...w.claims.filter((c) => !c.won)];
  for (const c of order) {
    const media = c.media !== undefined ? c.media : await resolveMedia(c.proofUri);
    if (!media) continue;
    const img = await drawableProof(media);
    if (img || media.type === 'video') return { claim: c, media, img };
  }
  return null;
}

// ---------- routing ----------
function parseRoute() {
  const h = location.hash.replace(/^#/, '');
  const qs = new URLSearchParams(location.search);
  if (h.startsWith('/')) {
    const [path, query] = h.split('?');
    return { path, params: new URLSearchParams(query || '') };
  }
  if (qs.get('addr') || qs.get('a')) {
    const p = new URLSearchParams();
    if (qs.get('addr')) p.set('a', qs.get('addr'));
    if (qs.get('a')) p.set('a', qs.get('a'));
    if (qs.get('b')) { p.set('b', qs.get('b')); return { path: '/compare', params: p }; }
    return { path: '/w', params: p };
  }
  return { path: '/', params: new URLSearchParams() };
}
const wrapUrl = (a) => `${location.origin}${location.pathname}#/w?a=${encodeURIComponent(a)}`;
let renderSeq = 0;
async function route() {
  const seq = ++renderSeq;
  const r = parseRoute();
  window.scrollTo({ top: 0 });
  try {
    if (r.path === '/w') await renderWrap(r.params.get('a') || '', seq);
    else if (r.path === '/compare') await renderCompare(r.params.get('a') || '', r.params.get('b') || '', seq);
    else if (r.path === '/global') await renderGlobal(seq);
    else if (r.path === '/method') renderMethod();
    else renderHome();
  } catch (e) {
    console.error(e);
    renderError(e.user || 'Something went wrong while loading this page.');
  }
  applyRepoLinks();
}
window.addEventListener('hashchange', route);

function applyRepoLinks() {
  document.querySelectorAll('[data-repo]').forEach((a) => {
    if (REPO_URL) { a.href = REPO_URL; a.target = '_blank'; a.rel = 'noopener'; a.hidden = false; }
    else if (a.closest('footer')) { a.hidden = true; }
    else { a.href = '#/method'; }
  });
}

function searchForm(id, value = '', label = 'Wrap my 2026') {
  return `<form class="search" data-search="${id}" role="search">
    <input name="q" value="${esc(value)}" placeholder="0x… or name.eth" aria-label="Wallet address or ENS name" autocomplete="off" autocapitalize="off" spellcheck="false">
    <button type="submit">${label}</button></form>`;
}
function bindSearch(root = document) {
  root.querySelectorAll('form[data-search]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = f.querySelector('input').value.trim();
    if (!q) { f.querySelector('input').focus(); return; }
    location.hash = '#/w?a=' + encodeURIComponent(q);
  }));
  root.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', () => { location.hash = '#/w?a=' + encodeURIComponent(b.dataset.try); }));
}

// ---------- home ----------
async function renderHome() {
  document.title = 'poidh Wrapped 2026 · Your year in proofs';
  const s = await loadSnapshot();
  const g = s && s.global;
  const pol = (cls, num, label, cap) => `<div class="polaroid ${cls}"><div class="tape"></div><div class="ph"><div class="big-num">${num}</div><div class="lbl">${label}</div></div><div class="cap"><span>${cap}</span><span>2026</span></div></div>`;
  app.innerHTML = `
  <section class="hero">
    <div>
      <span class="kicker">Ethereum · Arbitrum · Base</span>
      <h1>Your 2026<br>on <span class="red">poidh</span>,<br><span class="yr">developed.</span></h1>
      <p class="lead">Type any wallet or ENS name. Get a year in review of the bounties you posted and funded, the claims you submitted and won, and the ETH you put in and earned, as story slides and a card made to share.</p>
      ${searchForm('home')}
      <div class="chips"><span>Try:</span>
        <button class="chip" data-try="0x4123282cf01ff00d31ce2834863dd266a2fe6806">bounty host</button>
        <button class="chip" data-try="predaking.eth">predaking.eth</button>
        <button class="chip" data-try="0x000000000000000000000000000000000000dEaD">a quiet year</button>
        <a class="chip" href="#/compare" style="text-decoration:none">compare two wallets</a>
      </div>
      <div class="trust"><span>Read-only</span><span>No wallet connection</span><span>Nothing to sign</span><span>Live poidh data</span></div>
    </div>
    <div class="stack" aria-hidden="true">
      ${pol('p1', g ? fmtInt(g.claims) : '·', 'claims submitted on poidh', 'all of poidh')}
      ${pol('p2', g ? fmtEth(g.potWei, 2) : '·', 'ETH put up in bounties', 'all of poidh')}
      ${pol('p3', g ? fmtInt(g.bounties) : '·', 'bounties posted in 2026', 'all of poidh')}
    </div>
  </section>
  <section class="section">
    <div class="steps">
      <div class="step"><div class="n">STEP 1</div><h3>Drop in a wallet</h3><p>A 0x address or an ENS name. That’s the whole roll: no sign-up, no connection, no signature.</p></div>
      <div class="step"><div class="n">STEP 2</div><h3>We develop it</h3><p>Bounties, claims, wins, ETH and proof pics from Ethereum, Arbitrum and Base, counted from poidh’s public data for 2026 only.</p></div>
      <div class="step"><div class="n">STEP 3</div><h3>Share your wrap</h3><p>Download your card for X, Farcaster or Stories. Every bounty and claim links back to its receipt on poidh.xyz.</p></div>
    </div>
  </section>
  <section class="section">
    <h2>How the numbers are counted</h2>
    <p class="sub">Short version: live from poidh’s public JSON, 2026 only, three chains. <a href="#/method" style="color:#fff">Read the full method →</a></p>
  </section>`;
  bindSearch(app);
}

function renderLoading(label) {
  app.innerHTML = `<div class="status"><div class="spinner"></div><h2>Developing your 2026…</h2><p id="loadMsg">${esc(label || 'Looking up wallet…')}</p><div class="bar"><i id="loadBar"></i></div><p class="mono" style="font-size:13px" id="loadSub"></p></div>`;
}
function progress(p, msg) {
  const b = document.getElementById('loadBar'); const m = document.getElementById('loadMsg');
  if (b) b.style.width = Math.round(p * 100) + '%';
  if (m && msg) m.textContent = msg;
}
function renderError(msg) {
  app.innerHTML = `<div class="status"><h2>Hmm, that didn’t develop.</h2><p>${esc(msg)}</p><div style="margin-top:18px">${searchForm('err')}</div><p style="margin-top:16px"><a href="#/">← Back to start</a></p></div>`;
  bindSearch(app);
}

// ---------- wrap view ----------
const wraps = new Map();
async function getWrap(input, onProgress) {
  const id = await resolveInput(input);
  if (wraps.has(id.address)) { const w = wraps.get(id.address); if (id.ens && !w.identity.ens) w.identity.ens = id.ens; return w; }
  const w = await buildWrap(id, onProgress);
  wraps.set(id.address, w);
  return w;
}

async function renderWrap(input, seq) {
  if (!input) { location.hash = '#/'; return; }
  renderLoading('Looking up ' + input + '…');
  const w = await getWrap(input, progress);
  if (seq !== renderSeq) return;
  document.title = `${w.name} · poidh Wrapped 2026`;
  if (w.total === 0) { renderQuiet(w); return; }
  app.innerHTML = `
    ${headHTML(w)}
    ${storyHTML(w)}
    ${dashHTML(w)}
    ${listsHTML(w)}
    ${shareHTML(w)}`;
  bindSearch(app);
  setupStory(w);
  setupLists(w);
  setupShare(w);
}

function avatarHTML(w) {
  const initial = esc((w.name || '?').replace(/^@/, '').slice(0, 2).toUpperCase());
  return `<div class="avatar">${w.pfp ? `<img src="${esc(w.pfp)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span style="${w.pfp ? 'display:none' : ''}">${initial}</span></div>`;
}
function headHTML(w) {
  return `<div class="wrap-head">
    <div class="who">${avatarHTML(w)}
      <div><h1>${esc(w.name)}</h1>
        <div class="addr"><a href="https://poidh.xyz/account/${w.address}" target="_blank" rel="noopener">${short(w.address)} ↗</a><span class="tag">poidh Wrapped 2026</span></div></div>
    </div>
    <div class="actions">
      <a class="btn ghost sm" href="#/compare?a=${w.address}">Compare</a>
      <a class="btn sm" href="#share">Share card ↓</a>
      <a class="btn ghost sm" href="#/">New wallet</a>
    </div></div>`;
}

function statusBadge(s) {
  const map = { won: 'won', pending: 'pending', not_selected: 'not selected', bounty_canceled: 'bounty canceled', canceled: 'canceled', completed: 'completed', in_progress: 'open' };
  return `<span class="badge ${esc(s)}">${esc(map[s] || s || '')}</span>`;
}
const chainBadge = (c) => `<span class="badge ${c}">${CHAIN_LABEL[c]}</span>`;

// ---------- story ----------
function storyHTML(w) {
  const slides = buildSlides(w);
  return `<section class="story" aria-roledescription="carousel" aria-label="Your 2026 story">
    <div class="progress" id="storyProg">${slides.map(() => '<i><b></b></i>').join('')}</div>
    <div class="slides" id="slides">${slides.map((s, i) => `<div class="slide ${s.cls}${i === 0 ? ' on' : ''}" data-i="${i}" role="group" aria-label="Slide ${i + 1} of ${slides.length}">${s.html}</div>`).join('')}</div>
    <button class="nav-zone prev" id="prevZone" aria-label="Previous slide"></button>
    <button class="nav-zone next" id="nextZone" aria-label="Next slide"></button>
    <div class="story-ctl">
      <div class="grp"><button class="sbtn" id="prevBtn">‹ Back</button><button class="sbtn" id="playBtn">❚❚ Pause</button><button class="sbtn" id="nextBtn">Next ›</button></div>
      <div class="grp"><span class="slide-foot" id="slideCount"></span><button class="sbtn" id="skipBtn">Skip to stats ↓</button></div>
    </div>
  </section>`;
}

function buildSlides(w) {
  const n = w.n;
  const S = [];
  const acts = [];
  if (n.created) acts.push(plural(n.created, 'bounty', 'bounties') + ' posted');
  if (n.claims) acts.push(plural(n.claims, 'claim') + ' submitted');
  S.push({ cls: 's-blue', html: `<div class="eyebrow">poidh Wrapped 2026</div><h2 style="font-size:clamp(40px,6.5vw,84px)">${esc(w.name)},<br>this was your year<br>in <span style="color:#ffd9da">proofs.</span></h2><p>${acts.length ? 'You had ' + acts.join(' and ') + ' on poidh in 2026.' : 'You backed bounties on poidh in 2026.'} Let’s develop the roll.</p>` });

  if (n.created || n.funded) {
    S.push({ cls: 's-cream', html: `<div class="eyebrow">Bounties</div><div class="mega" style="color:var(--red)">${fmtInt(n.created)}</div>
      <h2 style="margin-top:10px">${n.created === 1 ? 'bounty posted' : 'bounties posted'}</h2>
      <p>${n.contributed > 0n ? `You funded ${plural(n.funded, 'bounty', 'bounties')} and put in <b>${fmtEth(n.contributed)} ETH</b>.` : `You funded ${plural(n.funded, 'bounty', 'bounties')}.`}${n.refunded > 0n ? ` ${fmtEth(n.refunded)} ETH you put in went to ${n.funded === 1 ? 'a bounty' : 'bounties'} later canceled, so it was refunded.` : ''}</p>
      ${w.biggestPosted ? `<div class="chips-row"><span class="pchip">Biggest pot: ${esc(trim(w.biggestPosted.title, 60))} · ${fmtEth(w.biggestPosted.pot)} ETH</span></div>` : ''}` });
  }
  if (n.claims) {
    S.push({ cls: 's-red', html: `<div class="eyebrow">Claims</div><div class="mega">${fmtInt(n.claims)}</div>
      <h2 style="margin-top:10px">${n.claims === 1 ? 'claim submitted' : 'claims submitted'}</h2>
      <p>${n.won ? `<b>${fmtInt(n.won)}</b> of them won${w.decided ? `, a ${Math.round(w.winRate * 100)}% hit rate across all your claims` : ''}.` : 'No wins yet this year, but every claim is a proof on the record.'}${w.streak >= 2 ? ` Your longest winning streak: <b>${w.streak}</b> in a row.` : ''}</p>` });
  }
  S.push({ cls: 's-navy', html: `<div class="eyebrow">ETH</div><h2>The money shot</h2>
    <div class="duo"><div class="box"><div class="v">${fmtEth(n.contributed)} <small>ETH</small></div><div class="k">put into bounties</div></div>
    <div class="box"><div class="v" style="color:#ffd641">${fmtEth(n.earned)} <small>ETH</small></div><div class="k">earned from wins</div></div></div>
    ${w.biggestWin ? `<div class="chips-row"><span class="pchip">Biggest win: ${esc(trim(w.biggestWin.bountyTitle || w.biggestWin.title, 60))} · ${fmtEth(w.biggestWin.earned)} ETH</span></div>` : ''}` });

  if (w.busiest >= 0) {
    const max = Math.max(...w.months.map((m) => m.bounties + m.claims), 1);
    S.push({ cls: 's-cream', html: `<div class="eyebrow">Timing</div><h2>Your busiest month<br>was <span style="color:var(--red)">${MONTHS_FULL[w.busiest]}</span></h2>
      <p>${plural(w.busiestCount, 'action')} that month. You were active in ${plural(w.activeMonths, 'month')} of 2026.</p>
      <div class="bars">${w.months.map((m, i) => { const t = m.bounties + m.claims; return `<div class="b${i === w.busiest ? ' hot' : ''}"><small>${t || ''}</small><i style="height:${Math.round((t / max) * 100)}%"></i><span>${MONTHS[i]}</span></div>`; }).join('')}</div>` });
  }
  if (w.highlight) {
    const h = w.highlight; const c = h.claim;
    const mediaTag = h.img ? `<img src="${h.img instanceof HTMLCanvasElement ? h.img.toDataURL() : esc(h.img.src)}" alt="Proof image">` : `<div class="lbl">Video proof<br>(preview unavailable)</div>`;
    S.push({ cls: 's-blue', html: `<div class="proof-row"><div class="polaroid"><div class="tape"></div><div class="ph">${mediaTag}</div><div class="cap"><span>${c.won ? 'Winning proof' : 'Your proof'}</span><span>${fmtDate(c.createdAt)}</span></div></div>
      <div class="txt"><div class="eyebrow">Highlight</div><h2>${c.won ? 'Your best winning proof' : 'A proof from your year'}</h2><p><b>${esc(trim(c.title, 90))}</b><br>for “${esc(trim(c.bountyTitle, 90))}” on ${CHAIN_LABEL[c.chain]}.</p>
      <div class="chips-row"><a class="pchip" style="color:#fff" href="${c.url}" target="_blank" rel="noopener">See the claim on poidh ↗</a></div></div></div>` });
  }
  const rk = w.ranks || {};
  const chips = [];
  if (w.favChain) chips.push(`Home chain: ${CHAIN_LABEL[w.favChain]}`);
  if (w.open + w.solo) chips.push(w.open >= w.solo ? 'Mostly open bounties' : 'Mostly solo bounties');
  if (rk.claims) chips.push(`Top ${rk.claims.top}% by claims`);
  if (rk.won) chips.push(`Top ${rk.won.top}% by wins`);
  if (rk.created) chips.push(`Top ${rk.created.top}% by bounties posted`);
  S.push({ cls: 's-yellow', html: `<div class="eyebrow">Your 2026 poidh persona</div><h2 style="font-size:clamp(40px,7vw,92px)"><span class="persona">${esc(w.persona.title)}</span></h2><p>${esc(w.persona.line)}</p><div class="chips-row">${chips.map((c) => `<span class="pchip">${esc(c)}</span>`).join('')}</div>` });
  S.push({ cls: 's-red', html: `<div class="eyebrow">That’s a wrap</div><h2>Share your<br>poidh Wrapped 2026</h2>
    <div class="duo three"><div class="box"><div class="v">${fmtInt(n.claims)}</div><div class="k">claims · ${fmtInt(n.won)} won</div></div><div class="box"><div class="v">${fmtInt(n.created)}</div><div class="k">bounties posted</div></div><div class="box"><div class="v" style="font-size:clamp(30px,4vw,56px)">${fmtEth(n.earned)}</div><div class="k">ETH earned</div></div></div>
    <div class="chips-row"><button class="sbtn" data-goto-share>Get my share card ↓</button><a class="sbtn" style="text-decoration:none" href="${BOUNTY_URL}" target="_blank" rel="noopener">Built for poidh bounty #1592 ↗</a></div>` });
  return S;
}
const trim = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

function setupStory() {
  const slides = [...document.querySelectorAll('#slides .slide')];
  const prog = [...document.querySelectorAll('#storyProg i b')];
  const progWrap = document.getElementById('storyProg');
  let i = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = 0, elapsed = 0, raf = 0;
  const DUR = 7000;
  const count = document.getElementById('slideCount');
  function show(k) {
    i = (k + slides.length) % slides.length;
    slides.forEach((s, j) => s.classList.toggle('on', j === i));
    prog.forEach((b, j) => { b.style.width = j < i ? '100%' : '0%'; });
    const dark = /s-cream|s-yellow/.test(slides[i].className);
    progWrap.classList.toggle('dark', dark);
    count.textContent = `${i + 1} / ${slides.length}`;
    elapsed = 0; t0 = performance.now();
  }
  function tick(now) {
    if (playing) {
      const e = elapsed + (now - t0);
      prog[i].style.width = Math.min(100, (e / DUR) * 100) + '%';
      if (e >= DUR) { if (i === slides.length - 1) { playing = false; setPlay(); } else show(i + 1); }
    }
    t0 = now;
    raf = requestAnimationFrame(tick);
  }
  function setPlay() { document.getElementById('playBtn').textContent = playing ? '❚❚ Pause' : '▶ Play'; }
  const next = () => { if (i < slides.length - 1) show(i + 1); else { playing = false; setPlay(); } };
  const prev = () => show(i - 1);
  document.getElementById('nextBtn').onclick = next;
  document.getElementById('prevBtn').onclick = prev;
  document.getElementById('nextZone').onclick = next;
  document.getElementById('prevZone').onclick = prev;
  document.getElementById('playBtn').onclick = () => { playing = !playing; if (playing && i === slides.length - 1) show(0); setPlay(); };
  const toStats = () => document.getElementById('dash').scrollIntoView({ behavior: 'smooth' });
  document.getElementById('skipBtn').onclick = toStats;
  document.querySelectorAll('[data-goto-share]').forEach((b) => b.onclick = () => document.getElementById('share').scrollIntoView({ behavior: 'smooth' }));
  const story = document.querySelector('.story');
  story.tabIndex = 0;
  story.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); });
  let tx = null;
  story.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  story.addEventListener('touchend', (e) => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) (dx < 0 ? next : prev)(); tx = null; });
  show(0); setPlay();
  cancelAnimationFrame(setupStory._raf);
  raf = requestAnimationFrame(tick); setupStory._raf = raf;
}

// ---------- dashboard ----------
function dashHTML(w) {
  const n = w.n;
  const rk = w.ranks || {};
  const chainMax = Math.max(1, ...Object.values(w.chains).map((c) => c.bounties + c.claims));
  const mMax = Math.max(1, ...w.months.map((m) => m.bounties + m.claims));
  const rankLine = (label, r, unit) => r ? `<div class="rank-row"><div><div>${label}</div><div class="d">${unit} · among ${fmtInt(r.N)} active wallets</div></div><div class="pct">Top ${r.top}%</div></div>` : '';
  const ranks = [rankLine('Claims submitted', rk.claims, plural(n.claims, 'claim')), rankLine('Claims won', rk.won, plural(n.won, 'win')), rankLine('ETH earned', rk.earned, fmtEth(n.earned) + ' ETH'), rankLine('Bounties posted', rk.created, plural(n.created, 'bounty', 'bounties'))].filter(Boolean).join('');
  return `<section class="dash" id="dash">
    <div class="dash-title"><div><h2>The full picture</h2><p>2026 activity on Ethereum, Arbitrum and Base. Every item below links to poidh.xyz.</p></div></div>
    <div class="stats">
      <div class="stat"><div class="k">Bounties created</div><div class="v">${fmtInt(n.created)}</div><div class="note">posted by this wallet in 2026</div></div>
      <div class="stat"><div class="k">Bounties funded</div><div class="v">${fmtInt(n.funded)}</div><div class="note">created or chipped in on</div></div>
      <div class="stat"><div class="k">Claims submitted</div><div class="v">${fmtInt(n.claims)}</div><div class="note">proofs sent in 2026</div></div>
      <div class="stat accent"><div class="k">Claims won</div><div class="v">${fmtInt(n.won)}</div><div class="note">${n.claims ? Math.round(w.winRate * 100) + '% of claims submitted' : 'no claims yet'}</div></div>
      <div class="stat"><div class="k">ETH contributed</div><div class="v">${fmtEth(n.contributed)}</div><div class="note">${n.refunded > 0n ? `excludes ${fmtEth(n.refunded)} ETH refunded from canceled bounties` : 'added to bounty pots'}</div></div>
      <div class="stat dark"><div class="k">ETH earned</div><div class="v">${fmtEth(n.earned)}</div><div class="note">full pots of bounties won${w.won.some((c) => c.earnedMissing) ? ' (some pots unavailable)' : ''}</div></div>
    </div>
    <div class="grid2">
      <div class="block"><h3>Month by month</h3><p class="hint">Bounties touched and claims submitted, by month (UTC).</p>
        <div class="mbars">${w.months.map((m, i) => { const t = m.bounties + m.claims; return `<div class="b${i === w.busiest ? ' hot' : ''}"><small>${t || ''}</small><i style="height:${Math.round((t / mMax) * 100)}%"></i><span>${MONTHS[i]}</span></div>`; }).join('')}</div>
      </div>
      <div class="block"><h3>Across chains</h3><p class="hint">Where this wallet showed up.</p>
        ${['base', 'arbitrum', 'mainnet'].map((k) => { const c = w.chains[k]; const t = c.bounties + c.claims; return `<div class="chain-row"><div><span class="dot" style="background:${CHAIN_COLOR[k]}"></span>${CHAIN_LABEL[k]}</div><div class="track"><i style="width:${(t / chainMax) * 100}%;background:${CHAIN_COLOR[k]}"></i></div><div class="num">${c.bounties} b · ${c.claims} c</div></div>`; }).join('')}
        <div class="legend"><span>b = bounties posted or funded</span><span>c = claims submitted</span></div>
      </div>
    </div>
    <div class="grid2 even">
      <div class="block"><h3>Standout moments</h3><p class="hint">The bits worth screenshotting.</p>
        <div class="rank-row"><div>Persona<div class="d">${esc(w.persona.line)}</div></div><div class="pct" style="font-size:18px;text-align:right">${esc(w.persona.title)}</div></div>
        ${w.busiest >= 0 ? `<div class="rank-row"><div>Busiest month<div class="d">${plural(w.busiestCount, 'action')}</div></div><div class="pct" style="font-size:20px">${MONTHS_FULL[w.busiest]}</div></div>` : ''}
        <div class="rank-row"><div>Longest winning streak<div class="d">consecutive claims that won</div></div><div class="pct" style="font-size:20px">${w.streak}</div></div>
        ${w.biggestWin ? `<div class="rank-row"><div>Biggest win<div class="d"><a href="${w.biggestWin.url}" target="_blank" rel="noopener">${esc(trim(w.biggestWin.bountyTitle || w.biggestWin.title, 70))} ↗</a></div></div><div class="pct" style="font-size:20px">${fmtEth(w.biggestWin.earned)} ETH</div></div>` : ''}
        ${w.first ? `<div class="rank-row"><div>First move of 2026<div class="d">first bounty or claim</div></div><div class="pct" style="font-size:20px">${fmtDate(w.first)}</div></div>` : ''}
      </div>
      <div class="block"><h3>How you rank</h3><p class="hint">${rk.N ? `Compared with ${fmtInt(rk.N)} wallets that posted, funded or claimed on poidh in 2026 (snapshot ${esc((rk.snapshotAt || '').slice(0, 10))}).` : 'Ranking snapshot unavailable.'}</p>
        ${ranks || '<p class="hint">No ranking for this wallet yet.</p>'}
      </div>
    </div>
  </section>`;
}

// ---------- lists ----------
function listsHTML(w) {
  return `<section id="receipts">
    <div class="tabs" role="tablist">
      <h2>Receipts</h2>
      <button class="tab on" data-list="bounties">Bounties (${w.bounties.length})</button>
      <button class="tab" data-list="claims">Claims (${w.claims.length})</button>
      <button class="tab" data-list="wins">Wins (${w.won.length})</button>
    </div>
    <div class="list" id="listBox"></div>
  </section>`;
}
function thumbHTML(c, fallback) {
  if (c && c.media && c.media.type === 'image') return `<div class="thumb"><img src="${esc(c.media.url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.textContent='?'"></div>`;
  if (c && c.media && c.media.type === 'video') return `<div class="thumb"><video src="${esc(c.media.url)}" muted playsinline preload="metadata" crossorigin="anonymous"></video></div>`;
  return `<div class="thumb">${fallback}</div>`;
}
function setupLists(w) {
  const box = document.getElementById('listBox');
  const LIMIT = 8;
  let shown = LIMIT;
  const render = (kind) => {
    let rows = [];
    if (kind === 'bounties') {
      rows = w.bounties.map((b) => `<a class="item" href="${b.url}" target="_blank" rel="noopener">
        <div class="thumb">${b.created ? '✎' : '+'}</div>
        <div><div class="t">${esc(b.title)}</div><div class="m">${chainBadge(b.chain)}${statusBadge(b.status)}<span>${b.created ? 'created' : ''}${b.created && b.funded ? ' & ' : ''}${b.funded ? 'funded' : ''}</span><span>${fmtDate(b.createdAt)}</span><span>${b.multi ? 'open bounty' : 'solo bounty'}</span></div></div>
        <div class="r"><div class="amt">${b.funded ? fmtEth(b.contrib) + ' ETH in' : ''}</div><div>pot ${fmtEth(b.pot)} ETH</div></div></a>`);
    } else {
      const src = kind === 'wins' ? w.won : w.claims;
      rows = src.map((c) => `<a class="item" href="${c.url}" target="_blank" rel="noopener">
        ${thumbHTML(c, c.won ? '★' : '◦')}
        <div><div class="t">${esc(c.title)}</div><div class="m">${chainBadge(c.chain)}${statusBadge(c.status)}<span>${fmtDate(c.createdAt)}</span><span>for “${esc(trim(c.bountyTitle, 60))}”</span></div></div>
        <div class="r">${c.won ? `<div class="amt">+${fmtEth(c.earned)} ETH</div>` : ''}<div>claim #${c.id}</div></div></a>`);
    }
    if (!rows.length) { box.innerHTML = `<div class="empty-list">Nothing here for 2026.</div>`; return; }
    box.innerHTML = rows.slice(0, shown).join('') + (rows.length > shown ? `<button class="more">Show all ${rows.length}</button>` : '');
    const more = box.querySelector('.more');
    if (more) more.onclick = () => { shown = rows.length; render(kind); };
  };
  document.querySelectorAll('.tab[data-list]').forEach((t) => t.onclick = () => {
    document.querySelectorAll('.tab[data-list]').forEach((x) => x.classList.toggle('on', x === t));
    shown = LIMIT; render(t.dataset.list);
  });
  render('bounties');
}

// ---------- quiet year ----------
function renderQuiet(w) {
  app.innerHTML = `${headHTML(w)}
  <section class="quiet">
    <div>
      <span class="tag">A quiet year</span>
      <h1>No poidh activity in 2026 yet.</h1>
      <p>This wallet didn’t post, fund or claim on any poidh bounty on Ethereum, Arbitrum or Base in 2026. The roll is still blank, and every proof starts with one pic.</p>
      <p>You can still look around: see <a href="#/global">what all of poidh did in 2026</a>, or try another wallet.</p>
      <div style="margin-top:14px">${searchForm('quiet', '', 'Try another')}</div>
    </div>
    <div class="polaroid"><div class="tape"></div><div class="ph" style="background:linear-gradient(160deg,#e8f3fc,#cfe6f7)"><div class="big-num" style="color:#9cc3e6">0</div><div class="lbl">bounties · claims · ETH in 2026</div></div><div class="cap"><span>${esc(short(w.address))}</span><span>2026</span></div></div>
  </section>
  ${shareHTML(w, true)}`;
  bindSearch(app);
  setupShare(w);
}

// ---------- share cards ----------
const FORMATS = {
  x: { w: 1600, h: 900, label: 'X · 1600×900' },
  fc: { w: 1200, h: 800, label: 'Farcaster · 1200×800' },
  story: { w: 1080, h: 1920, label: 'Story · 1080×1920' },
};
function shareHTML(w, quiet = false) {
  const text = shareText(w);
  return `<section class="share" id="share">
    <div class="preview"><canvas id="shareCanvas" width="1600" height="900" aria-label="Share card preview"></canvas></div>
    <div class="col">
      <h2>${quiet ? 'Your blank roll, framed' : 'Your share card'}</h2>
      <p class="hint" style="margin-top:0">Pick a size, download the PNG, and post it.</p>
      <div class="seg" id="fmtSeg">${Object.entries(FORMATS).map(([k, f], i) => `<button data-fmt="${k}" class="${i === 0 ? 'on' : ''}">${f.label}</button>`).join('')}</div>
      <button class="btn" id="dlBtn">Download PNG</button>
      <button class="btn ghost" id="copyImgBtn">Copy image</button>
      <button class="btn sky" id="shareXBtn">Share on X</button>
      <button class="btn ghost" id="copyLinkBtn">Copy link to this wrap</button>
      <div class="copybox" id="shareText">${esc(text)}</div>
      <p class="hint">The link opens this exact wrap. Cards are drawn in your browser from live poidh data.</p>
    </div>
  </section>`;
}
function shareText(w) {
  const n = w.n;
  if (w.total === 0) return `My 2026 on poidh was a quiet one. Make your own poidh Wrapped:`;
  const bits = [];
  if (n.created) bits.push(`${n.created} bount${n.created === 1 ? 'y' : 'ies'} posted`);
  if (n.claims) bits.push(`${n.claims} claim${n.claims === 1 ? '' : 's'}`);
  if (n.won) bits.push(`${n.won} won`);
  if (n.earned > 0n) bits.push(`${fmtEth(n.earned)} ETH earned`);
  return `My poidh Wrapped 2026: ${bits.join(' · ')}. Persona: ${w.persona.title}.`;
}

let LOGO = null;
async function logo() { if (!LOGO) LOGO = await loadImage('assets/poidh-icon.png'); return LOGO; }
async function fontsReady() {
  try { await Promise.all([document.fonts.load('800 80px Bricolage'), document.fonts.load('600 30px Inter'), document.fonts.load('700 24px "Space Mono"'), document.fonts.load('400 24px "Space Mono"')]); await document.fonts.ready; } catch (e) {}
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function dots(ctx, W, H, color = 'rgba(255,255,255,.16)', step = 26) {
  ctx.fillStyle = color;
  for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
}
function fit(ctx, text, maxW, font, start, min = 18) {
  let s = start;
  do { ctx.font = font.replace('{s}', s); if (ctx.measureText(text).width <= maxW) break; s -= 2; } while (s > min);
  return s;
}
function wrapLines(ctx, text, maxW, maxLines) {
  const words = String(text).split(/\s+/); const lines = []; let cur = '';
  for (const wd of words) {
    const t = cur ? cur + ' ' + wd : wd;
    if (ctx.measureText(t).width <= maxW) cur = t;
    else { if (cur) lines.push(cur); cur = wd; if (lines.length === maxLines) break; }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) { let l = lines[maxLines - 1]; while (l.length && ctx.measureText(l + '…').width > maxW) l = l.slice(0, -1); lines[maxLines - 1] = l.trimEnd() + '…'; }
  return lines;
}
function cover(ctx, img, x, y, w, h) {
  const iw = img.width || img.videoWidth, ih = img.height || img.videoHeight;
  const s = Math.max(w / iw, h / ih); const sw = w / s, sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

async function drawCard(canvas, w, fmt) {
  await fontsReady();
  const F = FORMATS[fmt]; const W = F.w, H = F.h;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const tall = fmt === 'story';
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#5aa0dc'); g.addColorStop(1, '#3b80bf');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); dots(ctx, W, H);
  const lg = await logo();
  const pad = tall ? 72 : 64;
  const n = w.n;

  // header
  const hs = tall ? 44 : 36;
  if (lg) { ctx.save(); rr(ctx, pad, pad - 6, hs + 18, hs + 18, 12); ctx.clip(); ctx.drawImage(lg, pad, pad - 6, hs + 18, hs + 18); ctx.restore(); }
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${hs}px Bricolage`; ctx.fillStyle = '#fff';
  let hx = pad + hs + 32;
  ctx.fillText('poidh', hx, pad + hs / 2 + 3); hx += ctx.measureText('poidh').width + 12;
  ctx.font = `600 ${hs}px Bricolage`; ctx.fillText('Wrapped', hx, pad + hs / 2 + 3); hx += ctx.measureText('Wrapped').width + 12;
  ctx.fillStyle = '#ffe27a'; ctx.fillText('2026', hx, pad + hs / 2 + 3);
  ctx.textBaseline = 'alphabetic';

  // polaroid with highlight
  const polW = tall ? 640 : (fmt === 'fc' ? 380 : 440);
  const imgS = polW - 36;
  const polH = imgS + (tall ? 96 : 84);
  const px = tall ? (W - polW) / 2 : W - pad - polW + 10;
  const py = tall ? 200 : (H - polH) / 2 + 10;
  ctx.save();
  ctx.translate(px + polW / 2, py + polH / 2); ctx.rotate((tall ? -2 : 3) * Math.PI / 180); ctx.translate(-(px + polW / 2), -(py + polH / 2));
  ctx.shadowColor = 'rgba(10,30,55,.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#fff'; ctx.fillRect(px, py, polW, polH);
  ctx.shadowColor = 'transparent';
  const ix = px + 18, iy = py + 18;
  ctx.fillStyle = '#e8f3fc'; ctx.fillRect(ix, iy, imgS, imgS);
  const hl = w.highlight;
  if (hl && hl.img) { ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, imgS, imgS); ctx.clip(); cover(ctx, hl.img, ix, iy, imgS, imgS); ctx.restore(); }
  else {
    ctx.fillStyle = '#e5484d'; ctx.textAlign = 'center';
    const big = w.total === 0 ? '0' : String(n.won || n.claims || n.created);
    ctx.font = `800 ${Math.round(imgS * 0.42)}px Bricolage`; ctx.fillText(big, ix + imgS / 2, iy + imgS * 0.56);
    ctx.fillStyle = '#3b5170'; ctx.font = `400 ${Math.round(imgS * 0.05)}px "Space Mono"`;
    ctx.fillText(w.total === 0 ? 'no proofs in 2026 yet' : (n.won ? (n.won === 1 ? 'claim won' : 'claims won') : n.claims ? 'claims submitted' : 'bounties posted'), ix + imgS / 2, iy + imgS * 0.68);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = '#33475f'; ctx.font = `400 ${tall ? 26 : 21}px "Space Mono"`;
  const capY = iy + imgS + (tall ? 60 : 52);
  ctx.fillText(hl && hl.img ? (hl.claim.won ? 'winning proof' : 'proof of 2026') : short(w.address), ix + 4, capY);
  ctx.textAlign = 'right'; ctx.fillText('2026', ix + imgS - 4, capY); ctx.textAlign = 'left';
  // tape
  ctx.fillStyle = 'rgba(255,214,65,.85)'; ctx.save(); ctx.translate(px + polW / 2, py); ctx.rotate(-3 * Math.PI / 180); ctx.fillRect(-70, -18, 140, 36); ctx.restore();
  ctx.restore();

  // text block
  const tx = pad;
  const maxW = tall ? W - pad * 2 : px - pad - 50;
  let y = tall ? py + polH + 110 : 215;
  ctx.fillStyle = '#fff';
  const nameSize = fit(ctx, w.name, maxW, '800 {s}px Bricolage', tall ? 92 : 78, 34);
  ctx.font = `800 ${nameSize}px Bricolage`;
  ctx.fillText(w.name, tx, y);
  y += tall ? 58 : 46;
  ctx.font = `700 ${tall ? 30 : 24}px "Space Mono"`; ctx.fillStyle = '#ffe27a';
  ctx.fillText(w.total === 0 ? 'A QUIET YEAR ON POIDH' : w.persona.title.toUpperCase(), tx, y);

  // stat grid
  const cells = [
    [fmtInt(n.created), 'bounties created'],
    [fmtInt(n.funded), 'bounties funded'],
    [fmtInt(n.claims), 'claims submitted'],
    [fmtInt(n.won), 'claims won'],
    [fmtEth(n.contributed), 'ETH contributed'],
    [fmtEth(n.earned), 'ETH earned'],
  ];
  const cols = tall ? 2 : 3;
  const gap = 16;
  const cw = (maxW - gap * (cols - 1)) / cols;
  const ch = tall ? 170 : (fmt === 'fc' ? 118 : 124);
  y += tall ? 50 : 34;
  cells.forEach((c, k) => {
    const cx = tx + (k % cols) * (cw + gap);
    const cy = y + Math.floor(k / cols) * (ch + gap);
    ctx.fillStyle = k === 5 ? '#e5484d' : 'rgba(255,255,255,.94)';
    rr(ctx, cx, cy, cw, ch, 20); ctx.fill();
    ctx.fillStyle = k === 5 ? '#fff' : '#13263d';
    const vs = fit(ctx, c[0], cw - 36, '800 {s}px Bricolage', tall ? 84 : 58, 24);
    ctx.font = `800 ${vs}px Bricolage`;
    ctx.fillText(c[0], cx + 20, cy + ch * 0.58);
    ctx.fillStyle = k === 5 ? '#ffe3e3' : '#3b5170';
    ctx.font = `400 ${tall ? 26 : 19}px "Space Mono"`;
    ctx.fillText(c[1], cx + 20, cy + ch * 0.84);
  });
  const rows = Math.ceil(cells.length / cols);
  y += rows * (ch + gap);

  // footer
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.font = `400 ${tall ? 26 : 20}px "Space Mono"`;
  const footY = H - pad + 6;
  ctx.fillText('Ethereum · Arbitrum · Base', pad, footY);
  ctx.textAlign = 'right';
  ctx.fillText('Built for poidh bounty #1592', W - pad, footY);
  ctx.textAlign = 'left';
  if (tall) {
    ctx.fillStyle = '#fff'; ctx.font = '600 34px Inter';
    const line = w.total === 0 ? 'Every proof starts with one pic.' : trim(w.persona.line, 120);
    const ls = wrapLines(ctx, line, W - pad * 2, 2);
    ls.forEach((l, k) => ctx.fillText(l, pad, y + 50 + k * 44));
  }
}

function setupShare(w) {
  const canvas = document.getElementById('shareCanvas');
  let fmt = 'x';
  const redraw = async () => { await drawCard(canvas, w, fmt); canvas.classList.toggle('tall', fmt === 'story'); };
  redraw();
  document.querySelectorAll('#fmtSeg button').forEach((b) => b.onclick = () => {
    document.querySelectorAll('#fmtSeg button').forEach((x) => x.classList.toggle('on', x === b));
    fmt = b.dataset.fmt; redraw();
  });
  const blob = () => new Promise((res) => canvas.toBlob(res, 'image/png'));
  document.getElementById('dlBtn').onclick = async () => {
    const b = await blob(); const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = `poidh-wrapped-2026-${w.name.replace(/[^a-z0-9._-]+/gi, '_')}-${fmt}.png`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const copyBtn = document.getElementById('copyImgBtn');
  if (!(navigator.clipboard && window.ClipboardItem)) copyBtn.hidden = true;
  copyBtn.onclick = async () => { try { const b = await blob(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Image copied'); } catch (e) { toast('Copy not supported here, use Download'); } };
  document.getElementById('shareXBtn').onclick = () => {
    const url = wrapUrl(w.address);
    const text = shareText(w);
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
  };
  document.getElementById('copyLinkBtn').onclick = async () => { try { await navigator.clipboard.writeText(wrapUrl(w.address)); toast('Link copied'); } catch (e) { toast(wrapUrl(w.address)); } };
}

// ---------- compare ----------
async function renderCompare(a, b, seq) {
  document.title = 'Compare wallets · poidh Wrapped 2026';
  const form = (x, y) => `<form class="cmp-form" id="cmpForm">
      <input name="a" value="${esc(x)}" placeholder="First wallet: 0x… or name.eth" aria-label="First wallet" autocomplete="off" spellcheck="false">
      <div class="vs">vs</div>
      <input name="b" value="${esc(y)}" placeholder="Second wallet: 0x… or name.eth" aria-label="Second wallet" autocomplete="off" spellcheck="false">
      <button class="btn" type="submit">Compare</button></form>`;
  app.innerHTML = `<div class="page-head"><span class="kicker">Side by side</span><h1>Compare two wallets</h1><p>Two rolls of film on one table. Who brought more proof in 2026?</p></div>${form(a, b)}<div id="cmpOut"></div>`;
  document.getElementById('cmpForm').onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    location.hash = `#/compare?a=${encodeURIComponent(f.a.value.trim())}&b=${encodeURIComponent(f.b.value.trim())}`;
  };
  if (!a || !b) return;
  const out = document.getElementById('cmpOut');
  out.innerHTML = `<div class="status"><div class="spinner"></div><h2>Developing both wraps…</h2></div>`;
  let wa, wb;
  try { [wa, wb] = await Promise.all([getWrap(a), getWrap(b)]); }
  catch (e) { out.innerHTML = `<div class="status"><h2>Couldn’t compare</h2><p>${esc(e.user || 'Something went wrong.')}</p></div>`; return; }
  if (seq !== renderSeq) return;
  const rows = [
    ['Bounties created', (w) => w.n.created, (v) => fmtInt(v)],
    ['Bounties funded', (w) => w.n.funded, (v) => fmtInt(v)],
    ['Claims submitted', (w) => w.n.claims, (v) => fmtInt(v)],
    ['Claims won', (w) => w.n.won, (v) => fmtInt(v)],
    ['ETH contributed', (w) => w.n.contributed, (v) => fmtEth(v)],
    ['ETH earned', (w) => w.n.earned, (v) => fmtEth(v)],
    ['Longest win streak', (w) => w.streak, (v) => fmtInt(v)],
    ['Active months', (w) => w.activeMonths, (v) => fmtInt(v)],
  ];
  const cmp = (x, y) => { if (typeof x === 'bigint' || typeof y === 'bigint') return x > y ? 1 : x < y ? -1 : 0; return x > y ? 1 : x < y ? -1 : 0; };
  let scoreA = 0, scoreB = 0;
  const body = rows.map(([label, get, f]) => {
    const va = get(wa), vb = get(wb); const c = cmp(va, vb);
    if (c > 0) scoreA++; if (c < 0) scoreB++;
    return `<div class="row"><div class="a ${c > 0 ? 'win' : ''}">${f(va)}</div><div class="mid">${label}</div><div class="b ${c < 0 ? 'win' : ''}">${f(vb)}</div></div>`;
  }).join('');
  const verdict = scoreA === scoreB ? 'It’s a tie on the scoreboard.' : `${esc(scoreA > scoreB ? wa.name : wb.name)} leads ${Math.max(scoreA, scoreB)}–${Math.min(scoreA, scoreB)}.`;
  out.innerHTML = `<div class="cmp">
    <div class="row head"><div class="a"><a href="#/w?a=${wa.address}">${esc(wa.name)}</a><div class="mono" style="font-size:12px;color:var(--muted);font-weight:400">${esc(wa.persona.title)}</div></div><div class="mid">2026</div><div class="b"><a href="#/w?a=${wb.address}">${esc(wb.name)}</a><div class="mono" style="font-size:12px;color:var(--muted);font-weight:400">${esc(wb.persona.title)}</div></div></div>
    ${body}</div>
    <p style="color:#fff;text-align:center;margin-top:16px;font-weight:600">${verdict} The leader in each row is shown in red.</p>`;
}

// ---------- global ----------
async function renderGlobal() {
  document.title = 'All of poidh in 2026 · poidh Wrapped';
  const s = await loadSnapshot();
  if (!s) { renderError('The all-of-poidh snapshot could not be loaded.'); return; }
  const g = s.global;
  const W = Object.entries(s.wallets);
  const mMax = Math.max(...g.months);
  const busiest = g.months.indexOf(mMax);
  const top = (idx, k = 5) => W.slice().sort((x, y) => idx === 3 ? (BigInt(y[1][3]) > BigInt(x[1][3]) ? 1 : -1) : y[1][idx] - x[1][idx]).slice(0, k);
  const names = {};
  const row = (a, v) => `<a class="item" style="grid-template-columns:1fr auto" href="#/w?a=${a}"><div><div class="t mono" data-name="${a}">${short(a)}</div><div class="m"><span>${v[0]} posted · ${v[1]} claims · ${v[2]} won</span></div></div><div class="r"><div class="amt">${fmtEth(v[3])} ETH</div><div>earned</div></div></a>`;
  const cMax = Math.max(...Object.values(g.chains).map((c) => c.bounties));
  app.innerHTML = `<div class="page-head"><span class="kicker">Snapshot ${esc(g.snapshotAt.replace('T', ' ').replace('Z', ' UTC'))}</span><h1>All of poidh, 2026</h1><p>Every bounty posted on Ethereum, Arbitrum and Base in 2026, and every claim on them. Built from each bounty’s public JSON on poidh.xyz.</p></div>
  <div class="gstats">
    <div class="stat accent"><div class="k">Bounties posted</div><div class="v">${fmtInt(g.bounties)}</div><div class="note">${fmtInt(g.canceled)} later canceled · ${fmtInt(g.open)} still open</div></div>
    <div class="stat"><div class="k">Claims submitted</div><div class="v">${fmtInt(g.claims)}</div><div class="note">${fmtInt(g.accepted)} accepted</div></div>
    <div class="stat"><div class="k">ETH put up</div><div class="v">${fmtEth(g.potWei, 2)}</div><div class="note">pots of bounties not canceled</div></div>
    <div class="stat dark"><div class="k">ETH paid to winners</div><div class="v">${fmtEth(g.paidWei, 2)}</div><div class="note">pots of completed bounties</div></div>
  </div>
  <div class="grid2">
    <div class="block"><h3>Bounties per month</h3><p class="hint">Busiest month across poidh: ${MONTHS_FULL[busiest]}.</p>
      <div class="mbars">${g.months.map((t, i) => `<div class="b${i === busiest ? ' hot' : ''}"><small>${t}</small><i style="height:${Math.round((t / mMax) * 100)}%"></i><span>${MONTHS[i]}</span></div>`).join('')}</div></div>
    <div class="block"><h3>By chain</h3><p class="hint">${fmtInt(g.wallets)} wallets posted, funded or claimed.</p>
      ${['base', 'arbitrum', 'mainnet'].map((k) => { const c = g.chains[k]; return `<div class="chain-row"><div><span class="dot" style="background:${CHAIN_COLOR[k]}"></span>${CHAIN_LABEL[k]}</div><div class="track"><i style="width:${(c.bounties / cMax) * 100}%;background:${CHAIN_COLOR[k]}"></i></div><div class="num">${c.bounties} b · ${c.claims} c</div></div>`; }).join('')}
      ${g.biggestBounty ? `<div class="rank-row" style="margin-top:10px"><div>Biggest bounty<div class="d"><a href="${bountyLink(g.biggestBounty.chain, g.biggestBounty.id)}" target="_blank" rel="noopener">${esc(trim(g.biggestBounty.title, 60))} ↗</a></div></div><div class="pct" style="font-size:20px">${fmtEth(g.biggestBounty.amountWei, 3)} ETH</div></div>` : ''}
    </div>
  </div>
  <div class="grid2 even" style="margin-top:16px">
    <div class="block" style="padding:22px 0 0"><h3 style="padding:0 22px">Top claimers</h3><p class="hint" style="padding:0 22px">Most claims submitted in 2026. Tap a wallet to open its wrap.</p><div>${top(1).map(([a, v]) => row(a, v)).join('')}</div></div>
    <div class="block" style="padding:22px 0 0"><h3 style="padding:0 22px">Top winners</h3><p class="hint" style="padding:0 22px">Most claims won in 2026.</p><div>${top(2).map(([a, v]) => row(a, v)).join('')}</div></div>
  </div>
  <div class="grid2 even" style="margin-top:16px">
    <div class="block" style="padding:22px 0 0"><h3 style="padding:0 22px">Top earners</h3><p class="hint" style="padding:0 22px">Most ETH earned from wins in 2026.</p><div>${top(3).map(([a, v]) => row(a, v)).join('')}</div></div>
    <div class="block" style="padding:22px 0 0"><h3 style="padding:0 22px">Top bounty posters</h3><p class="hint" style="padding:0 22px">Most bounties created in 2026.</p><div>${top(0).map(([a, v]) => row(a, v)).join('')}</div></div>
  </div>`;
  // resolve names lazily
  const addrs = [...new Set([...app.querySelectorAll('[data-name]')].map((e) => e.dataset.name))].slice(0, 20);
  pool(addrs, 4, async (a) => {
    try {
      const d = await fetchJSON(`https://poidh.xyz/account/${a}/data`, 2);
      const p = d.profile || {};
      const nm = p.name || p.farcasterHandle || (p.twitterHandle ? '@' + p.twitterHandle : null);
      if (nm) app.querySelectorAll(`[data-name="${a}"]`).forEach((e) => { e.textContent = nm; });
    } catch (e) {}
  });
}

// ---------- method ----------
function renderMethod() {
  document.title = 'Method · poidh Wrapped 2026';
  app.innerHTML = `<div class="page-head"><span class="kicker">Method</span><h1>How the numbers are counted</h1></div>
  <div class="method">
    <h2>Where the data comes from</h2>
    <ul>
      <li>Everything is read live in your browser from poidh’s public JSON: <code>poidh.xyz/account/[address]/data</code> for a wallet, and <code>poidh.xyz/[chain]/bounty/[id]/data</code> for the pot of each bounty a wallet won.</li>
      <li>ENS names are resolved to an address with a public resolver (api.ensideas.com). If it does not answer, the app reads the ENS registry and resolver directly from Ethereum mainnet through a public RPC.</li>
      <li>Only Ethereum mainnet (chain 1), Arbitrum (42161) and Base (8453) are counted. Retired Degen Chain records are ignored.</li>
      <li>Only records whose <code>createdAt</code> falls in 2026 (UTC), from 1 Jan 2026 00:00 to 31 Dec 2026 23:59, are counted.</li>
    </ul>
    <h2>Definitions</h2>
    <ul>
      <li><b>Bounties created</b>: 2026 bounties where the wallet is the creator (<code>relationship.createdByProfile</code>).</li>
      <li><b>Bounties funded</b>: 2026 bounties the wallet created or chipped in on (<code>relationship.fundedByProfile</code>).</li>
      <li><b>ETH contributed</b>: the sum of <code>relationship.contributionAmount</code> over funded 2026 bounties. Contributions to bounties that were later canceled are refunded on poidh, so they are left out and shown separately.</li>
      <li><b>Claims submitted</b>: 2026 claims by the wallet.</li>
      <li><b>Claims won</b>: those claims marked accepted (<code>isAccepted</code>).</li>
      <li><b>ETH earned</b>: the full pot (<code>amount</code>) of each bounty the wallet won, before poidh’s fee.</li>
      <li><b>Busiest month</b>: the month with the most bounties touched plus claims submitted. <b>Longest winning streak</b>: the most consecutive claims, in time order, that won.</li>
      <li><b>Rankings</b> compare the wallet with every wallet that posted, funded or claimed on a 2026 bounty, using a snapshot built by scanning every bounty JSON on the three chains.</li>
    </ul>
    <h2>Privacy and safety</h2>
    <p>The app is static and read-only. It never asks you to connect a wallet, sign anything or share a seed phrase, and it never moves funds. Lookups go straight from your browser to poidh.xyz.</p>
    <h2>About</h2>
    <p>Built for <a href="${BOUNTY_URL}" target="_blank" rel="noopener">poidh bounty #1592, “Build poidh Wrapped 2026”</a>. <span data-repo>Source code: <a href="#/method" data-repo>repository</a>.</span></p>
  </div>`;
}

// ---------- boot ----------
route();
})();
