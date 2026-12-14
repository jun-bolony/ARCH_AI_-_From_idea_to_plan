import type { TranslateFunction } from '../context/LanguageContext';

export function localizeLegacySectionTitle(
  title: string,
  t: TranslateFunction,
): string {
  if (title === 'Database Entities') {
    return t('plan.databaseEntities');
  }
  if (title === 'API Endpoints') {
    return t('plan.apiEndpoints');
  }
  return title;
}

export function localizeLegacySectionColumn(
  sectionTitle: string,
  column: string,
  t: TranslateFunction,
): string {
  if (sectionTitle === 'Database Entities') {
    if (column === 'Entity') return t('plan.entity');
    if (column === 'Fields') return t('plan.fields');
  }

  if (sectionTitle === 'API Endpoints') {
    if (column === 'Method') return t('plan.method');
    if (column === 'Path') return t('plan.path');
    if (column === 'Description') return t('plan.description');
  }

  return column;
}
