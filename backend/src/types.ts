import { z } from 'zod';

export const EQUIPMENT_TYPES = [
  'ROV',
  'Tether',
  'Sensor / Sonar',
  'Battery',
  'Camera / Light',
  'Payload / Tool',
  'Other',
] as const;

export const EQUIPMENT_STATUSES = [
  'AVAILABLE',
  'DEPLOYED',
  'MAINTENANCE',
  'OFFLINE',
] as const;

export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];
export type UserRole = 'admin' | 'operator';

export interface Equipment {
  id: string;
  name: string;
  type: string;
  status: EquipmentStatus;
  serial_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  password_hash: string;
  created_at: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  created_at: string;
}

export interface EquipmentFilters {
  search?: string;
  type?: string;
  status?: EquipmentStatus;
}

export interface EquipmentSummary {
  total: number;
  AVAILABLE: number;
  DEPLOYED: number;
  MAINTENANCE: number;
  OFFLINE: number;
}

export const createEquipmentSchema = z.object({
  name: z
    .string({ required_error: 'Equipment name is required' })
    .trim()
    .min(1, 'Equipment name cannot be empty')
    .max(120, 'Equipment name must be 120 characters or fewer'),
  type: z
    .string({ required_error: 'Equipment type is required' })
    .trim()
    .min(1, 'Equipment type cannot be empty')
    .max(60, 'Equipment type must be 60 characters or fewer'),
  status: z.enum(EQUIPMENT_STATUSES).default('AVAILABLE'),
  serial_number: z
    .string()
    .trim()
    .max(80, 'Serial number must be 80 characters or fewer')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be 500 characters or fewer')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateEquipmentPatchSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Equipment name cannot be empty')
      .max(120, 'Equipment name must be 120 characters or fewer')
      .optional(),
    type: z
      .string()
      .trim()
      .min(1, 'Equipment type cannot be empty')
      .max(60, 'Equipment type must be 60 characters or fewer')
      .optional(),
    status: z.enum(EQUIPMENT_STATUSES).optional(),
    serial_number: z
      .string()
      .trim()
      .max(80, 'Serial number must be 80 characters or fewer')
      .optional()
      .nullable()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
    notes: z
      .string()
      .trim()
      .max(500, 'Notes must be 500 characters or fewer')
      .optional()
      .nullable()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  })
  .refine(
    (obj) => Object.values(obj).some((v) => v !== undefined),
    { message: 'At least one field must be provided for update' }
  );

export const updateEquipmentPutSchema = z.object({
  name: z
    .string({ required_error: 'Equipment name is required' })
    .trim()
    .min(1, 'Equipment name cannot be empty')
    .max(120, 'Equipment name must be 120 characters or fewer'),
  type: z
    .string({ required_error: 'Equipment type is required' })
    .trim()
    .min(1, 'Equipment type cannot be empty')
    .max(60, 'Equipment type must be 60 characters or fewer'),
  status: z.enum(EQUIPMENT_STATUSES),
  serial_number: z
    .string()
    .trim()
    .max(80, 'Serial number must be 80 characters or fewer')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be 500 characters or fewer')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const equipmentQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  type: z.string().trim().max(60).optional(),
  status: z.enum(EQUIPMENT_STATUSES).optional(),
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid equipment ID format (expected UUID)'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be 80 characters or fewer'),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or fewer'),
});

export interface WsActor {
  id: string;
  name: string;
  email: string;
}

export type WsEvent =
  | {
      event: 'equipment:created';
      data: Equipment;
      actor?: WsActor;
      originClientId?: string;
      timestamp: string;
    }
  | {
      event: 'equipment:updated';
      data: Equipment;
      previousStatus?: EquipmentStatus;
      actor?: WsActor;
      originClientId?: string;
      timestamp: string;
    }
  | {
      event: 'equipment:deleted';
      data: { id: string; name: string; type: string; status: EquipmentStatus };
      actor?: WsActor;
      originClientId?: string;
      timestamp: string;
    }
  | {
      event: 'system:connected';
      data: { clientId: string; connectedClients: number; authenticated: boolean };
      timestamp: string;
    }
  | {
      event: 'system:presence';
      data: { connectedClients: number };
      timestamp: string;
    }
  | {
      event: 'system:pong';
      timestamp: string;
    };

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    created_at: user.created_at,
  };
}
