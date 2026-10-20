import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function exportToPDF(data: any[], filename: string, title: string) {
  if (data.length === 0) return;

  const doc = new jsPDF();
  
  // Judul Laporan
  doc.setFontSize(16);
  doc.text(title, 14, 20);
  
  doc.setFontSize(10);
  doc.text(`Tanggal Cetak: ${new Date().toLocaleDateString('id-ID')}`, 14, 28);

  // Ambil headers
  const headers = Object.keys(data[0]).map(key => key.toUpperCase().replace(/_/g, ' '));
  
  // Ambil rows dan paksa tipe 'any' agar sesuai dengan ekspektasi jspdf-autotable
  const rows: any[] = data.map(item => Object.values(item));

  // Buat tabel
  autoTable(doc, {
    head: [headers],
    body: rows,
    startY: 35,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [59, 130, 246] },
  });

  doc.save(`${filename}.pdf`);
}