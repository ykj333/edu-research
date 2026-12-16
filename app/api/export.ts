import { Cite } from "@citation-js/core";
import "@citation-js/plugin-csl";
import "@citation-js/plugin-ris";
import "@citation-js/plugin-bibtex";
import ExcelJS from "exceljs";
import {
  Document,
  Paragraph,
  HeadingLevel,
  Packer,
  Footer,
  PageNumber,
  TextRun,
  Table,
  TableRow,
  TableCell,
  TableOfContents,
} from "docx";
import { Project, fields, values, outline, textOf, Reference } from "../model";
export async function generate(p: Project, format: string) {
  const records = p.papers.map((x) => ({
    id: x.id,
    type: "article-journal",
    title: x.title,
    author:
      x.names ||
      x.authors.map((name) => {
        if (/[가-힣]/.test(name)) return { literal: name };
        const parts = name.split(" ");
        return { family: parts.pop(), given: parts.join(" ") };
      }),
    issued: x.year ? { "date-parts": [[Number(x.year)]] } : undefined,
    "container-title": x.journal,
    volume: x.volume,
    issue: x.issue,
    page: x.page,
    DOI: x.doi || undefined,
  }));
  const library = new Cite(records);
  const file = (s: string | Buffer) =>
    new Response(typeof s === "string" ? s : new Uint8Array(s), {
      headers: {
        "Content-Disposition": 'attachment; filename="research.' + format + '"',
      },
    });
  if (format === "ris" || format === "bib")
    return file(library.format(format === "bib" ? "bibtex" : "ris"));
  const entries: [string, string][] = records.length
    ? library.format("bibliography", { template: "apa", asEntryArray: true })
    : [];
  const refs: Reference[] = entries.map(([id, line]) => {
    const year = line.match(/\((\d{4}[a-z])\)/)?.[1];
    let cite: string = library.format("citation", {
      template: "apa",
      entry: [id],
    });
    if (year) cite = cite.replace(/\d{4}(?=\))/, year);
    return {
      id,
      entry: line.trim(),
      cite,
      narrative: cite
        .replace(/^\((.*), ([^,]+)\)$/, "$1 ($2)")
        .replace(" & ", " and "),
    };
  });
  if (format === "refs") return Response.json(refs);
  const columns = [...fields, ...p.extra];
  const rows = [
    columns,
    ...p.papers.map((x) => columns.map((f) => values(x)[f] || "확인 불가")),
  ];
  if (format === "xlsx" || format === "csv") {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet("선행연구", {
      views: [{ state: "frozen", xSplit: 3, ySplit: 1 }],
    });
    sheet.addRows(
      rows.map((row) =>
        row.map((x) => (format === "csv" && /^[=+@\-]/.test(x) ? "'" + x : x)),
      ),
    );
    sheet.columns.forEach((c) => {
      c.width = 28;
      c.alignment = { wrapText: true, vertical: "top" };
    });
    sheet.getRow(1).font = { bold: true, color: { argb: "FF08776F" } };
    return file(
      Buffer.from(
        format === "xlsx"
          ? await book.xlsx.writeBuffer()
          : await book.csv.writeBuffer({
              formatterOptions: { writeBOM: true },
            }),
      ),
    );
  }
  const sections = outline(p)
    .filter((k) => p.draft[k])
    .map((k) => [k, textOf(p.draft[k])]);
  const bibliography = refs.map((r) => r.entry);
  if (format === "md")
    return file(
      [
        "# " + p.name,
        ...sections.map(([k, v]) => "## " + k + "\n\n" + v),
        "## 참고문헌",
        ...bibliography,
      ].join("\n\n"),
    );
  const heading = (text: string) =>
    new Paragraph({ text, heading: HeadingLevel.HEADING_1 });
  const doc = new Document({
    features: { updateFields: true },
    styles: {
      default: {
        document: {
          run: { font: "맑은 고딕", size: 22 },
          paragraph: { spacing: { line: 390, after: 140 } },
        },
      },
    },
    sections: [
      {
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [new TextRun({ children: [PageNumber.CURRENT] })],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({ text: p.name, heading: HeadingLevel.TITLE }),
          new TableOfContents("목차", {
            hyperlink: true,
            headingStyleRange: "1-2",
          }),
          ...sections.flatMap(([k, v]) => [
            heading(k),
            ...v.split("\n").map((text) => new Paragraph(text)),
          ]),
          heading("참고문헌"),
          ...bibliography.map(
            (text) =>
              new Paragraph({ text, indent: { left: 720, hanging: 720 } }),
          ),
          ...p.papers.flatMap((x, i) => [
            heading("분석표 " + (i + 1)),
            new Table({
              rows: columns.map(
                (k, j) =>
                  new TableRow({
                    children: [k, rows[i + 1][j]].map(
                      (text) =>
                        new TableCell({ children: [new Paragraph(text)] }),
                    ),
                  }),
              ),
            }),
          ]),
        ],
      },
    ],
  });
  return file(await Packer.toBuffer(doc));
}
