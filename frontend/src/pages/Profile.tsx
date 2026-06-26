import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, parseError } from '../api/client';

type LandCard = {
  land_id: string;
  state: string;
  district: string;
  taluka: string;
  village: string;
  survey_number: string;
  land_area_ha: number;
  owner_name: string;
  nitrogen_rating: string;
  phosphorus_rating: string;
  potassium_rating: string;
  ph_value: number;
  soil_type: string;
  polygon?: any;
};

type BankAccount = {
  account_id: string;
  account_number: string;
  account_masked: string;
  ifsc: string;
  account_holder: string;
  bank_name: string;
  branch: string;
  balance: number;
  status: string;
  kyc_verified: boolean;
  npci_linked: boolean;
};

type Transaction = {
  txn_id: string;
  npci_ref: string;
  from_account: string;
  to_account: string;
  amount: number;
  purpose: string;
  narration: string;
  status: string;
  timestamp: string;
  balance_after: number;
  utr: string;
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

export default function Profile() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [me, setMe] = useState<any>(null);
  const [bank, setBank] = useState<BankAccount | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [meResp, bankResp, txnsResp] = await Promise.allSettled([
          api.get('/auth/me'),
          api.get('/bank/my-account'),
          api.get('/bank/my-transactions')
        ]);

        if (meResp.status === 'fulfilled') {
          setMe(meResp.value.data);
        } else {
          throw new Error('Failed to load user profile');
        }

        if (bankResp.status === 'fulfilled') {
          setBank(bankResp.value.data);
        }

        if (txnsResp.status === 'fulfilled') {
          setTransactions(txnsResp.value.data);
        }
      } catch (ex: any) {
        setErr(parseError(ex) || 'Failed to load profile details');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 'calc(100vh - 65px)' }}>
        <div style={{ fontSize: 16, color: '#6b7280' }}>Loading profile...</div>
      </div>
    );
  }

  const API_BASE = (import.meta.env.VITE_API_BASE as string) ?? 'http://localhost:8000';

  return (
    <div>
      {/* ── Banner ────────────────────────────────────────── */}
      <div style={{ position: 'relative', height: 180, overflow: 'hidden' }}>
        <img
          src="https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=1800&q=75"
          alt="Agriculture banner"
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 45%', filter: 'brightness(0.5)' }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(27,94,32,0.85) 0%, rgba(26,54,93,0.7) 100%)' }} />
        <div className="tricolor-stripe position-absolute top-0 start-0 end-0"><div /><div /><div /></div>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 32px', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ color: '#FFC107', fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 700, marginBottom: 6 }}>
              🌾 National e-Governance Portal
            </div>
            <h2 style={{ color: 'white', fontSize: 24, fontWeight: 800, margin: 0 }}>
              Farmer Profile &amp; Land Registry
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, margin: '4px 0 0' }}>
              Farmer ID: <span style={{ color: 'white', fontFamily: 'monospace' }}>{me?.farmer_id}</span>
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/bank-details" className="btn btn-secondary" style={{ padding: '10px 18px', borderRadius: 12, fontSize: 13, textDecoration: 'none' }}>
              🏦 Edit Bank
            </Link>
            <Link to="/add-land-card" className="btn btn-secondary" style={{ padding: '10px 18px', borderRadius: 12, fontSize: 13, textDecoration: 'none' }}>
              🌱 Add Land Card
            </Link>
          </div>
        </div>
      </div>

      <div className="container" style={{ marginTop: 24, paddingBottom: 60 }}>
        {err && <div className="error" style={{ marginBottom: 20 }}>{err}</div>}

        <div className="grid-3" style={{ gridTemplateColumns: '1fr 2fr', gap: 24, alignItems: 'start' }}>
          
          {/* ── Left Column: Personal info & KYC status ────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            
            {/* Farmer Card */}
            <div className="card" style={{ padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
                <div style={{
                  width: 60, height: 60, borderRadius: '50%',
                  background: 'linear-gradient(135deg, #FF9933 0%, #138808 100%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 28, color: 'white', border: '3px solid rgba(255, 255, 255, 0.2)'
                }}>
                  👨‍🌾
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{me?.full_name || me?.username}</h3>
                  <span className={`badge ${me?.kyc_status === 'verified' ? 'badge-ok' : 'badge-warn'}`} style={{ marginTop: 4, display: 'inline-block' }}>
                    {me?.kyc_status === 'verified' ? '✓ Verified KYC' : '⚠ KYC ' + (me?.kyc_status || 'Pending')}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                <div>
                  <span className="muted" style={{ display: 'block', fontSize: 11, textTransform: 'uppercase' }}>Phone Number</span>
                  <span style={{ fontWeight: 600 }}>{me?.phone}</span>
                </div>
                <div>
                  <span className="muted" style={{ display: 'block', fontSize: 11, textTransform: 'uppercase' }}>Aadhaar Number</span>
                  <span style={{ fontWeight: 600, fontFamily: 'monospace' }}>{me?.aadhaar_masked || 'Not Available'}</span>
                </div>
                <div>
                  <span className="muted" style={{ display: 'block', fontSize: 11, textTransform: 'uppercase' }}>Farmer Category</span>
                  <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{me?.farmer_category || 'Marginal'}</span>
                </div>
                <div>
                  <span className="muted" style={{ display: 'block', fontSize: 11, textTransform: 'uppercase' }}>Declared Annual Income</span>
                  <span style={{ fontWeight: 600, color: '#1B5E20' }}>₹{me?.annual_income?.toLocaleString() || '0'}</span>
                </div>
                <div>
                  <span className="muted" style={{ display: 'block', fontSize: 11, textTransform: 'uppercase' }}>Location</span>
                  <span style={{ fontWeight: 600 }}>
                    {[me?.village, me?.taluka, me?.district, me?.state].filter(Boolean).join(', ') || 'Not Specified'}
                  </span>
                </div>
              </div>
            </div>

            {/* Uploaded Documents */}
            <div className="card" style={{ padding: 24 }}>
              <h4 style={{ margin: '0 0 16px', fontSize: 14, textTransform: 'uppercase', letterSpacing: 0.5, color: '#4b5563' }}>
                📎 Uploaded Documents
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {me?.kyc_card_url ? (
                  <div style={{ border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden', background: 'var(--surface-2)' }}>
                    <img
                      src={`${API_BASE}${me.kyc_card_url}`}
                      alt="Uploaded KYC Card"
                      style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }}
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                    <div style={{ padding: '8px 12px', fontSize: 12, fontWeight: 600, color: '#047857', borderTop: '1px solid var(--border)' }}>
                      ✅ Aadhaar / Identity Card
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: '16px', textAlign: 'center', border: '2px dashed var(--border)', borderRadius: 12, fontSize: 13, color: 'var(--muted)' }}>
                    No identity card uploaded.<br />
                    <Link to="/kyc" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none', display: 'inline-block', marginTop: 6 }}>
                      Complete KYC verification ↗
                    </Link>
                  </div>
                )}

                {/* Farm Visit Photos */}
                {(me?.farm_visits || []).some((v: any) => v.photo_urls?.length) ? (
                  <div>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#4b5563', display: 'block', marginBottom: 8 }}>Field Verification Photos:</span>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {(me.farm_visits || []).map((visit: any, idx: number) => {
                        if (!visit.photo_urls?.length) return null;
                        return visit.photo_urls.map((url: string, pi: number) => (
                          <div key={`visit-${idx}-${pi}`} style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                            <img
                              src={`${API_BASE}${url}`}
                              alt={`Farm Visit ${idx + 1}`}
                              style={{ width: '100%', height: 80, objectFit: 'cover', display: 'block' }}
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                            />
                            <div style={{ padding: '4px 6px', fontSize: 9, color: 'var(--muted)', background: 'var(--surface-2)', borderTop: '1px solid var(--border)' }}>
                              Field Visit #{idx + 1}
                            </div>
                          </div>
                        ));
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

          </div>

          {/* ── Right Column: Land & Bank details ───────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            
            {/* Live Bank Details Card */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{
                background: 'linear-gradient(135deg, #1E3A8A 0%, #3B82F6 100%)',
                padding: '20px 24px', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <div>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, opacity: 0.8 }}>NPCI / DBT Linked Bank Account</div>
                  <h3 style={{ margin: '4px 0 0', fontSize: 20, color: 'white', fontWeight: 800 }}>
                    {bank ? bank.bank_name : (me?.bank_details?.bank_name || 'No Bank Details')}
                  </h3>
                  <div style={{ fontSize: 12, opacity: 0.9, marginTop: 4 }}>
                    Holder: {bank ? bank.account_holder : (me?.bank_details?.account_holder || '—')} &nbsp;·&nbsp;
                    IFSC: <span style={{ fontFamily: 'monospace' }}>{bank ? bank.ifsc : (me?.bank_details?.ifsc || '—')}</span>
                  </div>
                </div>
                {bank && (
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 10, textTransform: 'uppercase', opacity: 0.8 }}>Live Balance</div>
                    <div style={{ fontSize: 24, fontWeight: 900, color: '#4ADE80' }}>
                      ₹{bank.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ padding: 24 }}>
                {bank ? (
                  <div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
                      <span style={{ fontSize: 12, padding: '4px 10px', borderRadius: 20, background: '#D1FAE5', color: '#065F46', fontWeight: 600 }}>
                        ● Active Account
                      </span>
                      {bank.npci_linked && (
                        <span style={{ fontSize: 12, padding: '4px 10px', borderRadius: 20, background: '#DBEAFE', color: '#1E40AF', fontWeight: 600 }}>
                          ✓ NPCI Mapper Seeded
                        </span>
                      )}
                      <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 'auto' }}>
                        No: <b style={{ fontFamily: 'monospace' }}>{bank.account_masked}</b>
                      </span>
                    </div>

                    <h4 style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', margin: '0 0 10px' }}>
                      Recent DBT Disbursements
                    </h4>
                    {transactions.length === 0 ? (
                      <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0, padding: '10px 0' }}>
                        No direct benefit transfer (DBT) transactions recorded yet. Payouts will appear here when applications are approved.
                      </p>
                    ) : (
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ margin: 0, width: '100%', fontSize: 12.5 }}>
                          <thead>
                            <tr>
                              <th>UTR / Ref</th>
                              <th>Date</th>
                              <th>Purpose</th>
                              <th style={{ textAlign: 'right' }}>Amount</th>
                              <th style={{ textAlign: 'center' }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {transactions.map(txn => (
                              <tr key={txn.txn_id}>
                                <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--muted)' }}>
                                  {txn.utr || txn.txn_id}
                                </td>
                                <td className="muted">
                                  {new Date(txn.timestamp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                </td>
                                <td>
                                  <div>{txn.purpose}</div>
                                  <div style={{ fontSize: 10, color: 'var(--muted)' }}>Ref: {txn.npci_ref}</div>
                                </td>
                                <td style={{ textAlign: 'right', fontWeight: 700, color: '#16a34a' }}>
                                  +₹{txn.amount.toLocaleString('en-IN')}
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 4, background: '#dcfce7', color: '#15803d', fontWeight: 600 }}>
                                    {txn.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '16px 0' }}>
                    <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 12 }}>
                      No live bank account linked. Link your account to receive Direct Benefit Transfers (DBT) from schemes.
                    </p>
                    <Link to="/bank-details" className="btn btn-primary" style={{ padding: '8px 18px', fontSize: 13 }}>
                      🏦 Link Bank Details
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Land Cards & Soil Health Records */}
            <div className="card" style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 16 }}>Registered Land Cards &amp; Soil Records</h3>
                <Link to="/add-land-card" className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 12, borderRadius: 8 }}>
                  + Add Card
                </Link>
              </div>

              {!me?.land_cards || me.land_cards.length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', background: 'var(--surface-2)', borderRadius: 12 }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🌱</div>
                  <p style={{ color: 'var(--muted)', fontSize: 13, margin: 0 }}>No land health cards uploaded yet.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {me.land_cards.map((land: LandCard, index: number) => (
                    <div key={land.land_id || index} style={{
                      border: '1px solid var(--border)', borderRadius: 16, overflow: 'hidden', background: '#fcfdfd'
                    }}>
                      <div style={{ background: 'var(--surface-2)', padding: '10px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <b style={{ color: 'var(--primary)', fontSize: 13 }}>ID: {land.land_id}</b> &nbsp;·&nbsp;
                          <span style={{ fontSize: 12, color: 'var(--muted)' }}>Survey {land.survey_number}</span>
                        </div>
                        <span style={{ fontSize: 11, background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: 20, fontWeight: 600 }}>
                          {land.soil_type || 'Sandy'} Soil
                        </span>
                      </div>

                      <div style={{ padding: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', fontSize: 12.5 }}>
                        <div>
                          <span className="muted">Owner Name:</span><br />
                          <b>{land.owner_name}</b>
                        </div>
                        <div>
                          <span className="muted">Total Area:</span><br />
                          <b>{land.land_area_ha.toFixed(2)} Hectares</b>
                        </div>
                        <div>
                          <span className="muted">Location:</span><br />
                          <b>{land.village}, {land.district}, {land.state}</b>
                        </div>
                        <div>
                          <span className="muted">Soil Quality Ratings:</span><br />
                          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                            <span style={{ padding: '2px 6px', background: '#fee2e2', color: '#991b1b', borderRadius: 4, fontSize: 10, fontWeight: 700 }}>
                              N: {land.nitrogen_rating}
                            </span>
                            <span style={{ padding: '2px 6px', background: '#dcfce7', color: '#166534', borderRadius: 4, fontSize: 10, fontWeight: 700 }}>
                              P: {land.phosphorus_rating}
                            </span>
                            <span style={{ padding: '2px 6px', background: '#fef3c7', color: '#92400e', borderRadius: 4, fontSize: 10, fontWeight: 700 }}>
                              K: {land.potassium_rating}
                            </span>
                            <span style={{ padding: '2px 6px', background: '#f3e8ff', color: '#6b21a8', borderRadius: 4, fontSize: 10, fontWeight: 700 }}>
                              pH: {land.ph_value}
                            </span>
                          </div>
                        </div>

                        {land.polygon && (
                          <div style={{ gridColumn: 'span 2', marginTop: 4, paddingTop: 12, borderTop: '1px dashed var(--border)' }}>
                            <span className="muted" style={{ display: 'block', marginBottom: 4 }}>Registered GPS Polygon coordinates:</span>
                            <code style={{ fontSize: 10.5, color: '#c2410c', background: '#fff5f2', padding: '4px 8px', borderRadius: 6, display: 'block', wordBreak: 'break-all' }}>
                              {JSON.stringify(land.polygon.coordinates || land.polygon)}
                            </code>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Official Land Records Card */}
            {me?.land_records?.length > 0 && (
              <div className="card" style={{ padding: 24 }}>
                <h3 style={{ margin: '0 0 16px', fontSize: 16, color: '#4b5563' }}>Linked State land registry records</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {me.land_records.map((land: any) => (
                    <div key={land.land_id} style={{ padding: '12px 16px', border: '1px solid #e5e7eb', borderRadius: 12, background: '#fdfdfd' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontWeight: 700, fontSize: 13 }}>ID: {land.land_id}</span>
                        <span style={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}>✓ Matched in Gov Registry</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 12px', fontSize: 12 }}>
                        <div><span className="muted">Survey No:</span> <b>{land.survey_number}</b></div>
                        <div><span className="muted">Area (ha):</span> <b>{land.land_area_ha} ha</b></div>
                        <div><span className="muted">Registry Owner:</span> <b>{land.owner_name || land.ownership_details}</b></div>
                        <div><span className="muted">Location:</span> <b>{land.village}, {land.district}</b></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

        </div>
      </div>
    </div>
  );
}
