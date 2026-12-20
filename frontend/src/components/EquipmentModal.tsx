import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import {
  EQUIPMENT_STATUSES,
  EQUIPMENT_TYPES,
  type Equipment,
  type EquipmentPayload,
  type EquipmentStatus,
} from '../types';
import { STATUS_META } from '../lib/constants';

interface EquipmentModalProps {
  isOpen: boolean;
  editingItem: Equipment | null;
  onClose: () => void;
  onSubmit: (payload: EquipmentPayload) => Promise<void>;
}

const CUSTOM_TYPE_VALUE = '__CUSTOM__';

export function EquipmentModal({
  isOpen,
  editingItem,
  onClose,
  onSubmit,
}: EquipmentModalProps) {
  const [name, setName] = useState('');
  const [typeOption, setTypeOption] = useState<string>(EQUIPMENT_TYPES[0]);
  const [customType, setCustomType] = useState('');
  const [status, setStatus] = useState<EquipmentStatus>('AVAILABLE');
  const [serialNumber, setSerialNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingItem) {
      setName(editingItem.name);
      const isKnown = (EQUIPMENT_TYPES as readonly string[]).includes(editingItem.type);
      setTypeOption(isKnown ? editingItem.type : CUSTOM_TYPE_VALUE);
      setCustomType(isKnown ? '' : editingItem.type);
      setStatus(editingItem.status);
      setSerialNumber(editingItem.serial_number ?? '');
      setNotes(editingItem.notes ?? '');
    } else {
      setName('');
      setTypeOption(EQUIPMENT_TYPES[0]);
      setCustomType('');
      setStatus('AVAILABLE');
      setSerialNumber('');
      setNotes('');
    }
  }, [isOpen, editingItem]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const resolvedType =
      typeOption === CUSTOM_TYPE_VALUE ? customType.trim() : typeOption;

    if (!trimmedName) {
      setError('Please enter an equipment name.');
      return;
    }
    if (!resolvedType) {
      setError('Please select or enter an equipment type.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        name: trimmedName,
        type: resolvedType,
        status,
        serial_number: serialNumber.trim() || null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save equipment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="equipment-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 id="equipment-modal-title" className="text-base font-semibold text-white">
              {editingItem ? 'Edit Equipment' : 'Add Equipment'}
            </h2>
            <p className="text-xs text-slate-400">
              Changes sync instantly across all connected operator tabs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Name */}
          <div>
            <label htmlFor="eq-name" className="mb-1.5 block text-xs font-medium text-slate-300">
              Equipment Name <span className="text-rose-400">*</span>
            </label>
            <input
              id="eq-name"
              type="text"
              required
              autoFocus
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder='e.g., "EyeROV TUNA-05" or "Lithium Tether Pack B3"'
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 transition focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          {/* Type + Status */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-type" className="mb-1.5 block text-xs font-medium text-slate-300">
                Category / Type <span className="text-rose-400">*</span>
              </label>
              <select
                id="eq-type"
                value={typeOption}
                onChange={(e) => setTypeOption(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 transition focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                {EQUIPMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value={CUSTOM_TYPE_VALUE}>Custom category...</option>
              </select>
            </div>

            <div>
              <label htmlFor="eq-status" className="mb-1.5 block text-xs font-medium text-slate-300">
                Operational Status <span className="text-rose-400">*</span>
              </label>
              <select
                id="eq-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as EquipmentStatus)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 transition focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                {EQUIPMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_META[s].label} ({s})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {typeOption === CUSTOM_TYPE_VALUE && (
            <div>
              <label htmlFor="eq-custom-type" className="mb-1.5 block text-xs font-medium text-slate-300">
                Custom Type Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="eq-custom-type"
                type="text"
                required
                maxLength={60}
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                placeholder="e.g., Winch / Thruster Module"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 transition focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>
          )}

          {/* Optional Serial */}
          <div>
            <label htmlFor="eq-serial" className="mb-1.5 block text-xs font-medium text-slate-300">
              Serial Number <span className="text-slate-500">(optional)</span>
            </label>
            <input
              id="eq-serial"
              type="text"
              maxLength={80}
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="e.g., ER-TUNA-2026-005"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-sm text-white placeholder-slate-500 transition focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          {/* Optional Notes */}
          <div>
            <label htmlFor="eq-notes" className="mb-1.5 block text-xs font-medium text-slate-300">
              Field / Maintenance Notes <span className="text-slate-500">(optional)</span>
            </label>
            <textarea
              id="eq-notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Pre-dive checks, deployment site, calibration notes..."
              className="w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 transition focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingItem ? 'Save Changes' : 'Create Equipment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
