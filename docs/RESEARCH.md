# Research notes — pathfinding-visualizer

This document records the sources the implementation is based on and the
design decisions that follow from them. Every claim below is tied to a
reference; the References section lists each source with its URL.

## 1. Problem model

A grid is a graph whose vertices are cells and whose edges connect
4-neighbours (orthogonal) or 8-neighbours (orthogonal + diagonal). Moving
into a cell costs `stepLength x terrainCost(cell)`, with stepLength 1
orthogonally and sqrt(2) diagonally. Because the entered cell's terrain is
charged, edge costs are directed: w(a->b) uses cost(b), w(b->a) uses
cost(a). A diagonal move may be forbidden when either orthogonal cell it
cuts across is a wall ("no corner cutting"); the JPS literature treats
corner-cutting and non-corner-cutting grids as distinct domains that need
different pruning rules, which is why this project makes the rule an
explicit option instead of hard-coding one convention [5].

## 2. Dijkstra's algorithm

Dijkstra's algorithm solves the single-source shortest-path problem on
graphs with non-negative edge weights; it was published in 1959 as "A Note
on Two Problems in Connexion with Graphs" [1][2]. The invariant that makes
it work: when the frontier vertex with the smallest tentative distance is
extracted, that distance is final, because any alternative route would have
to leave the settled set through a vertex whose distance is already at
least as large and edge weights are non-negative [2]. The implementation
stops when the goal is extracted and uses lazy deletion for stale heap
entries. Dijkstra is the project's optimality reference: every other
"optimal" algorithm is cross-checked against it in the test-suite.

## 3. A* and heuristics

A* (Hart, Nilsson & Raphael, 1968) extends Dijkstra by ordering the
frontier by f(n) = g(n) + h(n), where g is the known cost from the start
and h estimates the remaining cost to the goal [3][4]. With h = 0, A* is
exactly Dijkstra [4]. A* returns an optimal path when h is *admissible*
(h(n) never overestimates the true remaining cost h*(n)); the stronger
*consistency* property h(n) <= c(n, n') + h(n') additionally guarantees
that a vertex's g is final when first extracted, so no vertex is reopened
[4]. Admissibility and consistency were introduced as concepts in the
original 1968 work [3].

Standard grid heuristics are obstacle-free distances, and each is
admissible only for the movement model it matches [4][6][7]:

| heuristic | formula | admissible for |
|---|---|---|
| Manhattan | \|dx\| + \|dy\| | 4-connectivity (overestimates with sqrt(2) diagonals) |
| Octile | max(dx,dy) + (sqrt(2)-1)·min(dx,dy) | 8-connectivity; exact open-space cost |
| Chebyshev | max(\|dx\|, \|dy\|) | 8-connectivity (exact when diagonals cost 1) |
| Euclidean | sqrt(dx² + dy²) | both, but weaker than Manhattan/octile |
| Zero | 0 | any graph (A* becomes Dijkstra) |

One project-specific subtlety: on weighted terrain the geometric distances
must be scaled by the grid's minimum terrain cost, otherwise they can
overestimate when all terrain costs are below 1. All heuristics here take
that scale factor, and `checkHeuristic` audits admissibility empirically
against exact distances-to-goal. The audit correctly flags Manhattan on an
8-connected grid (max overestimate 5.2721 on an open 10x10 grid; see
examples/RESULTS.md).

## 4. Weighted A* and greedy best-first

Weighted A* orders the frontier by f(n) = g(n) + w·h(n) with w >= 1,
trading optimality for fewer expansions; for an admissible base heuristic
the returned cost is at most w times the optimal cost [8][9]. The
test-suite asserts that bound on seeded grids. Greedy best-first search is
the limiting case that orders by h alone: it rushes at the goal and often
expands few cells, but ignoring g means it can be lured into expensive
detours, so its paths are not optimal. Both are included so the
speed/optimality trade-off can be measured rather than asserted (batch
means in examples/RESULTS.md: on 50 random weighted grids greedy expanded
76.5 cells on average vs A*'s 162.4, at mean cost 87.267 vs the optimal
68.833).

## 5. Bidirectional search

Bidirectional Dijkstra runs one search forward from the start and one
backward from the goal over reversed edges [2]. Two details decide
correctness. First, mu — the best complete start-goal cost seen so far —
must be updated on every edge relaxation that touches the other search's
labels, because the optimal path may cross between the frontiers on an
edge whose endpoints are each settled by only one side. Second, the
search stops when the sum of the two frontier minima reaches mu, not when
the frontiers first touch; stopping at first contact can return a path
that is almost but not quite optimal [2]. The implementation follows both
rules, and traverses reversed edges with their true forward cost (terrain
of the entered cell), which matters on weighted grids.

