import { key } from "./clean.ts";

/** A block of rows that share the same columns. */
export type Table = {
  /** Text printed above the table: title, date. */
  title: string;
  header: string[];
  /** `line`: which line of the file the row comes from. */
  rows: { page: number; section: string; cells: string[]; line: number }[];
};

/** One line of the file as it stands there. */
export type Source = {
  page: number;
  parts: string[];
  /** What the line was taken for; "text" is everything that is neither a product nor a heading. */
  use: "row" | "heading" | "title" | "text";
  /** Set when the line continues a product: the line it belongs to. */
  row?: number;
};

export type Tables = { tables: Table[]; source: Source[]; pages: number };

const HEADINGS =
  /^(no|s no|sno|sira no|sira|nr|name|product|product name|urun adi|urun|kalite adi|kalite|desen|model|article|artikul|code|kod|urun kodu|width|en|en cm|eni|genislik|price|prices|fiyat|fiyati|fiyat usd|pesin|pesin fiyat|cash price|top|top fiyati|top price|kesim|kesim fiyati|cut price|discounted|discounted price|composition|kompozisyon|icerik|type|cins|urun cinsi|origin|gramaj|gramaj m|gramaj m2|usage|notes|teflon|pet|fr|light|1 roll m|qiymet|mehsul|terkib|наименование|цена|ширина|состав|артикул)$/;

/** A line that names columns instead of listing a product. */
export const isHeader = (cells: string[]) => {
  const filled = cells.map(key).filter(Boolean);
  const hits = filled.filter((c) => HEADINGS.test(c) || /^(cash price|price|fiyat|qiymet)\b/.test(c)).length;
  return hits >= 2 && hits >= filled.length * 0.6;
};
