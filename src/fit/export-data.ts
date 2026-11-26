import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Journal, Language } from './model';
import i18n from './i18n';
import { exportContent } from './export-content';

export async function exportPersonalData(journal: Journal, language: Language) {
  if (!await Sharing.isAvailableAsync()) return false;
  const data = exportContent(journal, language);
  const file = new File(Paths.cache, `fitvision-data-${data.exportedAt.slice(0, 10)}.json`);
  try {
    if (file.exists) file.delete();
    file.create();
    file.write(JSON.stringify(data, null, 2));
    await Sharing.shareAsync(file.uri, {
      dialogTitle: i18n.t('exportData', { lng: language }),
      mimeType: 'application/json',
      UTI: 'public.json',
    });
    return true;
  } finally {
    if (file.exists) file.delete();
  }
}
