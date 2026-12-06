
import { parentPort, workerData } from 'node:worker_threads';
import { hashwxReady, hashwxTarget, hashwxSeed, hashwxHash } from './vendor/cap/hashwx.js';

const { payload, workerIndex, workerCount } = workerData;

const challenge = new Uint8Array(Buffer.from(payload.c, 'hex'));
const noncesPerHash = BigInt(payload.n);
const target = hashwxTarget(payload.d);

const state = await hashwxReady();

let hashCount = 0;
let lastReport = Date.now();

for (let block = BigInt(workerIndex); ; block += BigInt(workerCount)) {
  const seed = hashwxSeed(challenge, block);
  const base = block * noncesPerHash;
  for (let k = 0n; k < noncesPerHash; k++) {
    const nonce = base + k;
    hashCount++;
    if (hashwxHash(state, seed, nonce) <= target) {
      parentPort.postMessage({ type: 'found', nonce: nonce.toString() });
      process.exit(0);
    }
    if (Date.now() - lastReport > 2000) {
      lastReport = Date.now();
      parentPort.postMessage({ type: 'progress', attempts: hashCount });
      hashCount = 0;
    }
  }
}
