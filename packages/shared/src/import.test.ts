import { describe, expect, it } from 'vitest';
import { importColumns, importExamples, parseResidentSheet } from './import.js';

const header = [...importColumns];

describe('parseResidentSheet', () => {
  it('reads rows, restores a lost leading zero and skips empty lines', () => {
    const sheet = [header, ['a', 1, 'Siti Aminah', 81234567890], [null, null, null, null], ['B', '2', 'Budi', '0812-1111-2222']];
    expect(parseResidentSheet(sheet)).toEqual({
      errors: [],
      rows: [
        { block: 'A', number: '1', name: 'Siti Aminah', phone: '6281234567890' },
        { block: 'B', number: '2', name: 'Budi', phone: '6281211112222' },
      ],
    });
  });

  it('names the spreadsheet row of each problem', () => {
    const sheet = [header, ['A', '1', 'Siti', '081234567890'], ['A', '2', 'Budi', '12'], ['A', '3', 'Cici', '+62 812 3456 7890']];
    expect(parseResidentSheet(sheet).errors).toEqual([
      { row: 3, message: 'Nomor HP tidak valid' },
      { row: 4, message: 'Nomor HP sama dengan baris 2' },
    ]);
  });

  it('leaves out the example rows of the template, but not an example row that was overwritten', () => {
    const sheet = [header, ...importExamples, ['A', '1', 'Dewi', '081234567801']];
    expect(parseResidentSheet(sheet).rows.map((row) => row.name)).toEqual(['Dewi']);
    expect(parseResidentSheet([header, ...importExamples]).errors).toEqual([{ message: 'File tidak berisi data warga.' }]);
  });

  it('refuses another layout and an empty file', () => {
    expect(parseResidentSheet([['Nama', 'HP']]).errors).toHaveLength(1);
    expect(parseResidentSheet([header]).errors).toEqual([{ message: 'File tidak berisi data warga.' }]);
  });
});
