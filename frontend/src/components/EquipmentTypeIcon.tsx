import {
  BatteryCharging,
  Box,
  Cable,
  Camera,
  Cpu,
  Radar,
  Wrench,
} from 'lucide-react';

export function EquipmentTypeIcon({ type }: { type: string }) {
  const lower = type.toLowerCase();
  if (lower.includes('rov') || lower.includes('iboat') || lower.includes('vehicle')) {
    return <Cpu className="h-4 w-4 text-cyan-300" />;
  }
  if (lower.includes('tether') || lower.includes('cable')) {
    return <Cable className="h-4 w-4 text-sky-300" />;
  }
  if (lower.includes('sonar') || lower.includes('sensor') || lower.includes('dvl')) {
    return <Radar className="h-4 w-4 text-indigo-300" />;
  }
  if (lower.includes('battery') || lower.includes('power') || lower.includes('pack')) {
    return <BatteryCharging className="h-4 w-4 text-emerald-300" />;
  }
  if (lower.includes('camera') || lower.includes('light')) {
    return <Camera className="h-4 w-4 text-amber-300" />;
  }
  if (lower.includes('payload') || lower.includes('tool') || lower.includes('arm') || lower.includes('grabber')) {
    return <Wrench className="h-4 w-4 text-orange-300" />;
  }
  return <Box className="h-4 w-4 text-slate-300" />;
}
