// Draws the Scarlit logo: a pixel flame whose hot core is three rising bars, on a dark ember tile.
// Writes docs/logo.svg and prints the <link rel="icon"> line that cli/assets.blood uses for the tab icon.
//
//   node tools/make-logo.mjs
import { writeFileSync } from "node:fs";

const SIZE = 16;

// The flame: for each row, the pixel spans it fills, [from, to] with both ends included.
const FLAME = [
  [[9, 9]],
  [[8, 9]],
  [[8, 10]],
  [[7, 10]],
  [[3, 3], [6, 11], [13, 13]],
  [[3, 4], [5, 13]],
  [[3, 12]],
  [[3, 12]],
  [[2, 13]],
  [[2, 13]],
  [[2, 13]],
  [[2, 13]],
  [[2, 13]],
  [[2, 13]],
  [[3, 12]],
  [[5, 10]],
];

// The core: three bars, two pixels wide, rising left to right and standing on row 13.
const BARS = [{ x: 4, height: 3 }, { x: 7, height: 5 }, { x: 10, height: 7 }];

const COLOURS = {
  edge: "#d4232b",
  body: "#ff4130",
  bar: "#ff9a3c",
  barTop: "#ffd56b",
};
const TILE = "#2b100d";

/** The 16 x 16 grid of colour names, or null where nothing is drawn. */
function grid() {
  const cells = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  FLAME.forEach((spans, y) => {
    for (const [from, to] of spans) {
      for (let x = from; x <= to; x++) cells[y][x] = x === from || x === to ? "edge" : "body";
    }
  });
  for (const { x, height } of BARS) {
    const top = 14 - height;
    for (let y = top; y <= 13; y++) {
      cells[y][x] = cells[y][x + 1] = y === top ? "barTop" : "bar";
    }
  }
  return cells;
}

/** One SVG path for each colour, joining pixels that sit side by side in a row. */
function paths(cells) {
  const out = {};
  cells.forEach((row, y) => {
    let x = 0;
    while (x < SIZE) {
      const colour = row[x];
      let end = x;
      while (end + 1 < SIZE && row[end + 1] === colour) end++;
      if (colour) out[colour] = (out[colour] ?? "") + `M${x} ${y}h${end - x + 1}v1h-${end - x + 1}z`;
      x = end + 1;
    }
  });
  return out;
}

/** The logo as SVG, with single quotes so it fits in an HTML attribute. */
function svg() {
  const shapes = Object.entries(paths(grid()))
    .map(([colour, d]) => `<path fill='${COLOURS[colour]}' d='${d}'/>`)
    .join("");
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128' shape-rendering='crispEdges'>` +
    `<rect width='128' height='128' rx='28' fill='${TILE}'/>` +
    `<rect x='0.5' y='0.5' width='127' height='127' rx='27.5' fill='none' stroke='#fff' stroke-opacity='0.06'/>` +
    `<g transform='translate(20 20) scale(5.5)'>${shapes}</g></svg>`;
}

/** The tab icon line. "#" becomes %23: a data URL needs it, and the page's raw string cannot hold "#. */
function iconLink(text) {
  return `<link rel="icon" href="data:image/svg+xml,${text.replaceAll("#", "%23")}">`;
}

const logo = svg();
writeFileSync(new URL("../docs/logo.svg", import.meta.url), logo + "\n");
console.log(iconLink(logo));
