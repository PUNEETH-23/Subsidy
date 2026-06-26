import { useTranslation } from 'react-i18next';
import { Form } from 'react-bootstrap';
import { SUPPORTED_LANGUAGES } from '../i18n';

export default function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const current = (i18n.resolvedLanguage ?? i18n.language ?? 'en').split('-')[0];

  return (
    <Form.Select
      aria-label={t('common.language')}
      value={current}
      onChange={(e) => i18n.changeLanguage(e.target.value)}
      size="sm"
      style={{
        width: 'auto',
        minWidth: 110,
        padding: '6px 10px',
        fontSize: 13,
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 10,
      }}
    >
      {SUPPORTED_LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>{l.label}</option>
      ))}
    </Form.Select>
  );
}
