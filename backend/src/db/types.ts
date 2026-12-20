import type {
  Equipment,
  EquipmentFilters,
  EquipmentStatus,
  EquipmentSummary,
  UserRecord,
  UserRole,
} from '../types.js';

export interface CreateEquipmentInput {
  id: string;
  name: string;
  type: string;
  status: EquipmentStatus;
  serial_number: string | null;
  notes: string | null;
}

export interface UpdateEquipmentInput {
  name?: string;
  type?: string;
  status?: EquipmentStatus;
  serial_number?: string | null;
  notes?: string | null;
}

export interface CreateUserInput {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  password_hash: string;
}

export interface DbAdapter {
  readonly client: 'postgres' | 'sqlite';
  migrate(): Promise<void>;
  ping(): Promise<{ latencyMs: number }>;
  close(): Promise<void>;

  // Users
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: CreateUserInput): Promise<UserRecord>;

  // Equipment
  listEquipment(filters?: EquipmentFilters): Promise<Equipment[]>;
  getEquipmentById(id: string): Promise<Equipment | null>;
  createEquipment(input: CreateEquipmentInput): Promise<Equipment>;
  updateEquipment(id: string, input: UpdateEquipmentInput): Promise<Equipment | null>;
  deleteEquipment(id: string): Promise<Equipment | null>;
  countEquipment(): Promise<number>;
  getEquipmentSummary(): Promise<EquipmentSummary>;
}
