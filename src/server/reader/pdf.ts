import { getDocumentProxy, getResolvedPDFJS } from "unpdf";
import { flagLabel, money, squash } from "./clean.ts";
import { MARK, MAYBE } from "./columns.ts";
import { isHeader, type Source, type Table, type Tables } from "./grid.ts";

/** A piece of text as the PDF draws it; factories' programs draw one table cell at a time. */
type Run = { x0: number; x1: number; y: number; h: number; text: string };
type Line = { page: number; y: number; runs: Run[]; price: boolean; source: Source; at: number };
type Span = [from: number, to: number];
type Box = { x0: number; y0: number; x1: number; y1: number };
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof getDocumentProxy>>["getPage"]>>;

export async function pdfPageCount(data: Uint8Array): Promise<number> {
  return (await getDocumentProxy(new Uint8Array(data), { verbosity: 0 })).numPages;
}

/** Where the page shows pictures: marks such as a drop or a flame are drawn, not written. */
async function pictures(page: Page): Promise<Box[]> {
  const { OPS } = await getResolvedPDFJS();
  const { fnArray, argsArray } = await page.getOperatorList();
  const boxes: Box[] = [];
  let m = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [];
  fnArray.forEach((op, i) => {
    if (op === OPS.save) stack.push(m);
    else if (op === OPS.restore) m = stack.pop() ?? m;
    else if (op === OPS.transform) {
      const [a, b, c, d, e, f] = argsArray[i] as number[];
      m = [
        m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d,
        m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5],
      ];
    } else if (op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject || op === OPS.paintImageMaskXObject) {
      const xs = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]];
      const ys = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]];
      boxes.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
    }
  });
  return boxes;
}

async function pageLines(page: Page, number: number) {
  const { items } = await page.getTextContent();
  const runs: Run[] = [];
  let open: Run | null = null;
  for (const item of items) {
    if (!("str" in item)) continue;
    const [x, y] = [item.transform[4], item.transform[5]];
    if (!item.str.trim()) {
      open = null; // the gap between two cells
      continue;
    }
    const h = item.height || Math.abs(item.transform[3]) || 8;
    // One word can be drawn in several pieces ("KUMA" + "Ş"): join those that touch.
    if (open && Math.abs(open.y - y) < h * 0.3 && x - open.x1 > -h * 0.6 && x - open.x1 < h * 0.16) {
      open.text += item.str;
      open.x1 = x + item.width;
    } else {
      open = { x0: x, x1: x + item.width, y, h, text: item.str };
      runs.push(open);
    }
  }
  const lines: Line[] = [];
  for (const run of runs.sort((a, b) => b.y - a.y || a.x0 - b.x0)) {
    const last = lines.at(-1);
    if (last && Math.abs(last.y - run.y) < run.h * 0.42) last.runs.push(run);
    else lines.push({ page: number, y: run.y, runs: [run], price: false, source: { page: number, parts: [], use: "text" }, at: 0 });
  }
  for (const line of lines) {
    line.runs.sort((a, b) => a.x0 - b.x0);
    line.source.parts = line.runs.map((r) => squash(r.text));
    line.price = line.runs.some((r, i) => {
      if (money(r.text)?.exact) return true;
      // "13" and "$" drawn apart.
      const next = line.runs[i + 1];
      return !!next && /^[$€₺]$/.test(next.text.trim()) && !!money(r.text);
    });
  }
  return lines;
}

/** "13" between "16,35" and "14,20": a price without decimals, known by where it stands. */
function alignedPrices(lines: Line[]) {
  const priced = lines.filter((l) => l.price);
  const exact = priced.flatMap((l) => l.runs.filter((r) => money(r.text)?.exact));
  if (exact.length < 5) return;
  const [top, bottom] = [priced[0].y, priced.at(-1)!.y];
  const most = Math.max(...exact.map((r) => money(r.text)!.amount));
  for (const line of lines) {
    if (line.price || line.y > top + 30 || line.y < bottom - 30 || !line.runs.some((r) => /\p{L}{2}/u.test(r.text))) continue;
    line.price = line.runs.some((r) => {
      const value = money(r.text);
      if (!value || value.amount <= 0 || value.amount > most * 3) return false;
      const aligned = exact.filter((e) => Math.abs(e.x1 - r.x1) < 2.5 || Math.abs(e.x0 - r.x0) < 2.5 || Math.abs(e.x0 + e.x1 - r.x0 - r.x1) < 5);
      return aligned.length >= exact.length * 0.3;
    });
  }
}

