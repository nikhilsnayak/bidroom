import { Duration } from 'effect';

export const formatRupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

export const formatClock = (left: Duration.Duration) => {
  const seconds = Math.ceil(Duration.toMillis(left) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
