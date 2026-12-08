import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { BinaryHeap, Rng } = require("../dist/index.js");

test("heap pops in ascending order", () => {
  const heap = new BinaryHeap((a, b) => a - b);
  for (const v of [5, 1, 9, 3, 7, 3, 0, 8]) heap.push(v);
  const out = [];
  while (!heap.isEmpty) out.push(heap.pop());
  assert.deepEqual(out, [0, 1, 3, 3, 5, 7, 8, 9]);
});

test("heap handles interleaved push/pop and empty pops", () => {
  const heap = new BinaryHeap((a, b) => a.key - b.key || a.seq - b.seq);
  assert.equal(heap.pop(), undefined);
  assert.equal(heap.peek(), undefined);
  heap.push({ key: 2, seq: 0 });
  heap.push({ key: 1, seq: 1 });
  assert.equal(heap.peek().key, 1);
  assert.equal(heap.pop().key, 1);
  heap.push({ key: 0, seq: 2 });
  heap.push({ key: 2, seq: 3 });
  assert.equal(heap.pop().seq, 2);
  assert.equal(heap.pop().seq, 0); // tie on key 2 broken by seq
  assert.equal(heap.pop().seq, 3);
  assert.equal(heap.size, 0);
});

test("heap matches sorted order on 500 seeded values", () => {
  const rng = new Rng(1234);
  const values = Array.from({ length: 500 }, () => rng.int(10000));
  const heap = new BinaryHeap((a, b) => a - b);
  for (const v of values) heap.push(v);
  const out = [];
  while (!heap.isEmpty) out.push(heap.pop());
  assert.deepEqual(out, [...values].sort((a, b) => a - b));
});

test("rng is deterministic per seed and stays in range", () => {
  const a = new Rng(42);
  const b = new Rng(42);
  for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
  const c = new Rng(7);
  for (let i = 0; i < 1000; i++) {
    const v = c.int(6);
    assert.ok(v >= 0 && v < 6);
  }
  assert.throws(() => c.int(0));
});
