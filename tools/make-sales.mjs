// Made-up monthly sales for the dashboard demo: 4 regions, 3 products, 2025 and 2026.
// The same seed gives the same file: node tools/make-sales.mjs > examples/dashboard/sales.csv
let seed = 20261229;
const random = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const regions = { North: [1.0, 1.12], South: [0.85, 1.06], East: [0.7, 1.19], West: [1.1, 0.95] };
const products = { Bikes: [48, 640], Scooters: [36, 380], Parts: [240, 28] };
const lines = ["Month,Region,Product,Orders,Revenue"];
for (const year of [2025, 2026]) {
  for (let m = 1; m <= 12; m++) {
    const season = 1 + 0.35 * Math.sin(((m - 4) / 12) * 2 * Math.PI);
    for (const [region, [size, growth]] of Object.entries(regions)) {
      const trend = year === 2025 ? 1 : growth * (1 + (m - 6) * 0.004);
      for (const [product, [orders, price]] of Object.entries(products)) {
        const n = Math.round(orders * size * season * trend * (0.9 + 0.2 * random()));
        const revenue = Math.round(n * price * (0.95 + 0.1 * random()));
        lines.push(`${year}-${String(m).padStart(2, "0")},${region},${product},${n},${revenue}`);
      }
    }
  }
}
process.stdout.write(lines.join("\n") + "\n");
