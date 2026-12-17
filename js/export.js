import { t } from './i18n.js';
import { state } from './state.js';

function downloadBlob(text, filename, mime) {
  const b = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function folderExportLines(f) {
  const chans = f.items.filter(i => i.type === 'ch');
  const posts = f.items.filter(i => i.type === 'post');
  const lines = [f.name, '—', ''];
  if (chans.length) {
    lines.push('Channels (' + chans.length + '):');
    for (const c of chans) {
      const ch = window.getAllChannels().find(x => x.username === c.username);
      lines.push('- ' + (ch ? ch.title : c.username) + ' (@' + c.username + ') — https://t.me/' + c.username);
    }
    lines.push('');
  }
  if (posts.length) {
    lines.push('Posts (' + posts.length + '):');
    for (const p of posts) lines.push('- @' + p.username + '/' + p.postId + (p.label ? ' — ' + p.label : ''));
  }
  if (!chans.length && !posts.length) lines.push('(empty folder)');
  return lines.join('\n');
}

export function folderExportTxt(id) {
  const f = state.folders.find(x => x.id === id);
  if (!f) return;
  downloadBlob(folderExportLines(f), 'tgexplorer-folder-' + f.name.replace(/[^\w\u0600-\u06FF-]+/g, '_') + '.txt', 'text/plain;charset=utf-8');
  window.toast(' ' + t('toast_folder_saved', f.name));
}

export function folderExportJson(id) {
  const f = state.folders.find(x => x.id === id);
  if (!f) return;
  downloadBlob(JSON.stringify({ app: 'tgexplorer_folder', folder: { name: f.name, icon: f.icon || '', items: f.items }, exportedAt: new Date().toISOString() }, null, 2), 'tgexplorer-folder-' + f.name.replace(/[^\w\u0600-\u06FF-]+/g, '_') + '.json', 'application/json');
  window.toast(' ' + t('toast_folder_saved', f.name));
}

function escPdfHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPrintablePdfHtml(title, lines) {
  const isRtl = state.lang === 'fa' || state.lang === 'ar';
  const rows = (lines || []).map(l => {
    const txt = String(l == null ? '' : l).trim();
    if (!txt) return '<div class="sp"></div>';
    if (txt === '—') return '<hr>';
    return '<div class="line" dir="auto">' + escPdfHtml(txt) + '</div>';
  }).join('');
  return '<!DOCTYPE html><html lang="' + escPdfHtml(state.lang || 'en') + '" dir="' + (isRtl ? 'rtl' : 'ltr') + '"><head><meta charset="UTF-8"><title>' + escPdfHtml(title) + '</title><style>' +
    '@page{size:A4;margin:16mm;}' +
    'body{font-family:"Vazirmatn","Tahoma","Segoe UI",system-ui,sans-serif;color:#111827;font-size:12.5px;line-height:1.75;margin:0;}' +
    'h1{font-size:17px;margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #e5e7eb;}' +
    '.line{margin:4px 0;word-break:break-word;break-inside:avoid;}' +
    '.sp{height:8px;}hr{border:none;border-top:1px solid #e5e7eb;margin:10px 0;}' +
    '</style></head><body><h1>' + escPdfHtml(title) + '</h1>' + rows + '</body></html>';
}

function openPrintPdf(title, lines) {
  const html = buildPrintablePdfHtml(title, lines);
  window.__LAST_PRINT_HTML__ = html;
  try {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow && iframe.contentWindow.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } catch (e) {}
        setTimeout(() => { try { iframe.remove(); } catch (e) {} }, 2000);
      }, 100);
      return;
    }
  } catch (e) {}
  downloadBlob(html, title.replace(/[^\w\u0600-\u06FF-]+/g, '_') + '.html', 'text/html;charset=utf-8');
}

export function folderExportPdf(id) {
  const f = state.folders.find(x => x.id === id);
  if (!f) return;
  openPrintPdf(f.name, folderExportLines(f).split('\n'));
  window.toast(' ' + t('toast_folder_saved', f.name));
}

export function exportPostsTxt() {
  const items = state.postFavs || [];
  const lines = [' Saved posts — Telegram Explorer', ''];
  for (const it of items) lines.push('- @' + it.username + '/' + it.postId + ((it.text || '').replace(/\s+/g, ' ').trim() ? ' — ' + it.text.replace(/\s+/g, ' ').trim().slice(0, 120) : ''));
  if (!items.length) lines.push('(no saved posts)');
  downloadBlob(lines.join('\n'), 'tgexplorer-posts.txt', 'text/plain;charset=utf-8');
  window.toast(' ' + t('toast_post_saved'));
}

export function exportPostsPdf() {
  const items = state.postFavs || [];
  const lines = [];
  for (const it of items) lines.push('@' + it.username + '/' + it.postId + ' — ' + (it.text || '').replace(/\s+/g, ' ').trim().slice(0, 160));
  if (!items.length) lines.push('(no saved posts)');
  openPrintPdf('Saved posts — Telegram Explorer', lines);
  window.toast(' ' + t('toast_post_saved'));
}

export async function loadArchiveSources(seed, onProgress) {
  const names = Object.keys(seed);
  const sources = { ...seed };
  let done = 0;
  const CONCURRENCY = 8;
  let index = 0;
  async function worker() {
    while (index < names.length) {
      const u = names[index++];
      try {
        const r = await fetch('posts/' + encodeURIComponent(u) + '.json', { signal: AbortSignal.timeout(10000) });
        if (r.ok) {
          const arr = await r.json();
          if (Array.isArray(arr) && arr.length) sources[u] = arr;
        }
      } catch (e) {}
      done++;
      if (onProgress) onProgress(done, names.length);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return sources;
}
