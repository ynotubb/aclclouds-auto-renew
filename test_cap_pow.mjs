
import { hashwxReady, hashwxTarget, hashwxSeed, hashwxHash } from './vendor/cap/hashwx.js';

const FIXTURE = [
  {
    c: 'c67a18dc9499783795c1d4e21513608c38efcf51615db2e053d62299b9de013f',
    d: 250000,
    n: 65536,
    harNonce: '93493',
  },
  {
    c: '2434a8cf0482633ec2219d1d0294b3468b16d687ecf68b659d9a90c526fb6c0e',
    d: 250000,
    n: 65536,
    harNonce: '21236',
  },
];

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function solveSerial(payload, state) {
  const challenge = new Uint8Array(Buffer.from(payload.c, 'hex'));
  const n = BigInt(payload.n);
  const target = hashwxTarget(payload.d);
  let block = 0n;
  for (;;) {
    const seed = hashwxSeed(challenge, block);
    const base = block * n;
    for (let k = 0n; k < n; k++) {
      const nonce = base + k;
      if (hashwxHash(state, seed, nonce) <= target) return nonce;
    }
    block++;
  }
}

const state = await hashwxReady();

console.log('=== 验证 HAR 记录的解 ===');
for (const f of FIXTURE) {
  const challenge = new Uint8Array(Buffer.from(f.c, 'hex'));
  const nonce = BigInt(f.harNonce);
  const block = nonce / BigInt(f.n);
  const seed = hashwxSeed(challenge, block);
  const h = hashwxHash(state, seed, nonce);
  const target = hashwxTarget(f.d);
  assert(h <= target, `HAR nonce ${f.harNonce} 不满足判据 (hash=${h} target=${target})`);
  console.log(`  HAR nonce ${f.harNonce}: hash=${h} <= target=${target} ✓`);
}

console.log('\n=== 求解器独立求解 ===');
for (const f of FIXTURE) {
  const t0 = Date.now();
  const nonce = await solveSerial(f, state);
  const ms = Date.now() - t0;
  const block = nonce / BigInt(f.n);
  const seed = hashwxSeed(new Uint8Array(Buffer.from(f.c, 'hex')), block);
  const h = hashwxHash(state, seed, nonce);
  const target = hashwxTarget(f.d);
  assert(h <= target, `求解器给出的 nonce ${nonce} 不合法`);
  console.log(`  解出 nonce=${nonce} (hash=${h} <= ${target}) 耗时 ${ms}ms ✓`);
}

console.log('\nok');
