import ExcelJS from 'exceljs';

export async function exportToExcel(data: any[], filename: string, sheetName: string = 'Sheet1') {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  if (data.length === 0) return;

  // Buat header dari keys objek pertama
  const headers = Object.keys(data[0]);
  worksheet.columns = headers.map((key) => ({
    header: key.toUpperCase().replace(/_/g, ' '),
    key: key,
    width: 20,
  }));

  // Tambahkan baris data
  data.forEach((item) => {
    worksheet.addRow(item);
  });

  // Styling header
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE0E0E0' },
  };

  // Generate file dan trigger download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.xlsx`;
  a.click();
  window.URL.revokeObjectURL(url);
}