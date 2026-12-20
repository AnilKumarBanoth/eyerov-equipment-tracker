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

export interface EquipmentSummary {
  total: number;
  AVAILABLE: number;
  DEPLOYED: number;
  MAINTENANCE: number;
  OFFLINE: number;
}

export interface EquipmentPayload {
  name: string;
  type: string;
  status: EquipmentStatus;
  serial_number?: string | null;
  notes?: string | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  created_at: string;
}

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

export type WsConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface ToastItem {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'error' | 'live';
  title: string;
  description?: string;
}