/** Columns are where text stands in (almost) no row in between. */
function findColumns(lines: Line[]): Span[] {
  const bins: number[] = [];
  for (const line of lines) {
    const seen = new Set<number>();
    for (const r of line.runs) for (let b = Math.floor(r.x0 * 2); b < Math.ceil(r.x1 * 2); b++) seen.add(b);
    for (const b of seen) bins[b] = (bins[b] ?? 0) + 1;
  }
  const noise = Math.floor(lines.length * 0.025);
  const spans: Span[] = [];
  let start = -1;
  for (let b = 0; b <= bins.length; b++) {
    const filled = (bins[b] ?? 0) > noise;
    if (filled && start < 0) start = b;
    if (!filled && start >= 0) {
      const last = spans.at(-1);
      // A hair's breadth is not a column gap.
      if (last && start / 2 - last[1] < 1) last[1] = b / 2;
      else spans.push([start / 2, b / 2]);
      start = -1;
    }
  }
  return spans;
}

const overlap = (r: Run, [a, b]: Span) => Math.min(r.x1, b) - Math.max(r.x0, a);

function place(runs: Run[], columns: Span[]): string[] {
  const cells: Run[][] = columns.map(() => []);
  for (const r of runs) {
    let best = -1;
    let most = 0;
    columns.forEach((c, i) => {
      const o = overlap(r, c);
      if (o > most) [best, most] = [i, o];
    });
    if (best >= 0) cells[best].push(r);
  }
  return cells.map((list) => squash(list.sort((a, b) => b.y - a.y || a.x0 - b.x0).map((r) => r.text).join(" ")));
}

type Block = { title: string; header: Line[]; lines: { line: Line; section: string; more: Line[] }[]; pictures: Map<number, Box[]> };

export async function pdfTables(data: Uint8Array): Promise<Tables> {
  const doc = await getDocumentProxy(new Uint8Array(data), { verbosity: 0 });
  const blocks: Block[] = [];
  let block: Block | null = null;
  const all: { n: number; page: Page; lines: Line[] }[] = [];
  const wraps = new Map<Line, Line[]>();
  const source: Source[] = [];

  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const lines = await pageLines(page, n);
    for (const line of lines) line.at = source.push(line.source) - 1;
    all.push({ n, page, lines });
    alignedPrices(lines);
  }
  // Prices without decimals or a currency: take lines of words that end in a number.
  if (all.reduce((sum, p) => sum + p.lines.filter((l) => l.price).length, 0) < 3)
    for (const { lines } of all)
      for (const l of lines)
        l.price = l.runs.length > 1 && !!money(l.runs.at(-1)!.text) && l.runs.some((r) => /\p{L}{2}/u.test(r.text));

  for (const { n, page, lines } of all) {
    const priced = lines.filter((l) => l.price);
    if (!priced.length) continue;
    const pitches = priced.slice(1).map((l, i) => priced[i].y - l.y).sort((a, b) => a - b);
    const pitch = pitches[Math.floor(pitches.length / 2)] ?? 14;

    const drawn = await pictures(page);

    let above: { text: string; line: Line }[] = [];
    let section = "";
    let fresh = true; // a new page continues the last block unless it brings its own heading
    const words = (list: typeof above) => list.map((a) => a.text).join(" ");
    for (const line of lines) {
      const texts = line.runs.map((r) => squash(r.text));
      if (texts.length === 1 && /^[-–]?\s*\d{1,3}\s*[-–]?$/.test(texts[0])) {
        line.source.use = "heading"; // a page or row number on its own
        continue;
      }
      if (line.price) {
        line.source.use = "row";
        if (!block) blocks.push((block = { title: words(above), header: [], lines: [], pictures: new Map() }));
        if (fresh && above.length && !block.header.length && !block.lines.length) block.title = words(above);
        // A page that goes on with the same table, under a heading of its own.
        else if (above.length && block.lines.length) section = words(above);
        block.lines.push({ line, section, more: [] });
        block.pictures.set(n, drawn);
        fresh = false;
        above = [];
        continue;
      }
      if (isHeader(texts)) {
        line.source.use = "heading";
        // "DISCOUNTED" over "PRICE": a heading drawn on two lines.
        const stacked = above.filter((a) => a.line.y - line.y < line.runs[0].h * 1.3);
        const title = [words(above.filter((a) => !stacked.includes(a))), section].filter(Boolean).join(" ");
        const last = block?.header;
        const same: boolean = !!last?.length && sameHeader(last, line) && (!title || block!.title === title || title.startsWith(block!.title) || key0(title) === key0(block!.title));
        if (block && !block.lines.length && block.header.length && Math.abs(block.header[0].y - line.y) < pitch * 1.6 && block.header[0].page === line.page) block.header.push(line);
        else if (!same) blocks.push((block = { title, header: [line, ...stacked.map((a) => a.line)], lines: [], pictures: new Map() }));
        above = [];
        section = "";
        fresh = false;
        continue;
      }
      // Part of a product's row (a cell that wraps), a section heading, or page furniture.
      const near = priced.filter((p) => Math.abs(p.y - line.y) < pitch * 0.58).sort((a, b) => Math.abs(a.y - line.y) - Math.abs(b.y - line.y))[0];
      if (near) {
        wraps.set(near, [...(wraps.get(near) ?? []), line]);
        line.source.row = near.at;
        continue;
      }
      const before = priced.some((p) => p.y > line.y);
      // The second line of a heading, right under the column names.
      if (block && !block.lines.length && block.header.length && block.header[0].page === n && block.header[0].y - line.y < line.runs[0].h * 1.6) {
        line.source.use = "heading";
        block.header.push(line);
      } else if (!before) {
        line.source.use = "title";
        above.push({ text: texts.join(" "), line });
      }
      else if (line.runs.length <= 2) section = texts.join(" ");
    }
  }
  for (const b of blocks) for (const l of b.lines) l.more = wraps.get(l.line) ?? [];
  return { tables: blocks.filter((b) => b.lines.length).map(toTable), source, pages: doc.numPages };
}

