import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, parseError } from '../api/client';
import SubsidyRecommendationButton from '../components/SubsidyRecommendationButton';


type Application = {
  application_id: string;
  scheme_id: string;
  status: string;
  declared_land_ha: number;
  verified_land_ha?: number;
  crop_type: string;
  created_at: string;
  scheme_name?: string;
};

const statusBadge = (s: string) => {
  const map: Record<string, string> = {
    SUBMITTED: 'badge-info', VERIFYING: 'badge-info',
    APPROVED: 'badge-ok', DISBURSED: 'badge-ok',
    REJECTED: 'badge-err', FLAGGED: 'badge-warn', DBT_FAILED: 'badge-err',
  };
  return map[s] ?? 'badge-muted';
};

const statusColor: Record<string, string> = {
  APPROVED: '#22C55E', DISBURSED: '#22C55E',
  REJECTED: '#EF4444', DBT_FAILED: '#EF4444',
  FLAGGED: '#F59E0B', SUBMITTED: '#4CAF50', VERIFYING: '#4CAF50',
};

const CROP_IMAGES: Record<string, string> = {
  wheat:       'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=400&q=70',
  rice:        'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=400&q=70',
  sugarcane:   'https://images.unsplash.com/photo-1605000797499-95a51c5269ae?w=400&q=70',
  maize:       'https://images.unsplash.com/photo-1601593946098-19df3b37b732?w=400&q=70',
  cotton:      'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=400&q=70',
  pulses:      'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=400&q=70',
  vegetables:  'https://images.unsplash.com/photo-1592982537447-6f2a6a0c7c10?w=400&q=70',
  other:       'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=400&q=70',
};

