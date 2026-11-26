import type { Journal, Language } from './model';
import { exportContent } from './export-content';

export async function exportPersonalData(journal: Journal, language: Language) {
  if (typeof document === 'undefined') return false;
  const data = exportContent(journal, language);
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `fitvision-data-${data.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(link);
  try {
    link.click();
    return true;
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
