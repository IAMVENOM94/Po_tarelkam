import { zipSync, strToU8 } from "./zip.js";
import qrcode from "./qrcode.js";
const xml = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export function workbook(records) {
  const rel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const relationship = (type, to) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
    rel +
    "/" +
    type +
    '" Target="' +
    to +
    '"/></Relationships>';
  const data = records
    .map(
      (row, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        row
          .map((value, j) => {
            const cell = '<c r="' + String.fromCharCode(65 + j) + (i + 1) + '"';
            return typeof value === "number"
              ? cell + "><v>" + value + "</v></c>"
              : cell + ' t="inlineStr"><is><t>' + xml(value) + "</t></is></c>";
          })
          .join("") +
        "</row>",
    )
    .join("");
  return zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(relationship("officeDocument", "xl/workbook.xml")),
    "xl/workbook.xml": strToU8(
      '<workbook xmlns="' +
        main +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="Обеды" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      relationship("worksheet", "worksheets/sheet1.xml"),
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      '<worksheet xmlns="' +
        main +
        '"><cols><col min="1" max="10" width="24" customWidth="1"/></cols><sheetData>' +
        data +
        "</sheetData></worksheet>",
    ),
  });
}
export function download(records) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([workbook(records)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  a.download = "Po_tarelkam.xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export function printSheet(heading, rows, order) {
  const sheet = document.createElement("div");
  sheet.className = "paper";
  const title = document.createElement("h1");
  title.textContent = heading;
  sheet.append(title);
  if (order) {
    const code = qrcode(0, "M");
    code.addData("PLATES:" + order.id);
    code.make();
    const qr = document.createElement("div");
    qr.innerHTML = code.createSvgTag(4, 12);
    sheet.append(qr);
  }
  for (const text of rows) {
    const p = document.createElement("p");
    p.textContent = text;
    sheet.append(p);
  }
  document.body.append(sheet);
  try {
    window.print();
  } finally {
    sheet.remove();
  }
}