export default function Dashboard() {
  const { t } = useTranslation();
  const [apps, setApps] = useState<Application[]>([]);
  const [me, setMe] = useState<any>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [app, meResp] = await Promise.all([api.get('/applications/'), api.get('/auth/me')]);
        setApps(app.data);
        setMe(meResp.data);
      } catch (ex: any) {
        setErr(parseError(ex) || t('dashboard.failedToLoad'));
      }
    })();
  }, [t]);

  const approved = apps.filter(a => ['APPROVED', 'DISBURSED'].includes(a.status)).length;
  const pending = apps.filter(a => ['SUBMITTED', 'VERIFYING'].includes(a.status)).length;
  const flagged = apps.filter(a => a.status === 'FLAGGED').length;

  return (
    <div>
      {/* ── Hero banner ──────────────────────────────────────── */}
      <div style={{ position: 'relative', height: 200, overflow: 'hidden' }}>
        <img
          src="https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=1800&q=75"
          alt="Indian farm aerial view"
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 35%' }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(46,125,50,0.9) 0%, rgba(38,50,56,0.75) 100%)' }} />
        <div className="tricolor-stripe position-absolute top-0 start-0 end-0"><div /><div /><div /></div>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 32px', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ color: '#4CAF50', fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 600, marginBottom: 8 }}>
              🌾 Kisan Seva Portal
            </div>
            <h2 style={{ color: 'white', fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
              {t('dashboard.welcome')}{me?.full_name ? `, ${me.full_name}` : ''}
            </h2>
            {me && (
              <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13, margin: '6px 0 0' }}>
                ID: <b style={{ color: 'rgba(255,255,255,0.85)' }}>{me.farmer_id}</b>
                &nbsp;·&nbsp; {me.district}, {me.state}
                &nbsp;·&nbsp; ₹{me.annual_income?.toLocaleString()} income
              </p>
            )}
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexShrink: 0 }}>
            <SubsidyRecommendationButton />
            <Link to="/bank-details" className="btn btn-secondary"
              style={{ padding: '12px 24px', borderRadius: 14, fontSize: 14, textDecoration: 'none', marginRight: 12 }}>
              {t('bank.bankDetailsButton')}
            </Link>
            <Link to="/add-land-card" className="btn btn-secondary"
              style={{ padding: '12px 24px', borderRadius: 14, fontSize: 14, textDecoration: 'none', marginRight: 12 }}>
              {t('landCard.addLandCard')}
            </Link>
            <Link to="/apply" className="btn btn-primary"
              style={{ padding: '12px 24px', borderRadius: 14, fontSize: 14, textDecoration: 'none' }}>
              + {t('dashboard.newApplication')}
            </Link>
          </div>

        </div>
      </div>

      <div className="container">

        {/* ── Quick stats ──────────────────────────────────────── */}
        <div className="grid-3" style={{ marginTop: 0 }}>
          {[
            { label: 'Total Applications', val: apps.length, icon: '📋', color: '#2E7D32' },
            { label: 'Approved / Disbursed', val: approved, icon: '✅', color: '#22C55E' },
            { label: 'Pending Review', val: pending, icon: '⏳', color: '#F59E0B' },
          ].map(s => (
            <div key={s.label} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 22px', margin: 0 }}>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: s.color + '12', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>
                {s.icon}
              </div>
              <div>
                <div style={{ fontSize: 26, fontWeight: 800, color: s.color, letterSpacing: '-0.03em' }}>{s.val}</div>
                <div style={{ fontSize: 12, color: '#607D8B', marginTop: 1 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ── Government profile card ──────────────────────────── */}
        {me?.government_profile && (
          <div className="card" style={{ overflow: 'hidden', padding: 0 }}>
            {/* Card header with image */}
            <div style={{ position: 'relative', height: 100 }}>
              <img
                src="https://images.unsplash.com/photo-1592982537447-6f2a6a0c7c10?w=1200&q=70"
                alt="Farmland"
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 60%', filter: 'brightness(0.45)' }}
              />
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', gap: 14, padding: '0 24px' }}>
                <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'linear-gradient(135deg, var(--primary), var(--secondary))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0, border: '2px solid rgba(255,255,255,0.3)' }}>
                  👨‍🌾
                </div>
                <div>
                  <h3 style={{ margin: 0, color: 'white', fontSize: 16, fontWeight: 700 }}>Unified Farmer Profile</h3>
                  <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 2 }}>
                    Linked via Aadhaar · Ministry of Agriculture &amp; Farmers Welfare
                  </div>
                </div>
              </div>
            </div>

            <div style={{ padding: 24 }}>
              <div className="grid-2">
                <div>
                  <span className="muted">Personal details</span><br />
                  {me.government_profile.personal?.age} years · {me.government_profile.personal?.gender}<br />
                  <span className="muted">{me.government_profile.personal?.address}</span>
                </div>
                <div>
                  <span className="muted">Farmer category</span><br />
                  {me.farmer_category || me.government_profile.farmer_category}
                </div>
                <div>
                  <span className="muted">Land ownership</span><br />
                  {(me.land_records || []).map((land: any) => (
                    <div key={land.land_id} style={{ marginBottom: 8 }}>
                      <b>{land.land_id}</b> · Survey {land.survey_number} · {land.land_area_ha} ha · {land.ownership_details}
                      <br /><span className="muted">{land.soil_type} · {land.irrigation_availability} · {land.village}, {land.district}</span>
                    </div>
                  ))}
                  {me?.land_cards?.length > 0 && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #e5e7eb' }}>
                      <span style={{ fontWeight: 600, color: 'var(--primary)', fontSize: 12, display: 'block', marginBottom: 4 }}>Registered Soil Health Cards:</span>
                      {me.land_cards.map((land: any) => (
                        <div key={land.land_id} style={{ fontSize: 13, marginBottom: 6 }}>
                          <b>{land.land_id}</b> · Survey {land.survey_number} · {land.land_area_ha} ha (pH: {land.ph_value})
                          <br /><span className="muted" style={{ fontSize: 11 }}>{land.soil_type} · N: {land.nitrogen_rating}, P: {land.phosphorus_rating}, K: {land.potassium_rating} · {land.village}, {land.district}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <span className="muted">Financial records</span><br />
                  Loans: {me.financial_records?.loan_details?.length ?? 0} · Insurance: {me.financial_records?.insurance_details?.length ?? 0} · Subsidies: {me.financial_records?.subsidy_history?.length ?? 0}
                </div>
              </div>
              {me.crop_history?.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <span className="muted">Crop history</span>
                  <table style={{ marginTop: 6 }}>
                    <thead><tr><th>Season</th><th>Crop</th><th>Yield</th></tr></thead>
                    <tbody>
                      {me.crop_history.map((row: any, i: number) => (
                        <tr key={`${row.season}-${i}`}>
                          <td>{row.season}</td>
                          <td style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <img src={CROP_IMAGES[row.crop] || CROP_IMAGES.other} alt={row.crop}
                              style={{ width: 24, height: 24, borderRadius: 6, objectFit: 'cover' }} />
                            {row.crop}
                          </td>
                          <td>{row.yield_t_per_ha ? `${row.yield_t_per_ha} t/ha` : 'Not available'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ── Uploaded Documents Gallery ──────────────────────────── */}
              {(me.kyc_card_url || (me.farm_visits?.length > 0)) && (
                <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px dashed var(--border)' }}>
                  <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1 }}>
                    📎 Uploaded Documents
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>

                    {/* KYC Card */}
                    {me.kyc_card_url && (() => {
                      const API_BASE = (import.meta.env.VITE_API_BASE as string) ?? 'http://localhost:8000';
                      return (
                        <div style={{
                          border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden',
                          width: 160, flexShrink: 0, background: 'var(--surface-2)',
                        }}>
                          <img
                            src={`${API_BASE}${me.kyc_card_url}`}
                            alt="KYC Card"
                            style={{ width: '100%', height: 100, objectFit: 'cover', display: 'block' }}
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                          <div style={{ padding: '6px 10px', fontSize: 11, fontWeight: 600, color: '#047857' }}>
                            ✅ KYC Card
                          </div>
                          <div style={{ padding: '0 10px 8px', fontSize: 10, color: 'var(--muted)' }}>
                            Identity verified
                          </div>
                        </div>
                      );
                    })()}

                    {/* Farm Visit Photos */}
                    {(me.farm_visits || []).map((visit: any, idx: number) => {
                      if (!visit.photo_urls?.length) return null;
                      const API_BASE = (import.meta.env.VITE_API_BASE as string) ?? 'http://localhost:8000';
                      return visit.photo_urls.map((url: string, pi: number) => (
                        <div key={`visit-${idx}-${pi}`} style={{
                          border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden',
                          width: 160, flexShrink: 0, background: 'var(--surface-2)',
                        }}>
                          <img
                            src={`${API_BASE}${url}`}
                            alt={`Farm Visit ${idx + 1}`}
                            style={{ width: '100%', height: 100, objectFit: 'cover', display: 'block' }}
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                          <div style={{ padding: '6px 10px', fontSize: 11, fontWeight: 600, color: '#0ea5e9' }}>
                            📷 Farm Visit {idx + 1}
                          </div>
                          <div style={{ padding: '0 10px 8px', fontSize: 10, color: 'var(--muted)' }}>
                            {visit.gps_lat ? `GPS: ${visit.gps_lat.toFixed(4)}, ${visit.gps_lon.toFixed(4)}` : 'Field photo'}
                          </div>
                        </div>
                      ));
                    })}
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* ── Applications table ───────────────────────────────── */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0 }}>{t('dashboard.yourApplications')}</h3>
            {flagged > 0 && (
              <span className="badge badge-warn">⚠ {flagged} flagged</span>
            )}
          </div>
          {err && <div className="error">{err}</div>}
          {apps.length === 0 && (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🌱</div>
              <p className="muted">{t('dashboard.noneYet')}</p>
              <Link to="/apply" className="btn btn-primary" style={{ marginTop: 8 }}>{t('dashboard.newApplication')}</Link>
            </div>
          )}
          {apps.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>{t('dashboard.cols.id')}</th>
                    <th>Crop</th>
                    <th>{t('dashboard.cols.scheme')}</th>
                    <th>{t('dashboard.cols.declared')}</th>
                    <th>{t('dashboard.cols.verified')}</th>
                    <th>{t('dashboard.cols.status')}</th>
                    <th>{t('dashboard.cols.created')}</th>
                  </tr>
                </thead>
                <tbody>
                  {apps.map((a) => (
                    <tr key={a.application_id}
                      onClick={() => { window.location.href = `/applications/${a.application_id}`; }}
                      style={{ cursor: 'pointer' }}>
                      <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--muted)' }}>{a.application_id.slice(0, 12)}…</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <img src={CROP_IMAGES[a.crop_type] || CROP_IMAGES.other} alt={a.crop_type}
                            style={{ width: 28, height: 28, borderRadius: 8, objectFit: 'cover' }} />
                          <span style={{ textTransform: 'capitalize' }}>{a.crop_type}</span>
                        </div>
                      </td>
                      <td>{a.scheme_name || a.scheme_id.replace('S-', '')}</td>
                      <td>{a.declared_land_ha.toFixed(2)} ha</td>
                      <td>{a.verified_land_ha != null ? `${a.verified_land_ha.toFixed(2)} ha` : '—'}</td>
                      <td>
                        <span className={`badge ${statusBadge(a.status)}`}
                          style={{ color: statusColor[a.status] }}>
                          {a.status}
                        </span>
                      </td>
                      <td className="muted">{new Date(a.created_at).toLocaleDateString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