const key0 = (text: string) => text.replace(/[\d.\s]/g, "").toLowerCase();
const headText = (lines: Line[]) => lines.flatMap((l) => l.runs.map((r) => squash(r.text))).join("|");
const sameHeader = (a: Line[], b: Line) => headText(a) === headText([b]) || headText([a[0]]) === headText([b]);

function toTable(block: Block): Table {
  const merged = block.lines.map(({ line, more }) => ({ ...line, runs: [...line.runs, ...more.flatMap((m) => m.runs)] }));
  const headRuns = block.header.flatMap((l) => l.runs);
  const columns = findColumns(merged);
  // A column of pictures only has no text of its own; its heading says where it is.
  for (const r of headRuns)
    if (flagLabel(r.text) && !columns.some((c) => overlap(r, c) > 0)) columns.push([r.x0, r.x1]);
  columns.sort((a, b) => a[0] - b[0]);
  // "Column1": names Excel gives its own helper columns.
  let header = place(headRuns.filter((r) => !/^(Column\d+\s*)+$/.test(r.text.trim())), columns.map(widen(columns))).map((h) => squash(h.replace(/\bColumn\d*/g, " ")));
  const rows = merged.map((line, i) => {
    const cells = place(line.runs, columns);
    const boxes = (block.pictures.get(line.page) ?? []).filter((b) => b.y0 - 1 <= line.y + 3 && b.y1 + 1 >= line.y + 3);
    header.forEach((h, c) => {
      const middle = (columns[c][0] + columns[c][1]) / 2;
      if (flagLabel(h)) {
        const over = boxes.filter((b) => b.x0 <= middle && b.x1 >= middle);
        if (!over.length || !/^[\s\-–—.]*$/.test(cells[c])) return;
        // A small picture hides the "--" under it. A big one spans many rows, so "--" may well be meant.
        cells[c] = !cells[c] || over.some((b) => b.y1 - b.y0 < 30) ? MARK : MAYBE;
      } else if (/^(name|urun adi|product)$/i.test(h) && cells[c] && boxes.some((b) => b.x1 - b.x0 < 30 && b.x0 > columns[c][0] && b.x1 < columns[c][1] + 40 && b.y1 - b.y0 < 30))
        cells[c] += ` ${MARK}`;
    });
    return { page: line.page, section: block.lines[i].section, cells, line: line.at };
  });
  // "$" drawn on its own after every price is not a column.
  for (let c = header.length - 1; c > 0; c--) {
    const filled = rows.map((r) => r.cells[c]).filter(Boolean);
    if (!filled.length || header[c] || filled.filter((v) => /^([$€₺]|usd|eur|tl|cm|mt?)$/i.test(v)).length < filled.length * 0.9) continue;
    for (const r of rows) r.cells[c - 1] = squash(`${r.cells[c - 1]} ${r.cells[c]}`);
    for (const r of rows) r.cells.splice(c, 1);
    header = header.filter((_, i) => i !== c);
  }
  // Row numbers that stand too close to the names to form their own column.
  for (let c = 0; c < header.length; c++) {
    const numbered = rows.map((r) => /^(\d{1,3}) (.+)$/.exec(r.cells[c])).filter((m) => m !== null);
    if (numbered.length < rows.length * 0.85) continue;
    const numbers = numbered.map((m) => Number(m[1]));
    if (numbers.slice(1).filter((n, i) => n > numbers[i]).length < (numbers.length - 1) * 0.9) continue;
    for (const r of rows) r.cells[c] = r.cells[c].replace(/^\d{1,3} /, "");
    header[c] = squash(header[c].replace(/(^| )(S\.?)?NO( |$)/i, " "));
  }
  return { title: block.title, header, rows };
}

/** Headings may stick out of a narrow column: let each reach halfway to its neighbours. */
const widen = (columns: Span[]) => ([a, b]: Span, i: number): Span => [
  i ? (columns[i - 1][1] + a) / 2 : a - 40,
  i < columns.length - 1 ? (b + columns[i + 1][0]) / 2 : b + 40,
];
