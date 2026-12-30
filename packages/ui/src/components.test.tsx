import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AmountInput, Button, ConfirmDialog, ErrorState, Input, Money, PinInput, StatusBadge } from './index';
import { MonthPicker } from './month-picker';
import { Select } from './select';

describe('Button', () => {
  it('cannot be clicked while loading, preventing double submits', async () => {
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>Kirim bukti</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('AmountInput', () => {
  function Field({ onDigits }: { onDigits: (digits: string) => void }) {
    const [value, setValue] = useState('');
    return (
      <AmountInput label="Nominal" value={value} onChange={(digits) => { setValue(digits); onDigits(digits); }} />
    );
  }

  it('groups thousands while typing and hands over digits only', async () => {
    const onDigits = vi.fn();
    render(<Field onDigits={onDigits} />);
    const input = screen.getByLabelText<HTMLInputElement>('Nominal');
    await userEvent.type(input, '01500000');
    expect(input.value).toBe('1.500.000');
    expect(onDigits).toHaveBeenLastCalledWith('1500000');
  });

  it('keeps the caret in place when editing in the middle', async () => {
    render(<Field onDigits={() => {}} />);
    const input = screen.getByLabelText<HTMLInputElement>('Nominal');
    await userEvent.type(input, '15000');
    await userEvent.type(input, '27', { initialSelectionStart: 1, initialSelectionEnd: 1 });
    expect(input.value).toBe('1.275.000');
  });
});

describe('StatusBadge', () => {
  it('always states the status in text, not only color', () => {
    render(
      <>
        <StatusBadge status="PAID" />
        <StatusBadge status="PENDING" />
        <StatusBadge status="OVERDUE" />
        <StatusBadge status="UNPAID" />
      </>,
    );
    for (const label of ['Lunas', 'Menunggu', 'Menunggak', 'Belum dibayar']) {
      expect(screen.getByText(label)).toBeDefined();
    }
  });
});

describe('fields', () => {
  it('links the error message to the input', () => {
    render(<Input label="Nama" error="Nama wajib diisi" />);
    const input = screen.getByLabelText('Nama');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toBe('Nama wajib diisi');
  });

  it('keeps only six digits in the PIN', () => {
    function Harness() {
      const [pin, setPin] = useState('');
      return <PinInput label="PIN" value={pin} onChange={setPin} />;
    }
    render(<Harness />);
    const input = screen.getByLabelText<HTMLInputElement>('PIN');
    fireEvent.change(input, { target: { value: '12a3 4567' } });
    expect(input.value).toBe('123456');
  });
});

describe('Money', () => {
  it('formats rupiah', () => {
    render(<Money amount={150000} />);
    expect(screen.getByText('Rp150.000')).toBeDefined();
  });
});

describe('states and dialogs', () => {
  it('offers a retry on error', async () => {
    const onRetry = vi.fn();
    render(<ErrorState onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('runs the action only after confirmation', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(<ConfirmDialog open title="Setujui pembayaran?" confirmLabel="Setujui" onConfirm={onConfirm} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Setujui' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

describe('MonthPicker', () => {
  const months = Array.from({ length: 8 }, (_, index) => ({
    period: `2027-0${index + 1}`,
    amount: 100,
    dueDate: `2027-0${index + 1}-10`,
    kind: 'DUES' as const, billed: index < 2,
  }));

  it('shows a few months first and selects everything up to the tapped one', () => {
    const onChange = vi.fn();
    render(<MonthPicker months={months} count={2} onChange={onChange} />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(4);
    fireEvent.click(screen.getAllByRole('checkbox')[3]!);
    expect(onChange).toHaveBeenLastCalledWith(4);
    fireEvent.click(screen.getAllByRole('checkbox')[0]!);
    expect(onChange).toHaveBeenLastCalledWith(0);
    fireEvent.click(screen.getByRole('button', { name: 'Tampilkan bulan lainnya' }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(8);
  });
});

describe('Select', () => {
  const houses = [
    { value: 'a1', label: 'Blok A No. 1' },
    { value: 'a2', label: 'Blok A No. 2' },
    { value: 'b1', label: 'Blok B No. 1' },
  ];
  const setup = () => {
    const onChange = vi.fn();
    render(<Select label="Rumah" placeholder="Pilih rumah" value="" options={houses} onChange={onChange} />);
    return { onChange, open: () => userEvent.click(screen.getByRole('button', { name: 'Rumah Pilih rumah' })) };
  };

  it('narrows the list while typing and picks with a click', async () => {
    const { onChange, open } = setup();
    await open();
    await userEvent.type(screen.getByRole('combobox', { name: 'Cari rumah' }), 'b 1');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Blok B No. 1']);
    await userEvent.click(screen.getByRole('option'));
    expect(onChange).toHaveBeenCalledWith('b1');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('works from the keyboard and says when nothing matches', async () => {
    const { onChange, open } = setup();
    await open();
    const search = screen.getByRole('combobox');
    await userEvent.type(search, 'zz');
    expect(screen.getByText('Tidak ada hasil.')).toBeDefined();
    await userEvent.clear(search);
    await userEvent.type(search, '{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith('a2');
  });
});
