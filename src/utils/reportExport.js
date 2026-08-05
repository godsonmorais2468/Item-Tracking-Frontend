import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";

// Above this many combined rows, a PDF report gets cramped/multi-page in an
// unhelpful way — Excel handles arbitrarily large exports better, so PDF
// export is disabled past this point and the user is pointed at Excel.
export const PDF_ROW_LIMIT = 60;

const GOLD = [212, 175, 55];
const GOLD_ARGB = "FFD4AF37";
const INK = [20, 18, 13];
const INK_ARGB = "FF14120D";
const MUTED = [120, 120, 120];
const BORDER = [225, 220, 205];

// jsPDF's built-in fonts (Helvetica/Times/Courier) only support WinAnsi
// encoding — the ₹ glyph silently renders as a broken superscript. Rather
// than embed a custom Unicode font just for one symbol, every international
// finance report convention already solves this the same way: put the
// currency code in the column header ("Value (INR)") and keep the cells as
// plain grouped digits. Reads cleanly everywhere, no font work needed.
function formatCell(value, type) {
  if (value === null || value === undefined || value === "") return "—";
  switch (type) {
    case "int":
      return Number(value).toLocaleString("en-IN");
    case "weight":
      return `${Number(value).toFixed(2)} g`;
    case "currency":
      return Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 });
    default:
      return String(value);
  }
}

function sumColumn(rows, key) {
  return rows.reduce((acc, r) => acc + (Number(r[key]) || 0), 0);
}

// Fetched and downscaled once per session, then cached — every export
// reuses the same small PNG instead of re-fetching /logo.png (a 1200px+
// source image meant for app icons/favicons) on every click. Embedding it
// at source resolution measured ~4.7MB added to a one-row PDF; resizing to
// a 96px thumbnail first (still crisp at the ~16mm print size it's shown
// at) keeps that overhead in the tens-of-KB range instead.
const LOGO_THUMB_SIZE = 96;
let logoBytesPromise = null;
function loadLogoBytes() {
  if (!logoBytesPromise) {
    logoBytesPromise = fetch("/logo.png")
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => (blob ? resizeImageToPngBuffer(blob, LOGO_THUMB_SIZE) : null))
      .catch(() => null);
  }
  return logoBytesPromise;
}

function resizeImageToPngBuffer(blob, size) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      canvas.getContext("2d").drawImage(img, 0, 0, size, size);
      canvas.toBlob((thumbBlob) => {
        URL.revokeObjectURL(url);
        if (!thumbBlob) return reject(new Error("Logo resize failed"));
        thumbBlob.arrayBuffer().then(resolve, reject);
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Logo failed to load"));
    };
    img.src = url;
  });
}

function arrayBufferToDataUrl(buffer, mime = "image/png") {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `data:${mime};base64,${btoa(binary)}`;
}

function buildTotalsRow(columns, rows) {
  return columns.map((col, i) => {
    if (i === 0) return "TOTAL";
    if (!col.summable) return "";
    return formatCell(sumColumn(rows, col.key), col.type);
  });
}

function drawPdfHeader(doc, { title, subtitle, meta, generatedAt, logoDataUrl }) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const bannerHeight = 28;

  doc.setFillColor(...INK);
  doc.rect(0, 0, pageWidth, bannerHeight, "F");

  // Logo sits in its own square on the left; title/subtitle shift right to
  // clear it rather than overlapping — same letterhead treatment either way
  // if the logo failed to load (logoDataUrl is null, the text just starts
  // at the original left margin instead).
  const logoSize = 16;
  const textStartX = logoDataUrl ? 14 + logoSize + 4 : 14;
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", 14, (bannerHeight - logoSize) / 2, logoSize, logoSize);
  }

  doc.setTextColor(...GOLD);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("LUXORA TRACK", textStartX, 13);

  doc.setTextColor(225, 225, 225);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Premium Jewellery Item Tracking System", textStartX, 20);

  // Generated date/time — right-aligned in the same banner, letterhead-style.
  doc.setTextColor(200, 200, 200);
  doc.setFontSize(8);
  doc.text("Generated", pageWidth - 14, 11, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...GOLD);
  doc.text(
    generatedAt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    pageWidth - 14,
    17,
    { align: "right" }
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(200, 200, 200);
  doc.text(
    generatedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    pageWidth - 14,
    22,
    { align: "right" }
  );

  let y = bannerHeight + 11;
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(title, 14, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  y += 6.5;
  doc.text(subtitle, 14, y);

  // Meta info box — a clean bordered strip instead of loose stacked text.
  y += 5;
  const boxTop = y;
  const boxHeight = 6.3 * meta.length + 5;
  doc.setDrawColor(...BORDER);
  doc.setFillColor(250, 248, 242);
  doc.roundedRect(14, boxTop, pageWidth - 28, boxHeight, 1.5, 1.5, "FD");

  doc.setFontSize(8.7);
  let metaY = boxTop + 6;
  meta.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    doc.text(`${label}:`, 18, metaY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(60, 60, 60);
    doc.text(String(value), 18 + doc.getTextWidth(`${label}: `) + 1, metaY);
    metaY += 6.3;
  });

  return boxTop + boxHeight + 10;
}

