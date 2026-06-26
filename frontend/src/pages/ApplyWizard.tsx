import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapContainer, TileLayer, Polygon, useMap } from 'react-leaflet';
import L from 'leaflet';
import { api, parseError } from '../api/client';

type Scheme = {
  scheme_id: string;
  scheme_name: string;
  description: string;
  benefit_amount: number;
  crop_required: string;
  min_land_hectares: number;
};

const CROPS = ['wheat', 'rice', 'sugarcane', 'maize', 'cotton', 'pulses', 'vegetables', 'other'];
const SEASONS = ['rabi-2026', 'kharif-2026', 'zaid-2026', 'annual-2026'];
const IRRIGATION = ['rainfed', 'borewell', 'canal', 'tank', 'drip', 'sprinkler'];

function FlyTo({ polygon }: { polygon: { coordinates: number[][][] } | null }) {
  const map = useMap();
  useEffect(() => {
    if (!polygon) return;
    const ring = polygon.coordinates[0];
    const latlngs = ring.map(([lng, lat]) => [lat, lng]) as [number, number][];
    const bounds = L.latLngBounds(latlngs);
    map.fitBounds(bounds, { maxZoom: 17 });
  }, [polygon, map]);
  return null;
}

export default function ApplyWizard() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const [step, setStep] = useState(1);
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [selected, setSelected] = useState<string>('');
  
  const [form, setForm] = useState({
    declared_land_ha: '',
    annual_income: '',
    crop_type: 'wheat',
    crop_season: 'rabi-2026',
    irrigation_method: 'rainfed',
    fertilizer_usage: '',
    estimated_production: '',
  });

  const [polygon, setPolygon] = useState<{ type: 'Polygon'; coordinates: number[][][] } | null>(null);
  const [pickedParcelId, setPickedParcelId] = useState<string>('');
  const [landCards, setLandCards] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const [loadingLandCards, setLoadingLandCards] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  // RAG Verification states
  const [ragResult, setRagResult] = useState<{
    eligible: boolean;
    match_explanation: string;
    confidence: number;
    warnings: string[];
  } | null>(null);
  const [ragLoading, setRagLoading] = useState(false);
  const [ragError, setRagError] = useState('');

  const selectLandCard = (card: any, userProfile?: any) => {
    const resolvedUser = userProfile || me;
    const defaultCrop = card.ocr_crop_type || (resolvedUser?.crop_history?.[0]?.crop) || 'wheat';
    const cropName = CROPS.includes(defaultCrop) ? defaultCrop : 'wheat';

    setForm((current) => ({
      ...current,
      declared_land_ha: String(card.land_area_ha || ''),
      annual_income: String(resolvedUser?.annual_income || ''),
      crop_type: cropName,
    }));

    if (card.polygon) {
      setPolygon(card.polygon);
    }
    setPickedParcelId(card.land_id);
  };

  useEffect(() => {
    setLoadingLandCards(true);
    Promise.all([
      api.get('/auth/land-cards'),
      api.get('/auth/me')
    ]).then(([lcResp, meResp]) => {
      const cards = lcResp.data || [];
      const userMe = meResp.data;
      setLandCards(cards);
      setMe(userMe);

      if (cards.length > 0) {
        selectLandCard(cards[0], userMe);
      }
    }).catch((ex) => {
      setErr(parseError(ex));
    }).finally(() => {
      setLoadingLandCards(false);
    });
  }, []);

  const handleLandCardChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const cardId = e.target.value;
    const card = landCards.find(lc => lc.land_id === cardId);
    if (card) {
      selectLandCard(card);
    }
  };

  useEffect(() => {
    if (step !== 2) return;
    const land = Number(form.declared_land_ha || 1);
    api.get('/schemes/recommend', { params: { declared_land_ha: land, crop_type: form.crop_type } })
      .then((r) => setSchemes(r.data))
      .catch((ex) => setErr(parseError(ex) || t('apply.schemeCard.failedSchemes')));
  }, [step, form.crop_type, form.declared_land_ha, t]);

  const goToReviewStep = async () => {
    setStep(3);
    setRagLoading(true);
    setRagError('');
    setRagResult(null);
    try {
      const response = await api.post('/applications/verify-rag', {
        land_id: pickedParcelId,
        scheme_id: selected,
      });
      setRagResult(response.data);
    } catch (ex: any) {
      setRagError(parseError(ex) || 'RAG eligibility verification failed.');
    } finally {
      setRagLoading(false);
    }
  };

  const onSubmit = async () => {
    setErr('');
    if (!selected) return setErr(t('apply.errors.pickScheme') || 'Please select a scheme.');
    if (!pickedParcelId) return setErr('Please select a valid land card.');
    if (!polygon) return setErr('Selected land card has no valid boundary coordinates.');
    if (!form.declared_land_ha) return setErr(t('apply.errors.enterLand') || 'Please specify land area.');

    setBusy(true);
    try {
      const { data } = await api.post('/applications/', {
        scheme_id: selected,
        land_id: pickedParcelId,
        parcel_polygon: polygon,
        declared_land_ha: Number(form.declared_land_ha),
        crop_type: form.crop_type,
        annual_income: Number(form.annual_income || 0),
        crop_season: form.crop_season,
        irrigation_method: form.irrigation_method,
        fertilizer_usage: form.fertilizer_usage || undefined,
        estimated_production: form.estimated_production ? Number(form.estimated_production) : undefined,
      });
      nav(`/applications/${data.application_id}`);
    } catch (ex: any) {
      console.error('Application submit failed', {
        status: ex?.response?.status,
        data: ex?.response?.data,
        message: ex?.message,
      });
      setErr(parseError(ex) || ex?.response?.data?.verification_error || t('apply.errors.submitFailed') || 'Failed to submit application.');
    } finally {
      setBusy(false);
    }
  };

  const polygonLatLngs: [number, number][] | undefined = polygon
    ? (polygon.coordinates[0].map(([lng, lat]) => [lat, lng]) as [number, number][])
    : undefined;

  const stepLabels = [
    t('apply.steps.declare') || 'Select Land & Details',
    t('apply.steps.scheme') || 'Choose Scheme',
    t('apply.steps.review') || 'Review & RAG Verification',
  ];

  if (loadingLandCards) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 'calc(100vh - 65px)' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ margin: '0 auto 12px' }}></div>
          <p className="muted">Loading Soil/Land Health Cards...</p>
        </div>
      </div>
    );
  }

  if (landCards.length === 0) {
    return (
      <div style={{ background: 'linear-gradient(160deg, #fafaf9 0%, #ffffff 60%, #f0fdf4 100%)', minHeight: 'calc(100vh - 65px)', padding: '40px 16px' }}>
        <div style={{ maxWidth: 600, margin: '40px auto' }} className="card">
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <div style={{ fontSize: 64, marginBottom: 16 }}>🌾</div>
            <h3 style={{ fontSize: 22, fontWeight: 800, color: '#111827', margin: '0 0 12px' }}>Soil/Land Card Required</h3>
            <p className="muted" style={{ fontSize: 15, lineHeight: 1.6, marginBottom: 24 }}>
              Before applying for any agriculture subsidy, you must register your land details by uploading a Soil Health or Land Registry Card. This verifies your crop eligibility, NPK soil ratings, and geofence coordinates.
            </p>
            <button className="btn btn-primary" style={{ padding: '12px 28px', borderRadius: 14, fontWeight: 700 }}
              onClick={() => nav('/add-land-card')}>
              🌱 Register Soil/Land Card
            </button>
          </div>
        </div>
      </div>
    );
  }

  const selectedLandCard = landCards.find(lc => lc.land_id === pickedParcelId);

  return (
    <div>
      {/* ── Apply wizard header ───────────────────────────── */}
      <div style={{ position: 'relative', height: 120, overflow: 'hidden' }}>
        <img src="https://images.unsplash.com/photo-1592982537447-6f2a6a0c7c10?w=1600&q=70"
          alt="Terrace farming India"
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 40%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(0,40,20,0.9) 0%, rgba(0,80,40,0.7) 100%)' }} />
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', height: 3 }}>
          <div style={{ flex: 1, background: '#FF9933' }} />
          <div style={{ flex: 1, background: '#ffffff' }} />
          <div style={{ flex: 1, background: '#138808' }} />
        </div>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 32px' }}>
          <div>
            <div style={{ color: '#4CAF50', fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 600 }}>PM-KISAN · PMFBY · PM-KUSUM &amp; 60+ schemes</div>
            <h2 style={{ color: 'white', fontSize: 20, fontWeight: 800, margin: '4px 0 0', letterSpacing: '-0.02em' }}>
              📋 Apply for Agricultural Subsidy
            </h2>
          </div>
        </div>
      </div>

      <div className="container">
        <div className="stepper">
          {stepLabels.map((label, i) => (
            <div key={label} className={`step ${step === i + 1 ? 'active' : step > i + 1 ? 'done' : ''}`}>
              {i + 1}. {label}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 24, alignItems: 'start' }}>
            <div className="card">
              <h3>{t('apply.declareCard.title') || 'Select Land & Declare Details'}</h3>
              
              <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Select Land Card / Plot ID</label>
              <select value={pickedParcelId} onChange={handleLandCardChange} style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db', marginBottom: 16 }}>
                {landCards.map((lc) => (
                  <option key={lc.land_id} value={lc.land_id}>
                    {lc.land_id} - Survey {lc.survey_number} ({lc.village}, {lc.district})
                  </option>
                ))}
              </select>

              <div className="grid-2">
                <div>
                  <label>{t('apply.declareCard.landSize') || 'Land Size (Hectares)'}</label>
                  <input type="number" step="0.01" min="0.1" value={form.declared_land_ha}
                    onChange={(e) => setForm({ ...form, declared_land_ha: e.target.value })} />
                </div>
                <div>
                  <label>{t('apply.declareCard.cropType') || 'Crop Type'}</label>
                  <select value={form.crop_type} onChange={(e) => setForm({ ...form, crop_type: e.target.value })}>
                    {CROPS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid-2">
                <div>
                  <label>Crop season</label>
                  <select value={form.crop_season} onChange={(e) => setForm({ ...form, crop_season: e.target.value })}>
                    {SEASONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label>Irrigation method</label>
                  <select value={form.irrigation_method} onChange={(e) => setForm({ ...form, irrigation_method: e.target.value })}>
                    {IRRIGATION.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid-2">
                <div>
                  <label>Fertilizer usage</label>
                  <input value={form.fertilizer_usage}
                    onChange={(e) => setForm({ ...form, fertilizer_usage: e.target.value })}
                    placeholder="Urea 50kg, DAP 25kg" />
                </div>
                <div>
                  <label>Estimated production (tonnes)</label>
                  <input type="number" step="0.01" min="0" value={form.estimated_production}
                    onChange={(e) => setForm({ ...form, estimated_production: e.target.value })} />
                </div>
              </div>

              <label>{t('apply.declareCard.annualIncome') || 'Annual Income (₹)'}</label>
              <input type="number" value={form.annual_income}
                onChange={(e) => setForm({ ...form, annual_income: e.target.value })} />

              <button className="btn btn-primary" style={{ marginTop: 16, width: '100%' }}
                onClick={() => setStep(2)} disabled={!form.declared_land_ha}>
                {t('apply.declareCard.next') || 'Proceed to Schemes'}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontWeight: 600 }}>
                  🗺️ Plot Location Boundary
                </div>
                <MapContainer center={[18.5204, 73.8567]} zoom={7} style={{ height: 260 }}>
                  <TileLayer
                    attribution='&copy; OpenStreetMap'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {polygonLatLngs && <Polygon positions={polygonLatLngs} pathOptions={{ color: '#22c55e', fillOpacity: 0.3 }} />}
                  <FlyTo polygon={polygon} />
                </MapContainer>
                {selectedLandCard && (
                  <div style={{ padding: 14, fontSize: 13, background: 'white' }}>
                    <span className="muted">Owner:</span> <b>{selectedLandCard.owner_name}</b><br />
                    <span className="muted">Location:</span> {selectedLandCard.village}, {selectedLandCard.district}, {selectedLandCard.state}
                  </div>
                )}
              </div>

              {selectedLandCard && (
                <div className="card" style={{ borderLeft: '4px solid #2E7D32' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: 14, color: '#14532d' }}>🧪 Registered Soil Report Ratings</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 12px', fontSize: 13 }}>
                    <div><span className="muted">pH Value:</span> <b>{selectedLandCard.ph_value}</b></div>
                    <div><span className="muted">Soil Type:</span> <span style={{ textTransform: 'capitalize' }}><b>{selectedLandCard.soil_type}</b></span></div>
                    <div><span className="muted">Nitrogen (N):</span> <b>{selectedLandCard.nitrogen_rating}</b></div>
                    <div><span className="muted">Phosphorus (P):</span> <b>{selectedLandCard.phosphorus_rating}</b></div>
                    <div><span className="muted">Potassium (K):</span> <b>{selectedLandCard.potassium_rating}</b></div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="card">
            <h3>{t('apply.schemeCard.title') || 'Select Matching Scheme'}</h3>
            {err && <div className="error">{err}</div>}
            {schemes.length === 0 && <p className="muted">{t('apply.schemeCard.noneMatching') || 'No matching schemes found for your land size and crop.'}</p>}
            
            <div style={{ display: 'grid', gap: 12 }}>
              {schemes.map((s) => (
                <div
                  key={s.scheme_id}
                  className="card"
                  onClick={() => setSelected(s.scheme_id)}
                  style={{
                    cursor: 'pointer',
                    borderColor: selected === s.scheme_id ? 'var(--primary)' : 'var(--border)',
                    margin: 0,
                    transition: 'all 0.2s',
                    transform: selected === s.scheme_id ? 'scale(1.01)' : 'none',
                    boxShadow: selected === s.scheme_id ? '0 4px 12px rgba(34,197,94,0.1)' : 'none',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <b>{s.scheme_name}</b>
                      <p className="muted" style={{ margin: '4px 0' }}>{s.description}</p>
                      <span className="muted" style={{ fontSize: 12 }}>
                        {t('apply.schemeCard.crop') || 'Crop'}: {s.crop_required} · {t('apply.schemeCard.min') || 'Min'}: {s.min_land_hectares} {t('apply.schemeCard.ha') || 'ha'}
                      </span>
                    </div>
                    <span className="badge badge-ok">₹{s.benefit_amount.toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
            
            <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary" onClick={() => setStep(1)}>{t('apply.schemeCard.back') || 'Back'}</button>
              <button className="btn btn-primary" onClick={goToReviewStep} disabled={!selected}>{t('apply.schemeCard.next') || 'Proceed to Review'}</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="card">
            <h3>{t('apply.reviewCard.title') || 'Review & RAG Eligibility Verification'}</h3>
            
            {/* RAG Results Display */}
            {ragLoading && (
              <div style={{ padding: '24px', textAlign: 'center', background: '#f8fafc', borderRadius: 16, border: '1px dashed #cbd5e1', marginBottom: 20 }}>
                <div className="spinner" style={{ margin: '0 auto 12px' }}></div>
                <p style={{ margin: 0, fontWeight: 700, color: 'var(--primary)' }}>Running AI RAG Eligibility Verification...</p>
                <p className="muted" style={{ fontSize: 12, margin: '4px 0 0' }}>Consulting official scheme circular documents in knowledge store</p>
              </div>
            )}

            {ragError && (
              <div style={{ padding: '16px', background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 16, color: '#EF4444', marginBottom: 20 }}>
                <h4 style={{ margin: '0 0 6px', fontSize: 14 }}>⚠️ AI Verification Error</h4>
                <p style={{ margin: 0, fontSize: 13 }}>{ragError}</p>
              </div>
            )}

            {ragResult && (
              <div style={{ 
                padding: '20px', 
                background: ragResult.eligible ? '#f0fdf4' : '#fef2f2', 
                border: `1px solid ${ragResult.eligible ? '#bbf7d0' : '#fca5a5'}`, 
                borderRadius: 16, 
                marginBottom: 20 
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span style={{ 
                    fontWeight: 800, 
                    fontSize: 13, 
                    padding: '6px 12px', 
                    borderRadius: 8, 
                    color: ragResult.eligible ? '#2E7D32' : '#EF4444', 
                    background: ragResult.eligible ? '#dcfce7' : '#fee2e2',
                    letterSpacing: '0.05em'
                  }}>
                    {ragResult.eligible ? '✓ RAG VERIFIED ELIGIBLE' : '✗ RAG INELIGIBLE'}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#4b5563' }}>
                    Confidence: <b>{(ragResult.confidence * 100).toFixed(0)}%</b>
                  </span>
                </div>
                
                <p style={{ margin: '0 0 16px 0', fontSize: 14, color: '#1f2937', lineHeight: 1.5 }}>
                  {ragResult.match_explanation}
                </p>

                {ragResult.warnings && ragResult.warnings.length > 0 && (
                  <div style={{ paddingTop: 12, borderTop: '1px solid rgba(0,0,0,0.06)' }}>
                    <h4 style={{ margin: '0 0 8px', fontSize: 13, color: '#b45309', display: 'flex', alignItems: 'center', gap: 4 }}>
                      ⚠️ Soil/Nutrient circular warnings:
                    </h4>
                    <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: '#78350f' }}>
                      {ragResult.warnings.map((w, idx) => <li key={idx} style={{ marginBottom: 4 }}>{w}</li>)}
                    </ul>
                  </div>
                )}
                
                <div style={{ fontSize: 11, color: '#6b7280', marginTop: 12, fontStyle: 'italic' }}>
                  * AI circular matching is advisory. Final score and eligibility checks are processed upon submission.
                </div>
              </div>
            )}

            <div className="grid-2" style={{ padding: '4px 0 16px 0' }}>
              <div><span className="muted">{t('apply.reviewCard.scheme') || 'Scheme'}</span><br /><b>{schemes.find((s) => s.scheme_id === selected)?.scheme_name}</b></div>
              <div><span className="muted">{t('apply.reviewCard.crop') || 'Crop'}</span><br /><span style={{ textTransform: 'capitalize' }}>{form.crop_type}</span></div>
              <div><span className="muted">Season</span><br />{form.crop_season}</div>
              <div><span className="muted">Irrigation</span><br /><span style={{ textTransform: 'capitalize' }}>{form.irrigation_method}</span></div>
              <div><span className="muted">{t('apply.reviewCard.declaredArea') || 'Declared Area'}</span><br />{form.declared_land_ha} ha</div>
              <div><span className="muted">{t('apply.reviewCard.annualIncome') || 'Annual Income'}</span><br />₹{Number(form.annual_income).toLocaleString()}</div>
              <div><span className="muted">Estimated production</span><br />{form.estimated_production || 'Not provided'} tonnes</div>
              <div><span className="muted">Land Record / Card ID</span><br /><b>{pickedParcelId}</b></div>
            </div>

            {err && <div className="error">{err}</div>}
            
            <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary" onClick={() => setStep(2)}>{t('apply.reviewCard.back') || 'Back'}</button>
              <button className="btn btn-primary" onClick={onSubmit} disabled={busy || ragLoading}>
                {busy ? (t('apply.reviewCard.submitting') || 'Submitting...') : (t('apply.reviewCard.submit') || 'Confirm & Submit Application')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
