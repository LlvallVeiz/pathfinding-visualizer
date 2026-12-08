/**
 * Binary-heap priority queue, implemented from scratch.
 *
 * Dijkstra and A* repeatedly need the frontier cell with the smallest key.
 * A binary heap gives O(log n) push/pop. The heap is a min-heap under the
 * supplied comparator: `compare(a, b) < 0` means `a` is extracted first.
 * Callers that need stable tie-breaking should include a sequence number in
 * their entries (the search algorithms do).
 */
export class BinaryHeap<T> {
  private items: T[] = [];
  private readonly compare: (a: T, b: T) => number;

  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare;
  }

  /** Number of entries currently in the heap. */
  get size(): number {
    return this.items.length;
  }

  /** True when the heap holds no entries. */
  get isEmpty(): boolean {
    return this.items.length === 0;
  }

  /** Smallest entry without removing it, or undefined when empty. */
  peek(): T | undefined {
    return this.items[0];
  }

  /** Insert an entry. O(log n). */
  push(item: T): void {
    this.items.push(item);
    this.bubbleUp(this.items.length - 1);
  }

  /** Remove and return the smallest entry, or undefined when empty. O(log n). */
  pop(): T | undefined {
    const top = this.items[0];
    if (top === undefined) return undefined;
    const last = this.items.pop() as T;
    if (this.items.length > 0) {
      this.items[0] = last;
      this.bubbleDown(0);
    }
    return top;
  }

  private bubbleUp(i: number): void {
    const items = this.items;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.compare(items[i], items[parent]) >= 0) break;
      const tmp = items[i];
      items[i] = items[parent];
      items[parent] = tmp;
      i = parent;
    }
  }

  private bubbleDown(i: number): void {
    const items = this.items;
    const n = items.length;
    for (;;) {
      const left = 2 * i + 1;
      const right = left + 1;
      let smallest = i;
      if (left < n && this.compare(items[left], items[smallest]) < 0) smallest = left;
      if (right < n && this.compare(items[right], items[smallest]) < 0) smallest = right;
      if (smallest === i) break;
      const tmp = items[i];
      items[i] = items[smallest];
      items[smallest] = tmp;
      i = smallest;
    }
  }
}
