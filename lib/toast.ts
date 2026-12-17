'use client';
export function toast(message: string, kind: 'ok' | 'err' | 'info' = 'info') {
  window.dispatchEvent(new CustomEvent('app-toast', { detail: { message, kind } }));
}
