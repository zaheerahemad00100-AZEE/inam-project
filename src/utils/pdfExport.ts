import { type jsPDF } from 'jspdf';
import { StudentResult } from '../types';

async function buildMarksheetDocument(result: StudentResult): Promise<{
  doc: jsPDF;
  filename: string;
}> {
  const [{ jsPDF: JsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new JsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;

  // Top blue institutional accent bar
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 4, 'F');

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(37, 99, 235);
  doc.text("NANDED EDUCATION SOCIETY'S SCIENCE COLLEGE, NANDED", margin, 18);

  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('Statement of Marks', margin, 26);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Department of Computer Science · Third Year B.Sc. Computer Science (TYCS)', margin, 32);

  // Result status badge on right side of header
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Result Status', pageWidth - margin, 20, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  if (result.isPass) {
    doc.setTextColor(4, 120, 87);
    doc.text('PASS', pageWidth - margin, 27, { align: 'right' });
  } else {
    doc.setTextColor(185, 28, 28);
    doc.text('FAIL', pageWidth - margin, 27, { align: 'right' });
  }

  // Divider line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, 37, pageWidth - margin, 37);

  // Student Details Box
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, 42, pageWidth - margin * 2, 20, 2, 2, 'FD');

  const colWidth = (pageWidth - margin * 2) / 4;
  const details = [
    { label: 'Student Name', value: result.student.name },
    { label: 'Roll Number', value: result.student.rollNo },
    { label: 'Division', value: `Division ${result.student.division}` },
    { label: 'Semester', value: result.student.semester },
  ];

  details.forEach((item, index) => {
    const x = margin + 4 + index * colWidth;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label, x, 49);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(item.value, x, 56, { maxWidth: colWidth - 6 });
  });

  // Subject-wise Marks Table
  const tableBody = result.subjectMarks.map((item) => [
    item.subject.name,
    String(item.subject.maxMarks),
    String(item.subject.passingMarks),
    String(item.obtained),
    item.isPass ? 'Pass' : 'Fail',
  ]);

  autoTable(doc, {
    startY: 68,
    margin: { left: margin, right: margin, bottom: 20 },
    head: [['Subject', 'Max Marks', 'Passing Marks', 'Marks Obtained', 'Status']],
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [71, 85, 105],
      fontStyle: 'bold',
      fontSize: 9,
      lineColor: [226, 232, 240],
      lineWidth: 0.3,
    },
    styles: {
      fontSize: 9.5,
      cellPadding: 3.5,
      textColor: [51, 65, 85],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold' },
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const rowItem = result.subjectMarks[data.row.index];
        if (rowItem && !rowItem.isPass) {
          data.cell.styles.fillColor = [254, 242, 242];
          data.cell.styles.textColor = [185, 28, 28];
        } else if (data.column.index === 4) {
          data.cell.styles.textColor = [4, 120, 87];
        }
      }
    },
  });

  // Summary Block below table (move to next page if near bottom)
  const finalY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 150;
  let summaryTop = finalY + 8;
  if (summaryTop + 35 > pageHeight - 16) {
    doc.addPage();
    summaryTop = 20;
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, summaryTop, pageWidth - margin * 2, 22, 2, 2, 'FD');

  const summaryItems = [
    {
      label: 'Total Marks',
      value: `${result.totalObtained} / ${result.totalMax}`,
      color: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'Percentage',
      value: `${result.percentage.toFixed(2)}%`,
      color: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'Grade',
      value: result.grade,
      color: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'Overall Result',
      value: result.isPass ? 'Pass' : 'Fail',
      color: result.isPass
        ? ([4, 120, 87] as [number, number, number])
        : ([185, 28, 28] as [number, number, number]),
    },
  ];

  summaryItems.forEach((item, index) => {
    const x = margin + 4 + index * colWidth;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label, x, summaryTop + 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...item.color);
    doc.text(item.value, x, summaryTop + 15);
  });

  if (!result.isPass && result.failedCount > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(185, 28, 28);
    doc.text(
      `Note: Overall result is marked as Fail because minimum passing marks were not met in ${result.failedCount} ${
        result.failedCount === 1 ? 'subject' : 'subjects'
      }.`,
      margin,
      summaryTop + 29
    );
  }

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated on ${new Date().toLocaleDateString()} · Nanded Education Society's Science College, Nanded`,
    margin,
    pageHeight - 12
  );

  const safeRoll = result.student.rollNo.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeName = result.student.name.trim().replace(/[^a-zA-Z0-9]+/g, '_');
  const filename = `${safeRoll}_${safeName}_Marksheet.pdf`;

  return { doc, filename };
}

// Generate and automatically download a formatted A4 PDF marksheet
export async function downloadMarksheetPdf(result: StudentResult): Promise<string> {
  const { doc, filename } = await buildMarksheetDocument(result);
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return filename;
}

// Generate a printable Blob URL for browsers/iframes that restrict window.print()
export async function createPrintablePdfUrl(result: StudentResult): Promise<string> {
  const { doc } = await buildMarksheetDocument(result);
  doc.autoPrint();
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}
