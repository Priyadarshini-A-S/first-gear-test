// services/payments/receiptPdf.js
// Generates a simple one-page A4 PDF receipt without third-party libraries.
// Uses the built-in Helvetica font (WinAnsi encoding), so text is limited to
// Latin-1; other characters are replaced with '?'. Amounts are shown as "Rs.".

function pdfText(value) {
  return String(value ?? '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function money(n) {
  return `Rs. ${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * @param {object} r receipt data
 * @returns {Buffer}
 */
function buildReceiptPdf(r) {
  const lines = [];
  const text = (x, y, size, str, bold = false) =>
    lines.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfText(str)}) Tj ET`);
  const rule = (y) => lines.push(`0.85 0.82 0.75 RG 1 w 50 ${y} m 545 ${y} l S`);

  // Header band
  lines.push('0.176 0.227 0.278 rg 0 772 595 70 re f');
  lines.push('1 1 1 rg');
  text(50, 808, 22, 'FirstGear Driving School', true);
  text(50, 788, 10, r.isRefund ? 'Payment receipt (refunded)' : 'Payment receipt / tax invoice');
  lines.push('0 0 0 rg');

  let y = 735;
  const row = (label, value) => {
    text(50, y, 10, label, true);
    text(220, y, 10, value);
    y -= 20;
  };
  row('Receipt number', r.receiptNumber);
  row('Transaction ID', r.transactionId);
  row('Date', r.paidAt);
  row('Status', r.status);
  row('Payment method', r.method);
  if (r.providerPaymentId) row('Gateway reference', r.providerPaymentId);
  y -= 6;
  rule(y);
  y -= 24;
  row('Learner', r.learnerName);
  if (r.learnerEmail) row('Email', r.learnerEmail);
  if (r.learnerPhone) row('Phone', r.learnerPhone);
  row('Course', r.courseName);
  y -= 6;
  rule(y);
  y -= 24;
  row('Course fee (agreed)', money(r.agreedPrice));
  row('Amount of this payment', money(r.amount));
  row('Total paid to date', money(r.totalPaid));
  row('Outstanding balance', money(r.balance));
  if (r.isRefund) row('Refunded on', r.refundedAt || '-');
  y -= 6;
  rule(y);
  y -= 30;
  text(50, y, 9, 'This receipt was generated electronically by FirstGear and does not require a signature.');
  text(50, y - 14, 9, `Generated ${r.generatedAt}`);

  const content = lines.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => {
    pdf += `${String(o).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

module.exports = { buildReceiptPdf };
