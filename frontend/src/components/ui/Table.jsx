import React from 'react';
import clsx from 'clsx';

export const Table = ({ columns = [], data = [], className }) => {
  return (
    <div className={clsx('table-container', className)} style={{ overflowX: 'auto', width: '100%' }}>
      <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
        <thead style={{ borderBottom: '1px solid var(--border)', backgroundColor: 'var(--bg-tertiary)' }}>
          <tr>
            {columns.map((col, index) => (
              <th key={index} style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.9rem' }}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                لا توجد بيانات للعرض
              </td>
            </tr>
          ) : (
            data.map((row, rowIndex) => (
              <tr key={rowIndex} style={{ borderBottom: '1px solid var(--border)', transition: 'background-color 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}>
                {columns.map((col, colIndex) => (
                  <td key={colIndex} style={{ padding: '0.75rem 1rem', color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                    {col.accessor ? row[col.accessor] : col.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};
