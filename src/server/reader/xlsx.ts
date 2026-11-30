import readXlsxFile from "read-excel-file/node";
import { money, squash } from "./clean.ts";
import { isHeader, type Source, type Table, type Tables } from "./grid.ts";

const cellText = (cell: unknown) => (cell === null || cell === undefined ? "" : squash(String(cell)));

/** Every sheet, cut into tables wherever a new line of column names appears. */
export async function xlsxTables(data: Buffer): Promise<Tables> {
  const tables: Table[] = [];
  const source: Source[] = [];
  let page = 0;
  for (const sheet of await readXlsxFile(data)) {
    page++;
    let above: string[] = [];
    let table: Table | null = null;
    const lines = sheet.data.map((raw) => raw.map(cellText)).filter((cells) => cells.some(Boolean));
    for (const [at, cells] of lines.entries()) {
      const filled = cells.filter(Boolean);
      const here: Source = { page, parts: filled, use: "row" };
      source.push(here);
      if (isHeader(cells)) {
        here.use = "heading";
        const title = above.join(" ");
        if (table && table.header.join("|") === cells.join("|") && (!title || title === table.title)) {
          // The same heading repeated for printing.
        } else tables.push((table = { title, header: cells, rows: [] }));
        above = [];
        continue;
      }
      if (filled.length === 1 && !money(filled[0])?.exact && !(table && onlyName(cells, table, lines[at + 1]))) {
        here.use = table ? "text" : "title";
        above.push(filled[0]);
        continue;
      }
      if (!table) {
        if (!filled.some((c) => money(c))) {
          here.use = "title";
          above.push(...filled);
          continue;
        }
        tables.push((table = { title: above.join(" "), header: cells.map(() => ""), rows: [] }));
      }
      table.rows.push({ page, section: above.join(" "), cells, line: source.length - 1 });
      above = [];
    }
  }
  return { tables: tables.filter((t) => t.rows.length), source, pages: page };
}

/** A product whose price cell was left empty, not a heading or a remark: it stands where the other names do. */
const onlyName = (cells: string[], table: Table, next: string[] | undefined) => {
  const column = cells.findIndex(Boolean);
  const text = cells[column];
  if (!next || isHeader(next) || /\d{2}[./]\d{2}[./]\d{4}|[.!:]$/.test(text) || text.split(" ").length > 4) return false;
  return table.rows.length > 0 && table.rows.filter((r) => r.cells[column]).length >= table.rows.length * 0.8 && text.length < 40;
};
