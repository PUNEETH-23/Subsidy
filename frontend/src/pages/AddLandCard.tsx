import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, parseError } from '../api/client';

export default function AddLandCard() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [form, setForm] = useState({
    land_id: '',
    state: 'Maharashtra',
    district: 'Pune',
    taluka: 'Haveli',
    village: '',
    survey_number: '',
    land_area_ha: '',
    owner_name: '',
    nitrogen_rating: 'Medium',
    phosphorus_rating: 'Medium',
    potassium_rating: 'Medium',
    ph_value: '7.0',
    soil_type: 'black cotton',
  });
  
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [success, setSuccess] = useState('');

  // OCR Scanner states
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrConfidences, setOcrConfidences] = useState<any>(null);

  const handleOcrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setOcrFile(file);
      setOcrConfidences(null);
    }
  };

  const runOcrProcess = async () => {
    if (!ocrFile) return;
    setOcrBusy(true);
    setErr('');
    setOcrConfidences(null);
    
    const formData = new FormData();
    formData.append('file', ocrFile);

    try {
      const { data } = await api.post('/auth/land-card/ocr', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setForm({
        land_id: data.land_id || '',
        state: data.state || 'Maharashtra',
        district: data.district || '',
        taluka: data.taluka || '',
        village: data.village || '',
        survey_number: data.survey_number || '',
        land_area_ha: data.land_area_ha != null ? String(data.land_area_ha) : '',
        owner_name: data.owner_name || '',
        nitrogen_rating: data.nitrogen_rating || 'Medium',
        phosphorus_rating: data.phosphorus_rating || 'Medium',
        potassium_rating: data.potassium_rating || 'Medium',
        ph_value: data.ph_value != null ? String(data.ph_value) : '7.0',
        soil_type: data.soil_type || 'black cotton',
      });

      setOcrConfidences(data.field_confidence);
    } catch (ex: any) {
      setErr(parseError(ex) || 'AI OCR Card Scan failed. Please upload a clearer image or fill fields manually.');
    } finally {
      setOcrBusy(false);
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setSuccess('');
    setBusy(true);

    // Validate inputs
    const area = Number(form.land_area_ha);
    if (isNaN(area) || area <= 0) {
      setErr('Please enter a valid land area in hectares.');
      setBusy(false);
      return;
    }
    const ph = Number(form.ph_value);
    if (isNaN(ph) || ph < 0 || ph > 14) {
      setErr('Please enter a valid pH value between 0 and 14.');
      setBusy(false);
      return;
    }

    const getGPSCoordinates = (): Promise<{ lat: number; lon: number }> => {
      return new Promise((resolve) => {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              resolve({
                lat: position.coords.latitude,
                lon: position.coords.longitude,
              });
            },
            () => {
              // fallback to mock Pune coordinates
              resolve({
                lat: 18.52 + (Math.random() - 0.5) * 0.05,
                lon: 73.85 + (Math.random() - 0.5) * 0.05,
              });
            },
            { enableHighAccuracy: true, timeout: 5000 }
          );
        } else {
          resolve({
            lat: 18.52 + (Math.random() - 0.5) * 0.05,
            lon: 73.85 + (Math.random() - 0.5) * 0.05,
          });
        }
      });
    };

    try {
      const coords = await getGPSCoordinates();
      const lat = coords.lat;
      const lon = coords.lon;
      const delta = 0.002 * Math.sqrt(area);
      const polygon = {
        type: 'Polygon',
        coordinates: [[
          [lon - delta, lat - delta],
          [lon + delta, lat - delta],
          [lon + delta, lat + delta],
          [lon - delta, lat + delta],
          [lon - delta, lat - delta]
        ]]
      };

      await api.post('/auth/land-card', {
        ...form,
        land_area_ha: area,
        ph_value: ph,
        polygon
      });

      setSuccess('Land and Soil Health Card added successfully!');
      setTimeout(() => nav('/dashboard'), 1500);
    } catch (ex: any) {
      setErr(parseError(ex) || 'Failed to add land card. Please verify your fields.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ background: 'linear-gradient(160deg, #fbfbfb 0%, #ffffff 60%, #f0fdf4 100%)', minHeight: 'calc(100vh - 65px)', padding: '40px 16px' }}>
      <div style={{ maxWidth: 700, margin: '0 auto' }}>
        
        {/* Header Section */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 16px', borderRadius: 999, background: '#fef3c7', border: '1px solid #fde68a', color: '#92400e', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
            {t('landCard.soilHealthRegistry')}
          </div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, color: '#111827', letterSpacing: '-0.02em' }}>
            {t('landCard.registerSoilLandCard')}
          </h1>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: '#6b7280' }}>
            {t('landCard.inputSoilTesting')}
          </p>
        </div>

        {/* Form Card */}
        <div className="card" style={{ padding: 36, borderRadius: 24, boxShadow: '0 4px 20px -2px rgba(0,0,0,0.05)', background: 'white' }}>
          <form onSubmit={onSubmit}>

            {/* AI OCR Scanner Box */}
            <div style={{ background: '#f0fdf4', border: '1px dashed #6ee7b7', borderRadius: 16, padding: 20, marginBottom: 24 }}>
              <h4 style={{ margin: '0 0 6px 0', fontSize: 14, fontWeight: 700, color: '#065f46', display: 'flex', alignItems: 'center', gap: 6 }}>
                {t('landCard.aiOcrScanner')}
              </h4>
              <p style={{ margin: '0 0 14px 0', fontSize: 12, color: '#047857' }}>
                {t('landCard.uploadPhotoHelp')}
              </p>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <input 
                  type="file" 
                  accept="image/*" 
                  id="land-card-file" 
                  onChange={handleOcrUpload} 
                  disabled={ocrBusy}
                  style={{ display: 'none' }}
                />
                <label 
                  htmlFor="land-card-file" 
                  className="btn btn-secondary" 
                  style={{ cursor: 'pointer', padding: '8px 16px', borderRadius: 10, fontSize: 13, border: '1px solid #a7f3d0', background: 'white', color: '#065f46', display: 'inline-block', margin: 0 }}
                >
                  {t('landCard.chooseCardPhoto')}
                </label>
                
                {ocrFile && (
                  <span style={{ fontSize: 12, color: '#374151', fontWeight: 600 }}>
                    {ocrFile.name}
                  </span>
                )}
                
                {ocrFile && !ocrBusy && (
                  <button 
                    type="button" 
                    className="btn btn-primary" 
                    onClick={runOcrProcess}
                    style={{ padding: '8px 16px', borderRadius: 10, fontSize: 13, fontWeight: 700 }}
                  >
                    {t('landCard.scanAutofill')}
                  </button>
                )}

                {ocrBusy && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 600, color: '#047857' }}>
                    <div className="spinner" style={{ width: 16, height: 16, border: '2px solid #047857', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                    {t('landCard.scanning')}
                  </div>
                )}
              </div>

              {ocrConfidences && (
                <div style={{ marginTop: 12, padding: '8px 12px', background: '#ecfdf5', borderRadius: 8, fontSize: 11, color: '#065f46', border: '1px solid #d1fae5' }}>
                  <b>{t('landCard.scanCompleted')}</b>
                  <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
                    <span>{t('landCard.landCardId')}: <b>{(ocrConfidences.land_id * 100).toFixed(0)}%</b></span>
                    <span>{t('landCard.ownerName')}: <b>{(ocrConfidences.owner_name * 100).toFixed(0)}%</b></span>
                    <span>{t('landCard.landAreaHa')}: <b>{(ocrConfidences.land_area_ha * 100).toFixed(0)}%</b></span>
                    <span>{t('landCard.phValue')}: <b>{(ocrConfidences.ph_value * 100).toFixed(0)}%</b></span>
                  </div>
                </div>
              )}
            </div>
            
            {/* 1. Card & Owner Details */}
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 16px', color: '#047857', borderBottom: '1px solid #f0fdf4', paddingBottom: 8 }}>
              {t('landCard.cardOwnerDetails')}
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                  {t('landCard.landCardId')}
                </label>
                <input 
                  value={form.land_id} 
                  onChange={set('land_id')} 
                  placeholder="e.g. LND-65824"
                  required 
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
              </div>
              
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                  {t('landCard.ownerName')}
                </label>
                <input 
                  value={form.owner_name} 
                  onChange={set('owner_name')} 
                  placeholder="Owner name on Land Record"
                  required 
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
              </div>
            </div>

            {/* 2. Cadastral Plot Information */}
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 16px', color: '#047857', borderBottom: '1px solid #f0fdf4', paddingBottom: 8 }}>
              {t('landCard.locationDetails')}
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                  {t('landCard.surveyNo')}
                </label>
                <input 
                  value={form.survey_number} 
                  onChange={set('survey_number')} 
                  placeholder="e.g. 142/A/2"
                  required 
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
              </div>
              
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                  {t('landCard.landAreaHa')}
                </label>
                <input 
                  type="number"
                  step="0.01"
                  value={form.land_area_ha} 
                  onChange={set('land_area_ha')} 
                  placeholder="e.g. 1.85"
                  required 
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 24 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#4b5563', display: 'block', marginBottom: 6 }}>
                  {t('landCard.state')}
                </label>
                <select value={form.state} onChange={set('state')} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: 'white' }}>
                  <option value="Maharashtra">Maharashtra</option>
                  <option value="Karnataka">Karnataka</option>
                  <option value="Gujarat">Gujarat</option>
                  <option value="Madhya Pradesh">Madhya Pradesh</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#4b5563', display: 'block', marginBottom: 6 }}>
                  {t('landCard.district')}
                </label>
                <input value={form.district} onChange={set('district')} required style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db' }} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#4b5563', display: 'block', marginBottom: 6 }}>
                  {t('landCard.village')}
                </label>
                <input value={form.village} onChange={set('village')} required placeholder="e.g. Shirur" style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db' }} />
              </div>
            </div>

            {/* 3. Soil Analysis Results */}
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 16px', color: '#047857', borderBottom: '1px solid #f0fdf4', paddingBottom: 8 }}>
              {t('landCard.soilNutrientDetails')}
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                  {t('landCard.soilType')}
                </label>
                <select value={form.soil_type} onChange={set('soil_type')} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: 'white' }}>
                  <option value="black cotton">{t('landCard.blackCotton')}</option>
                  <option value="red sandy">{t('landCard.redSandy')}</option>
                  <option value="alluvial">{t('landCard.alluvial')}</option>
                  <option value="clay">{t('landCard.clay')}</option>
                  <option value="loam">{t('landCard.loam')}</option>
                </select>
              </div>
              
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                  {t('landCard.phValue')}
                </label>
                <input 
                  type="number"
                  step="0.1"
                  value={form.ph_value} 
                  onChange={set('ph_value')} 
                  placeholder="e.g. 6.8"
                  required 
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 24 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#4b5563', display: 'block', marginBottom: 6 }}>
                  {t('landCard.nitrogenRating')}
                </label>
                <select value={form.nitrogen_rating} onChange={set('nitrogen_rating')} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: 'white' }}>
                  <option value="High">{t('landCard.high')}</option>
                  <option value="Medium">{t('landCard.medium')}</option>
                  <option value="Low">{t('landCard.low')}</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#4b5563', display: 'block', marginBottom: 6 }}>
                  {t('landCard.phosphorusRating')}
                </label>
                <select value={form.phosphorus_rating} onChange={set('phosphorus_rating')} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: 'white' }}>
                  <option value="High">{t('landCard.high')}</option>
                  <option value="Medium">{t('landCard.medium')}</option>
                  <option value="Low">{t('landCard.low')}</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#4b5563', display: 'block', marginBottom: 6 }}>
                  {t('landCard.potassiumRating')}
                </label>
                <select value={form.potassium_rating} onChange={set('potassium_rating')} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: 'white' }}>
                  <option value="High">{t('landCard.high')}</option>
                  <option value="Medium">{t('landCard.medium')}</option>
                  <option value="Low">{t('landCard.low')}</option>
                </select>
              </div>
            </div>

            {err && (
              <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 10, color: '#EF4444', fontSize: 13, marginBottom: 20 }}>
                ⚠️ {err}
              </div>
            )}

            {success && (
              <div style={{ padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, color: '#2E7D32', fontSize: 13, marginBottom: 20 }}>
                ✅ {success}
              </div>
            )}

            {/* Buttons */}
            <div style={{ display: 'flex', gap: 12 }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => nav('/dashboard')}
                style={{ flex: 1 }}
              >
                {t('common.cancel')}
              </button>
              <button 
                type="submit" 
                className="btn btn-primary" 
                disabled={busy}
                style={{ flex: 2, padding: '12px 20px', borderRadius: 12, fontWeight: 700, fontSize: 15 }}
              >
                {busy ? t('common.loading') : t('landCard.registerSoilLandCard')}
              </button>
            </div>

          </form>
        </div>

      </div>
    </div>
  );
}
