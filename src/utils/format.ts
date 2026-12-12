import type { User } from 'telegraf/types';

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char] ?? char);
}

export function fullName(user: Pick<User, 'first_name' | 'last_name'>): string {
  return [user.first_name, user.last_name].filter(Boolean).join(' ');
}

export function userLink(user: User): string {
  if (user.username) {
    return `https://t.me/${encodeURIComponent(user.username)}`;
  }
  return `tg://user?id=${user.id}`;
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('uz-UZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Tashkent'
  }).format(date);
}