Bidirectional A* here uses balanced potentials: the forward frontier is
ordered by g_f(v) + (h(v,goal) − h(v,start))/2 and the backward frontier
symmetrically, which keeps both searches goal-directed while preserving
the mu stopping rule under a consistent heuristic. Both bidirectional
variants are verified against Dijkstra on hundreds of seeded grids in the
test-suite (60 grids at 4-connectivity, 40 at 8-connectivity, plus the
validation command).

## 6. Jump Point Search — considered, deliberately not implemented

Jump Point Search (Harabor & Grastien, 2011) speeds up optimal A* on
uniform-cost grids by an order of magnitude or more by expanding only
"jump points" and skipping symmetric intermediate nodes; it needs no
preprocessing and no extra memory [10]. Its optimality proof, however,
rests on uniform step costs (1 orthogonal, sqrt(2) diagonal) [10], and the
corner-cutting variant needs adapted pruning rules [5]. This project's
grids are weighted, where JPS does not apply, so implementing it would
have meant a second, uniform-only search path. It is listed as future
work for uniform grids instead of being forced in at the expense of the
weighted-grid test coverage.

## 7. Maze generation

Recursive division is a "wall adder": start from an empty field, bisect it
with a wall containing a single passage, and recurse on both halves [11].
The implementation places rooms on odd coordinates, wall lines on even
coordinates, and each gap at a room row/column. That geometry is what
guarantees connectivity: a gap at an arbitrary cell can be sealed by a
later perpendicular wall, but a gap between two rooms cannot, because
rooms are never walled and sub-chamber walls never enter the dividing
wall's column. The recursive backtracker (randomised depth-first carving)
produces a perfect maze — exactly one path between any two rooms. Random
walls (independent per-cell probability) guarantees nothing and is used to
exercise the no-path behaviour and batch statistics. All generators use a
seeded mulberry32 RNG so every experiment is reproducible.

## 8. Verification strategy

- Hand-computed cases: open 3x3 (cost 4 at 4-connectivity, 2·sqrt(2) at
  8-connectivity), a weighted detour whose optimum (5) differs from the
  fewest-steps path (19), corner-cutting, sealed goal, start = goal.
- Cross-checks: A*, bidirectional Dijkstra and bidirectional A* must match
  Dijkstra's cost exactly on 100 seeded weighted grids; weighted A* must
  respect its bound; every returned path is re-checked by an independent
  path validator (contiguity, walls, recomputed cost).
- Heuristic audit: admissibility/consistency are checked against exact
  distances-to-goal computed by a separate reversed Dijkstra.
- Examples are generated by actually running the code
  (`npm run examples`); no output in README.md or examples/RESULTS.md is
  hand-written.

## References

1. E. W. Dijkstra, "A Note on Two Problems in Connexion with Graphs", *Numerische Mathematik* 1 (1959), 269–271 — https://abstractopedia.org/references/ref-957992efa36a/
2. "Dijkstra's algorithm" (including the bidirectional Dijkstra mu stopping rule) — https://en.wikipedia.org/wiki/Dijkstra's_algorithm
3. "A* search algorithm" (Hart, Nilsson & Raphael 1968; admissibility and consistency) — https://en.wikipedia.org/wiki/A*_search_algorithm
4. "Graph search II: A* and heuristics" — https://www.hsmuniversity.org/us/course/rob-350-motion-planning/lesson-4-graph-search-ii-a-and-heuristics
5. D. Harabor & A. Grastien, "The JPS Pathfinding System" (corner-cutting adaptation) — https://pathfinding.ai/pdf/harabor-grastien-socs12.pdf
6. "A* Pathfinding Algorithm — From Theory to JavaScript" (heuristic table) — https://www.mysimulator.uk/content/articles/a-star-pathfinding.html
7. "Lesson 20: A* Pathfinding" (Manhattan vs octile, corner cutting) — https://rays-python-gamedev.netlify.app/intermediate/lesson_20_astar
8. M. Likhachev, "Planning Techniques for Robotics: Search Algorithms, Heuristics, Backward A*, Weighted A* Search" (weighted A* epsilon bound) — http://www.cs.cmu.edu/~maxim/classes/robotplanning_sp25/lectures/heuristicsweightedsearch_16350_sp25.pdf
9. "Lesson 2: Heuristic Search (A*, D*, Anytime A*)" (weighted A* bound proof sketch) — https://mohammadijoo.github.io/CaaT_Academy/Lectures/Advanced_Robotics_Course/Chapter02/Lesson2.html
10. D. Harabor & A. Grastien, "Online Graph Pruning for Pathfinding on Grid Maps", AAAI 2011 — https://cdn.aaai.org/ojs/7994/7994-13-11522-1-2-20201228.pdf
11. J. Buck, "Maze Generation: Recursive Division" — https://weblog.jamisbuck.org/2011/1/12/maze-generation-recursive-division-algorithm
12. A. Patel, "Introduction to the A* Algorithm", Red Blob Games — https://www.redblobgames.com/pathfinding/a-star/introduction.html
