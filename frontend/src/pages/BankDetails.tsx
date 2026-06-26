import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, parseError } from '../api/client';

export default function BankDetails() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [form, setForm] = useState({
    bank_name: '',
    account_number: '',
    ifsc: '',
    account_holder: '',
  });

  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/auth/me');
        if (data.bank_details) {
          setForm({
            bank_name: data.bank_details.bank_name || '',
            account_number: data.bank_details.account_number || '',
            ifsc: data.bank_details.ifsc || '',
            account_holder: data.bank_details.account_holder || '',
          });
        } else if (data.username) {
          // Prefill holder name with registered username as a helper
          setForm((f) => ({ ...f, account_holder: data.username }));
        }
      } catch (ex: any) {
        setErr(parseError(ex) || t('dashboard.failedToLoad'));
      } finally {
        setLoading(false);
      }
    })();
  }, [t]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setSuccess('');
    setBusy(true);

    if (!form.bank_name || form.bank_name.trim().length < 2) {
      setErr(t('bank.failed') + ': ' + t('bank.bankName') + ' must be at least 2 characters.');
      setBusy(false);
      return;
    }
    if (!form.account_number || form.account_number.trim().length < 8) {
      setErr(t('bank.failed') + ': ' + t('bank.accountNumber') + ' must be at least 8 digits.');
      setBusy(false);
      return;
    }
    if (!form.ifsc || form.ifsc.trim().length !== 11) {
      setErr(t('bank.failed') + ': ' + t('bank.ifsc') + ' must be exactly 11 characters.');
      setBusy(false);
      return;
    }
    if (!form.account_holder || form.account_holder.trim().length < 2) {
      setErr(t('bank.failed') + ': ' + t('bank.accountHolder') + ' must be at least 2 characters.');
      setBusy(false);
      return;
    }

    try {
      await api.post('/auth/bank-details', form);
      setSuccess(t('bank.success'));
      setTimeout(() => nav('/dashboard'), 1500);
    } catch (ex: any) {
      setErr(parseError(ex) || t('bank.failed'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 'calc(100vh - 65px)' }}>
        <div style={{ fontSize: 16, color: '#6b7280' }}>{t('common.loading')}</div>
      </div>
    );
  }

  return (
    <div style={{ background: 'linear-gradient(160deg, #fbfbfb 0%, #ffffff 60%, #f0fdf4 100%)', minHeight: 'calc(100vh - 65px)', padding: '40px 16px' }}>
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        
        {/* Header Section */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 16px', borderRadius: 999, background: '#dbeafe', border: '1px solid #bfdbfe', color: '#1e40af', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
            🏦 {t('bank.title')}
          </div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, color: '#111827', letterSpacing: '-0.02em' }}>
            {t('bank.title')}
          </h1>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: '#6b7280', lineHeight: 1.5 }}>
            {t('bank.subtitle')}
          </p>
        </div>

        {/* Form Card */}
        <div className="card" style={{ padding: 32, borderRadius: 24, boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.05), 0 10px 10px -5px rgba(0, 0, 0, 0.01)' }}>
          {err && <div className="error" style={{ marginBottom: 20 }}>{err}</div>}
          {success && <div className="success" style={{ marginBottom: 20 }}>{success}</div>}

          <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            
            {/* Bank Name */}
            <div>
              <label htmlFor="bank_name" style={{ display: 'block', fontWeight: 600, fontSize: 13, color: '#374151', marginBottom: 6 }}>
                {t('bank.bankName')}
              </label>
              <input
                id="bank_name"
                type="text"
                className="input"
                value={form.bank_name}
                onChange={set('bank_name')}
                placeholder="e.g. State Bank of India"
                disabled={busy}
                required
                style={{ width: '100%', padding: '12px 16px', borderRadius: 12, border: '1px solid #d1d5db', fontSize: 14 }}
              />
            </div>

            {/* Account Holder Name */}
            <div>
              <label htmlFor="account_holder" style={{ display: 'block', fontWeight: 600, fontSize: 13, color: '#374151', marginBottom: 6 }}>
                {t('bank.accountHolder')}
              </label>
              <input
                id="account_holder"
                type="text"
                className="input"
                value={form.account_holder}
                onChange={set('account_holder')}
                placeholder={t('bank.holderPlaceholder')}
                disabled={busy}
                required
                style={{ width: '100%', padding: '12px 16px', borderRadius: 12, border: '1px solid #d1d5db', fontSize: 14 }}
              />
              <p style={{ margin: '4px 0 0', fontSize: 12, color: '#6b7280' }}>
                {t('bank.nameHelp')}
              </p>
            </div>

            {/* Account Number */}
            <div>
              <label htmlFor="account_number" style={{ display: 'block', fontWeight: 600, fontSize: 13, color: '#374151', marginBottom: 6 }}>
                {t('bank.accountNumber')}
              </label>
              <input
                id="account_number"
                type="text"
                className="input"
                value={form.account_number}
                onChange={set('account_number')}
                placeholder={t('bank.accountPlaceholder')}
                disabled={busy}
                required
                style={{ width: '100%', padding: '12px 16px', borderRadius: 12, border: '1px solid #d1d5db', fontSize: 14 }}
              />
            </div>

            {/* IFSC Code */}
            <div>
              <label htmlFor="ifsc" style={{ display: 'block', fontWeight: 600, fontSize: 13, color: '#374151', marginBottom: 6 }}>
                {t('bank.ifsc')}
              </label>
              <input
                id="ifsc"
                type="text"
                className="input"
                value={form.ifsc}
                onChange={set('ifsc')}
                placeholder={t('bank.ifscPlaceholder')}
                disabled={busy}
                required
                style={{ width: '100%', padding: '12px 16px', borderRadius: 12, border: '1px solid #d1d5db', fontSize: 14, textTransform: 'uppercase' }}
              />
            </div>

            {/* Sync Notice */}
            <div style={{ padding: '16px 20px', borderRadius: 16, background: '#f9fafb', border: '1px solid #f3f4f6', fontSize: 12, color: '#4b5563', display: 'flex', alignItems: 'flex-start', gap: 12, marginTop: 8 }}>
              <span style={{ fontSize: 18 }}>🛡️</span>
              <div>
                <b style={{ color: '#1f2937' }}>Direct Benefit Transfer (DBT) Sync</b>
                <p style={{ margin: '4px 0 0', lineHeight: 1.4 }}>
                  Saving updates your profile and automatically maps your custom account in our mock banking server. Subsequent subsidy disbursements will be routed here.
                </p>
              </div>
            </div>

            {/* Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => nav('/dashboard')}
                disabled={busy}
                style={{ padding: '12px 24px', borderRadius: 14, fontSize: 14 }}
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy}
                style={{ padding: '12px 28px', borderRadius: 14, fontSize: 14 }}
              >
                {busy ? t('bank.saving') : t('bank.save')}
              </button>
            </div>

          </form>
        </div>

      </div>
    </div>
  );
}
