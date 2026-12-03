import { Duration } from 'effect';

export const formatRupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

export const formatClock = (left: Duration.Duration) => {
  const seconds = Math.ceil(Duration.toMillis(left) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export const formatDuration = (duration: Duration.Duration) => {
  const seconds = Math.round(Duration.toSeconds(duration));
  const parts = [
    { amount: Math.floor(seconds / 3600), unit: 'h' },
    { amount: Math.floor((seconds % 3600) / 60), unit: 'min' },
    { amount: seconds % 60, unit: 's' },
  ];
  return parts
    .filter(({ amount }) => amount > 0)
    .map(({ amount, unit }) => `${amount} ${unit}`)
    .join(' ');
};
