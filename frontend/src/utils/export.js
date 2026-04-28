/**
 * exportToCSV — Download any array of objects as a CSV file.
 * @param {Array<Object>} data - The data to export
 * @param {Array<{key: string, header: string}>} columns - Column definitions
 * @param {string} filename - Filename without extension
 */
export function exportToCSV(data, columns, filename = 'export') {
  if (!data || data.length === 0) return;

  const BOM = '\uFEFF'; // UTF-8 BOM for Arabic support in Excel
  const headers = columns.map(c => c.header).join(',');
  const rows = data.map(row =>
    columns.map(c => {
      let val = row[c.key];
      if (val === null || val === undefined) val = '';
      val = String(val).replace(/"/g, '""');
      return `"${val}"`;
    }).join(',')
  );

  const csv = BOM + headers + '\n' + rows.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
