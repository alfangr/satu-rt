import { describe, expect, it, vi } from 'vitest';
import { renderReceipt, type Receipt } from './receipt.pdf';
import { ReceiptsService, type ReceiptsRepository } from './receipts.service';

const receipt: Receipt = {
  number: 'RCP-202612-0001',
  issuedAt: '2026-12-29T03:00:00Z',
  voided: false,
  rtName: 'RT 05 \u{1F600} Ā',
  house: 'Blok A No. 1',
  method: 'CASH',
  recordedBy: 'Admin\nContoh',
  total: 150000,
  verifyUrl: 'https://example.test/verify/00000000-0000-4000-8000-000000000000',
  months: [{ kind: 'DUES', period: '2026-11', amount: 75000 }, { kind: 'EXTRA', period: '2026-12', amount: 75000 }],
};
const service = () =>
  new ReceiptsService({ find: vi.fn(async () => ({ houseId: 'house-1', receipt })) } as unknown as ReceiptsRepository);
const header = (bytes: Uint8Array) => Buffer.from(bytes.slice(0, 5)).toString();

describe('receipts', () => {
  it('renders a PDF even with characters the font cannot draw, and when void', async () => {
    expect(header(await renderReceipt(receipt))).toBe('%PDF-');
    expect(header(await renderReceipt({ ...receipt, voided: true }))).toBe('%PDF-');
  });

  it('shows the public check no names, and nothing for text that is not an id', async () => {
    const shown = await service().verify('00000000-0000-4000-8000-000000000000');
    expect(shown).toMatchObject({ number: receipt.number, total: receipt.total });
    expect(shown).not.toHaveProperty('recordedBy');
    await expect(service().verify('not-an-id')).resolves.toBeNull();
  });

  it('gives a receipt to its own house and to admins only', async () => {
    await expect(service().pdf({ rtId: 'rt-1', role: 'RESIDENT', houseId: 'house-1' }, 'p', 'https://example.test')).resolves.toMatchObject({ number: receipt.number });
    await expect(service().pdf({ rtId: 'rt-1', role: 'ADMIN', houseId: null }, 'p', 'https://example.test')).resolves.toMatchObject({ number: receipt.number });
    for (const houseId of ['house-2', null]) {
      await expect(service().pdf({ rtId: 'rt-1', role: 'RESIDENT', houseId }, 'p', 'https://example.test')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    }
  });
});
