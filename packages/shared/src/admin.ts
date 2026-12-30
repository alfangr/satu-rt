import { z } from 'zod';
import { phoneSchema } from './auth.js';
import { rupiahSchema } from './money.js';
import { positions, type Position, type Role } from './session.js';

const label = (message: string) => z.string().trim().min(1, message).max(10, 'Maksimal 10 karakter').toUpperCase();
const optionalText = z
  .string()
  .trim()
  .max(60, 'Maksimal 60 karakter')
  .transform((value) => value || null);

export const houseSchema = z.object({
  block: label('Blok wajib diisi'),
  number: label('Nomor rumah wajib diisi'),
  isActive: z.boolean(),
});

export const residentSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 huruf').max(80, 'Nama terlalu panjang'),
  phone: phoneSchema,
  role: z.enum(['RESIDENT', 'ADMIN']),
  /** Admins only. Left out, an admin keeps the position they have. */
  position: z.enum(positions).optional(),
  isActive: z.boolean(),
});

/** The house an admin lives in. Null unlinks it. */
export const ownHouseSchema = z.object({ houseId: z.uuid().nullable() });

export const settingsSchema = z.object({
  rtName: z.string().trim().min(1, 'Nama RT wajib diisi').max(60, 'Maksimal 60 karakter'),
  feeAmount: rupiahSchema.catch(0).pipe(z.number().positive('Isi nominal iuran dalam rupiah')),
  dueDay: z.number().int().min(1, 'Isi tanggal 1 sampai 28').max(28, 'Isi tanggal 1 sampai 28').catch(0).pipe(
    z.number().positive('Isi tanggal 1 sampai 28'),
  ),
  bankName: optionalText,
  bankAccount: optionalText,
  bankHolder: optionalText,
});

export type HouseInput = z.infer<typeof houseSchema>;
export type ResidentInput = z.infer<typeof residentSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;

export type Resident = { id: string; name: string; phone: string; role: Role; position: Position | null; isActive: boolean };
export type House = { id: string; block: string; number: string; isActive: boolean; residents: Resident[] };
export type AppSettings = {
  rtName: string;
  feeAmount: number;
  dueDay: number;
  bankName: string | null;
  bankAccount: string | null;
  bankHolder: string | null;
};

const optionalLabel = z.string().trim().max(10, 'Maksimal 10 karakter').toUpperCase();

/** A new RT always comes with its first admin. The house of that admin is optional. */
export const newRtSchema = z
  .object({
    rtName: settingsSchema.shape.rtName,
    name: residentSchema.shape.name,
    phone: phoneSchema,
    position: z.enum(positions),
    block: optionalLabel,
    number: optionalLabel,
  })
  .refine((value) => !value.block === !value.number, { path: ['number'], message: 'Isi blok dan nomor, atau kosongkan keduanya' });
export const rtStatusSchema = z.object({ isActive: z.boolean() });
/** The name is typed again, so an RT is not removed by a stray tap. */
export const deleteRtSchema = z.object({ name: z.string().min(1) });
export const positionSchema = z.object({ position: z.enum(positions) });

export type NewRtInput = z.infer<typeof newRtSchema>;
/** What the superadmin sees: RTs and their admins, never residents or money. */
export type RtAdmin = { id: string; name: string; phone: string; position: Position; isActive: boolean };
export type Rt = { id: string; name: string; isActive: boolean; admins: RtAdmin[] };
