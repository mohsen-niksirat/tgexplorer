// ============================================================
// ui-helpers.js — shared UI state templates (skeletons, empty states)
// ============================================================
import { t } from './i18n.js';

export function renderSkeletons(count) {
  return `<div class="results-grid">${Array(count).fill('<div class="skeleton"></div>').join('')}</div>`;
}

export function renderEmpty(title, desc, escHtml) {
  const esc = escHtml || (s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
  const text = String(title == null ? '' : title).trim();
  const icon = text === t('no_favorites')
    ? '<svg class="ui-icon" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 16.5s-6-3.8-6-8.2A3.5 3.5 0 0 1 10 6a3.5 3.5 0 0 1 6 2.3c0 4.4-6 8.2-6 8.2z"/></svg>'
    : '<svg class="ui-icon" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2L17 17"/></svg>';
  return '<div class="empty-state"><div class="empty-icon">' + icon + '</div>' + (text ? '<h3>' + esc(text) + '</h3>' : '') + '<p>' + esc(desc || '') + '</p></div>';
}
