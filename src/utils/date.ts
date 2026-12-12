import { SampleItem } from '@/types/sample';

export function formatDateVN(iso?: string): string {
  if (!iso) return '--/--/----';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--/--/----';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTimeVN(iso?: string): string {
  if (!iso) return '--/--/---- --:--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--/--/---- --:--';
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${formatDateVN(iso)} ${hh}:${min}`;
}

export function getOverdueDays(dueDateIso?: string): number {
  if (!dueDateIso) return 0;
  const due = new Date(dueDateIso);
  if (Number.isNaN(due.getTime())) return 0;

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const dueEndOfDay = new Date(due);
  dueEndOfDay.setHours(23, 59, 59, 999);

  if (dueEndOfDay.getTime() >= startOfToday.getTime()) {
    return 0;
  }

  const diffMs = startOfToday.getTime() - dueEndOfDay.getTime();
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function getExpiredDays(expiryDateIso?: string): number {
  if (!expiryDateIso) return 0;
  return getOverdueDays(expiryDateIso);
}

export function isSampleExpired(expiryDateIso?: string): boolean {
  return getExpiredDays(expiryDateIso) > 0;
}

export function reconcileSampleStatus(sample: SampleItem): SampleItem {
  if (sample.status === 'checked_out' && sample.currentLoan?.dueDate) {
    if (getOverdueDays(sample.currentLoan.dueDate) > 0) {
      return {
        ...sample,
        status: 'overdue',
      };
    }
  }
  return sample;
}
