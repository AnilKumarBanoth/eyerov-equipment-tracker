import crypto from 'node:crypto';
import type { AppConfig } from '../config.js';
import { loadConfig } from '../config.js';
import { hashPassword } from '../auth/password.js';
import { createDatabase, type DbAdapter } from './index.js';
import type { EquipmentStatus } from '../types.js';

interface SeedItem {
  name: string;
  type: string;
  status: EquipmentStatus;
  serial_number: string | null;
  notes: string | null;
}

export const SAMPLE_EQUIPMENT: SeedItem[] = [
  {
    name: 'EyeROV TUNA-04',
    type: 'ROV',
    status: 'DEPLOYED',
    serial_number: 'ER-TUNA-2026-004',
    notes: 'Inspection-class ROV deployed for Kochi harbor pier piling survey.',
  },
  {
    name: 'EyeROV TUNA-02',
    type: 'ROV',
    status: 'AVAILABLE',
    serial_number: 'ER-TUNA-2025-002',
    notes: 'Thruster seals inspected and wet-tested; ready for dispatch.',
  },
  {
    name: 'EyeROV iBOAT-01',
    type: 'ROV',
    status: 'MAINTENANCE',
    serial_number: 'ER-IBOAT-2025-001',
    notes: 'Autonomous surface vessel undergoing propulsion ESC calibration.',
  },
  {
    name: 'Neutrally Buoyant Tether 300m',
    type: 'Tether',
    status: 'DEPLOYED',
    serial_number: 'TTH-NB-300-011',
    notes: 'Paired with EyeROV TUNA-04 on spooler drum #2.',
  },
  {
    name: 'Reinforced Kevlar Tether 150m',
    type: 'Tether',
    status: 'AVAILABLE',
    serial_number: 'TTH-KV-150-007',
    notes: 'Continuity and insulation resistance verified.',
  },
  {
    name: 'Tritech Micron Scanning Sonar',
    type: 'Sensor / Sonar',
    status: 'DEPLOYED',
    serial_number: 'SNR-TM-8821',
    notes: '360-degree mechanical imaging sonar mounted on TUNA-04 skid.',
  },
  {
    name: 'Water Linked DVL-A50',
    type: 'Sensor / Sonar',
    status: 'AVAILABLE',
    serial_number: 'DVL-A50-4419',
    notes: 'Firmware v2.4.1 loaded; station-keeping test passed.',
  },
  {
    name: 'Lithium Tether Pack B2 (48V)',
    type: 'Battery',
    status: 'AVAILABLE',
    serial_number: 'BAT-LI-48V-B2',
    notes: 'Charged to 98% SoC; cycle count 42.',
  },
  {
    name: 'Reserve Battery Module B5',
    type: 'Battery',
    status: 'MAINTENANCE',
    serial_number: 'BAT-LI-48V-B5',
    notes: 'Cell #4 balancing required before next offshore mobilization.',
  },
  {
    name: 'Subsea 4K Low-Light Camera C1',
    type: 'Camera / Light',
    status: 'DEPLOYED',
    serial_number: 'CAM-4K-SS-019',
    notes: 'Includes dual 4000-lumen dimmable LED floodlight pods.',
  },
  {
    name: '2-Function Grabber Arm G3',
    type: 'Payload / Tool',
    status: 'AVAILABLE',
    serial_number: 'PLD-GRB-003',
    notes: 'Titanium jaws installed for light debris recovery.',
  },
  {
    name: 'Acoustic Beacon Transponder T1',
    type: 'Other',
    status: 'OFFLINE',
    serial_number: 'AC-BCN-109',
    notes: 'Awaiting replacement O-ring kit and hydrostatic pressure check.',
  },
];

export interface SeedResult {
  demoUserCreated: boolean;
  equipmentInserted: number;
}

/**
 * Idempotently seeds the demo operator account and initial sample fleet.
 * Equipment rows are inserted only when the equipment table is empty so
 * user deletions remain persistent across restarts.
 */
export async function seedDatabase(db: DbAdapter, config: AppConfig): Promise<SeedResult> {
  let demoUserCreated = false;
  const existingUser = await db.findUserByEmail(config.DEMO_USER_EMAIL);
  if (!existingUser) {
    const passwordHash = await hashPassword(config.DEMO_USER_PASSWORD);
    await db.createUser({
      id: crypto.randomUUID(),
      email: config.DEMO_USER_EMAIL,
      name: config.DEMO_USER_NAME,
      role: 'operator',
      password_hash: passwordHash,
    });
    demoUserCreated = true;
  }

  let equipmentInserted = 0;
  const count = await db.countEquipment();
  if (count === 0) {
    for (const item of SAMPLE_EQUIPMENT) {
      await db.createEquipment({
        id: crypto.randomUUID(),
        name: item.name,
        type: item.type,
        status: item.status,
        serial_number: item.serial_number,
        notes: item.notes,
      });
      equipmentInserted += 1;
    }
  }

  return { demoUserCreated, equipmentInserted };
}

// Allow direct CLI invocation via `npm run seed`
const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, '/').endsWith('seed.ts');

if (isDirectRun) {
  const config = loadConfig();
  const db = createDatabase(config);
  db.migrate()
    .then(() => seedDatabase(db, config))
    .then((result) => {
      console.log(
        `[seed] Complete (${db.client}): demoUserCreated=${result.demoUserCreated}, equipmentInserted=${result.equipmentInserted}`
      );
    })
    .catch((err) => {
      console.error('[seed] Failed:', err);
      process.exitCode = 1;
    })
    .finally(() => db.close());
}
