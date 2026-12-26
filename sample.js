// Illustrative data written for this page. It is not output from GraphMind.
export const question = 'Why does a page fault slow a program down?';
export const passages = [
  { id: 'A', source: 'OS notes, p. 41', text: 'A page fault happens when a program needs data that is not in memory.' },
  { id: 'B', source: 'OS notes, p. 42', text: 'Fetching the missing data from disk takes far longer than reading memory, so the process waits.' },
  { id: 'C', source: 'Lab handout, p. 3', text: 'Write the page number on each page. Report any program fault to the lab assistant.' },
  { id: 'D', source: 'Lecture 7, slide 12', text: 'When faults are frequent, the system spends more time moving data than running code. This is thrashing.' },
  { id: 'E', source: 'Architecture notes, p. 18', text: 'A cache keeps recently used data close to the processor.' },
];
// Set by hand: the browser runs no embedding model or cross-encoder.
export const semantic = ['A', 'B', 'D', 'E', 'C'];
export const reranked = ['B', 'A', 'D', 'E', 'C'];