function drawPdfFooter(doc, generatedAt) {
  const pageCount = doc.internal.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER);
    doc.line(14, pageHeight - 14, pageWidth - 14, pageHeight - 14);
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(`Generated ${generatedAt.toLocaleString("en-GB")} · Page ${i} of ${pageCount}`, 14, pageHeight - 9);
    doc.text("LUXORA TRACK — Confidential", pageWidth - 14, pageHeight - 9, { align: "right" });
  }
}

// Wide tables (e.g. the 14-column Opening Stock Edit Log) squeeze every
// header/cell into a sliver of column width in portrait, which forces
// autoTable to break each word onto its own line — the "misaligned" look.
// Switching to landscape and stepping font/padding down as column count
// grows keeps every column readable instead.
function maxColumnCount(sections) {
  return sections.reduce((max, s) => Math.max(max, s.columns.length), 0);
}

function tableStyleForColumnCount(colCount) {
  if (colCount <= 8) return { fontSize: 8.3, cellPadding: 2.2 };
  if (colCount <= 11) return { fontSize: 7.3, cellPadding: 1.8 };
  return { fontSize: 6.5, cellPadding: 1.4 };
}

/**
 * sections: [{ heading, columns: [{key,label,type,summable}], rows: object[] }]
 * Renders one autoTable per section, right-aligned numeric columns, a bold
 * TOTAL row, in order, stacked on the page. Tables with many columns are
 * rendered in landscape (see tableStyleForColumnCount) so headers/cells stay
 * legible instead of wrapping one word per line.
 */
export async function exportMovementReportPdf({ title, subtitle, meta, sections, filename }) {
  const orientation = maxColumnCount(sections) >= 12 ? "landscape" : "portrait";
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation });
  const generatedAt = new Date();
  const logoBytes = await loadLogoBytes();
  const logoDataUrl = logoBytes ? arrayBufferToDataUrl(logoBytes) : null;
  let cursorY = drawPdfHeader(doc, { title, subtitle, meta, generatedAt, logoDataUrl });

  const pageWidth = doc.internal.pageSize.getWidth();

  sections.forEach((section) => {
    if (section.rows.length === 0) return;

    // Section heading with a small gold accent bar, like a letterhead rule.
    doc.setFillColor(...GOLD);
    doc.rect(14, cursorY - 4, 3, 4.5, "F");
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    doc.text(section.heading, 19, cursorY);

    const body = section.rows.map((row) => section.columns.map((col) => formatCell(row[col.key], col.type)));
    const totalsRow = buildTotalsRow(section.columns, section.rows);

    const columnStyles = {};
    section.columns.forEach((col, i) => {
      if (col.type === "int" || col.type === "weight" || col.type === "currency") {
        columnStyles[i] = { halign: "right" };
      }
    });

    const { fontSize, cellPadding } = tableStyleForColumnCount(section.columns.length);

    autoTable(doc, {
      startY: cursorY + 3,
      head: [section.columns.map((c) => c.label)],
      body,
      foot: [totalsRow],
      theme: "grid",
      styles: { fontSize, cellPadding, lineColor: BORDER, lineWidth: 0.1 },
      headStyles: { fillColor: GOLD, textColor: INK, fontStyle: "bold", halign: "left" },
      footStyles: { fillColor: [245, 240, 225], textColor: INK, fontStyle: "bold" },
      columnStyles,
      margin: { left: 14, right: 14 },
      tableWidth: pageWidth - 28,
    });

    cursorY = doc.lastAutoTable.finalY + 12;
  });

  if (sections.every((s) => s.rows.length === 0)) {
    doc.setFontSize(10);
    doc.setTextColor(...MUTED);
    doc.text("No movements match the selected filters.", 14, cursorY);
  }

  drawPdfFooter(doc, generatedAt);
  doc.save(filename);
}

function triggerBrowserDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * sheets: [{ name, heading, columns: [{key,label,type,summable}], rows: object[] }]
 * Uses exceljs (not the community "xlsx" package, which silently drops all
 * cell styling on write) so the header band genuinely matches the PDF's
 * gold-on-ink color scheme rather than rendering as plain unstyled text.
 */
export async function exportMovementReportExcel({ title = "LUXORA TRACK", subtitle, meta, sheets, filename }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "LUXORA TRACK";
  workbook.created = new Date();
  const generatedAt = workbook.created;

  const goldFill = { type: "pattern", pattern: "solid", fgColor: { argb: GOLD_ARGB } };
  const inkFill = { type: "pattern", pattern: "solid", fgColor: { argb: INK_ARGB } };
  const totalsFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F0E1" } };
  const metaFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFAF8F2" } };
  const metaBorderStyle = { style: "thin", color: { argb: "FFE1DCCD" } };

  const logoBytes = await loadLogoBytes();
  // addImage() returns the buffer's index, which is 0 for the first image in
  // the workbook — a plain truthy check on that would treat "no logo" and
  // "logo at index 0" as the same thing, so every downstream check below
  // compares against null explicitly instead.
  const logoImageId = logoBytes ? workbook.addImage({ buffer: logoBytes, extension: "png" }) : null;
  const hasLogo = logoImageId !== null;
  // Text indents past where the floating logo sits so the two don't overlap
  // — same "logo box, then title" letterhead layout as the PDF header.
  const titleIndent = hasLogo ? 4 : 0;

  sheets.forEach((sheetDef) => {
    const columns = sheetDef.columns;
    const colCount = columns.length;
    // Same letterhead split as the PDF banner: title/subtitle on the left,
    // "Generated <date>/<time>" right-aligned on the right, sharing the
    // ink-fill band. With very few columns there's no room to split, so the
    // generated stamp falls back to its own line under the meta box instead.
    const canSplitBanner = colCount >= 3;
    const rightColStart = canSplitBanner ? Math.max(2, colCount - 1) : null;
    const ws = workbook.addWorksheet(sheetDef.name.slice(0, 31));

    if (hasLogo) {
      ws.addImage(logoImageId, {
        tl: { col: 0.08, row: 0.08 },
        ext: { width: 34, height: 34 },
      });
    }

    if (canSplitBanner) {
      ws.mergeCells(1, 1, 1, rightColStart - 1);
    } else {
      ws.mergeCells(1, 1, 1, colCount);
    }
    const titleCell = ws.getCell(1, 1);
    titleCell.value = title;
    titleCell.fill = inkFill;
    titleCell.font = { bold: true, size: 16, color: { argb: GOLD_ARGB } };
    titleCell.alignment = { vertical: "middle", indent: titleIndent };
    ws.getRow(1).height = 26;

    if (canSplitBanner) {
      ws.mergeCells(2, 1, 2, rightColStart - 1);
    } else {
      ws.mergeCells(2, 1, 2, colCount);
    }
    const subCell = ws.getCell(2, 1);
    subCell.value = "Premium Jewellery Item Tracking System";
    subCell.fill = inkFill;
    subCell.font = { italic: true, size: 10, color: { argb: "FFE0E0E0" } };
    subCell.alignment = { indent: titleIndent };

    // Right-hand "Generated" stamp inside the ink banner, mirroring the
    // PDF header's top-right block (label row, bold gold date+time row).
    for (let row = 1; row <= 2; row++) {
      for (let col = canSplitBanner ? rightColStart : 1; col <= colCount; col++) {
        if (!canSplitBanner) break;
        ws.getCell(row, col).fill = inkFill;
      }
    }
    if (canSplitBanner) {
      ws.mergeCells(1, rightColStart, 1, colCount);
      const genLabelCell = ws.getCell(1, rightColStart);
      genLabelCell.value = "Generated";
      genLabelCell.font = { size: 8, color: { argb: "FFC8C8C8" } };
      genLabelCell.alignment = { vertical: "middle", horizontal: "right" };

      ws.mergeCells(2, rightColStart, 2, colCount);
      const genValueCell = ws.getCell(2, rightColStart);
      genValueCell.value =
        `${generatedAt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}` +
        `  ${generatedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
      genValueCell.font = { bold: true, size: 9.5, color: { argb: GOLD_ARGB } };
      genValueCell.alignment = { horizontal: "right" };
    }

    let r = 4;
    ws.mergeCells(r, 1, r, colCount);
    const headingCell = ws.getCell(r, 1);
    headingCell.value = sheetDef.heading || sheetDef.name;
    headingCell.font = { bold: true, size: 13, color: { argb: INK_ARGB } };
    r++;

    if (subtitle) {
      ws.mergeCells(r, 1, r, colCount);
      const stCell = ws.getCell(r, 1);
      stCell.value = subtitle;
      stCell.font = { italic: true, size: 9, color: { argb: "FF787878" } };
      r++;
    }

    if (!canSplitBanner) {
      ws.mergeCells(r, 1, r, colCount);
      const genCell = ws.getCell(r, 1);
      genCell.value =
        `Generated ${generatedAt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}` +
        ` ${generatedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
      genCell.font = { italic: true, size: 8, color: { argb: "FF9A9A9A" } };
      genCell.alignment = { horizontal: "right" };
      r++;
    }
    r++;

    // Meta box — bordered light-fill strip, same letterhead treatment as
    // the PDF's rounded meta rectangle.
    meta.forEach(([label, value], i) => {
      ws.getCell(r, 1).value = `${label}:`;
      ws.getCell(r, 1).font = { bold: true, size: 9 };
      ws.getCell(r, 2).value = String(value);
      ws.getCell(r, 2).font = { size: 9 };
      for (let col = 1; col <= colCount; col++) {
        const cell = ws.getCell(r, col);
        cell.fill = metaFill;
        cell.border = {
          top: i === 0 ? metaBorderStyle : undefined,
          bottom: i === meta.length - 1 ? metaBorderStyle : undefined,
          left: col === 1 ? metaBorderStyle : undefined,
          right: col === colCount ? metaBorderStyle : undefined,
        };
      }
      r++;
    });
    r++;

    const headerRowIdx = r;
    columns.forEach((col, i) => {
      const cell = ws.getCell(headerRowIdx, i + 1);
      cell.value = col.label;
      cell.fill = goldFill;
      cell.font = { bold: true, color: { argb: INK_ARGB } };
      cell.alignment = { horizontal: col.type === "text" ? "left" : "right", vertical: "middle" };
      cell.border = { bottom: { style: "thin", color: { argb: "FFB8941F" } } };
    });
    ws.getRow(headerRowIdx).height = 18;
    r++;

    sheetDef.rows.forEach((row) => {
      columns.forEach((col, i) => {
        const cell = ws.getCell(r, i + 1);
        const raw = row[col.key];
        if (col.type === "int") {
          cell.value = Number(raw) || 0;
          cell.alignment = { horizontal: "right" };
        } else if (col.type === "weight") {
          cell.value = Number(raw) || 0;
          cell.numFmt = '0.00" g"';
          cell.alignment = { horizontal: "right" };
        } else if (col.type === "currency") {
          cell.value = Number(raw) || 0;
          cell.numFmt = "#,##0";
          cell.alignment = { horizontal: "right" };
        } else {
          cell.value = raw ?? "—";
          // A handful of columns (e.g. "Date & Time" pairing Opening and
          // Closing) pack two lines into one cell via "\n" — wrap so Excel
          // actually renders the line break instead of showing it flattened.
          if (typeof raw === "string" && raw.includes("\n")) {
            cell.alignment = { horizontal: "left", vertical: "top", wrapText: true };
          }
        }
      });
      r++;
    });

    columns.forEach((col, i) => {
      const cell = ws.getCell(r, i + 1);
      if (i === 0) {
        cell.value = "TOTAL";
      } else if (col.summable) {
        cell.value = sumColumn(sheetDef.rows, col.key);
        if (col.type === "weight") cell.numFmt = '0.00" g"';
        if (col.type === "currency") cell.numFmt = "#,##0";
      }
      cell.font = { bold: true };
      cell.fill = totalsFill;
      cell.alignment = { horizontal: i === 0 ? "left" : "right" };
    });

    ws.columns = columns.map((c) => ({ width: c.type === "text" ? 18 : 14 }));
  });

  // Exported report is a point-in-time snapshot, not a working sheet — lock
  // every cell (exceljs default) and protect each sheet so recipients can
  // view/copy/print but not edit the numbers in place. No password: this
  // is a read-only guard, not a secrecy measure.
  await Promise.all(workbook.worksheets.map((ws) => ws.protect("", { selectLockedCells: true, selectUnlockedCells: true })));

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerBrowserDownload(blob, filename);
}
