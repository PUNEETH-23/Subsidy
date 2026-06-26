import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, parseError } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function KYCVerification() {
  const { user, updateUser } = useAuth();
  const nav = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [ocrData, setOcrData] = useState<{
    ocr_name: string;
    ocr_farmer_id: string;
    ocr_address: string;
    ocr_district: string;
    ocr_dob: string;
    field_confidence: Record<string, number>;
    ocr_mismatch: boolean;
  } | null>(null);

  const [confirmedFields, setConfirmedFields] = useState({
    ocr_name: '',
    ocr_address: '',
    ocr_district: '',
    ocr_dob: '',
  });

  const [aadhaarLast4, setAadhaarLast4] = useState('');
  const [err, setErr] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setOcrData(null);
      setErr('');
    }
  };

  const handleUploadOCR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setErr('');
    setStatusMsg('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/auth/ocr', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setOcrData(data);
      setConfirmedFields({
        ocr_name: data.ocr_name,
        ocr_address: data.ocr_address,
        ocr_district: data.ocr_district,
        ocr_dob: data.ocr_dob || '',
      });
      updateUser({ kyc_status: 'ocr_submitted' });
      setStatusMsg('OCR extraction complete! Please review your fields below.');
    } catch (ex: any) {
      setErr(parseError(ex) || 'Failed to extract data from the card. Try another image.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyKYC = async () => {
    if (!aadhaarLast4 || aadhaarLast4.length !== 4) {
      setErr('Please enter the last 4 digits of your Aadhaar number.');
      return;
    }
    setBusy(true);
    setErr('');
    setStatusMsg('');

    try {
      const { data } = await api.post('/auth/ekyc/verify', {
        confirmed_fields: confirmedFields,
        aadhaar_last4: aadhaarLast4,
      });

      updateUser({ kyc_status: data.ekyc_status });

      if (data.ekyc_status === 'verified') {
        setStatusMsg('KYC verified successfully! Redirecting...');
        setTimeout(() => nav('/dashboard'), 2000);
      } else if (data.ekyc_status === 'manual_review') {
        setStatusMsg('Name mismatch detected. Your profile is routed for manual officer approval.');
        setTimeout(() => nav('/dashboard'), 3000);
      } else {
        setErr('KYC verification failed. Aadhaar last 4 digits do not match your registration.');
      }
    } catch (ex: any) {
      setErr(parseError(ex) || 'KYC verification failed. Please check your inputs.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ background: 'linear-gradient(160deg, #fbfbfb 0%, #ffffff 60%, #ecfdf5 100%)', minHeight: 'calc(100vh - 65px)', padding: '40px 16px' }}>
      <div style={{ maxWidth: 650, margin: '0 auto' }}>
        {/* Banner header */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 16px', borderRadius: 999, background: '#dcfce7', border: '1px solid #bbf7d0', color: '#166534', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
            🛡️ Secure KYC Portal
          </div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, color: '#1f2937', letterSpacing: '-0.02em' }}>
            Verify Your Identity
          </h1>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: '#4b5563' }}>
            Upload your Farmer Certificate Card to link your government records and enable subsidy applications.
          </p>
        </div>

        {/* Upload Card */}
        {!ocrData && (
          <div className="card" style={{ padding: 36, borderRadius: 24, boxShadow: '0 4px 20px -2px rgba(0,0,0,0.05)', background: 'white' }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px', color: '#111827' }}>Step 2: Upload Farmer Card</h2>
            <form onSubmit={handleUploadOCR}>
              <div style={{ border: '2px dashed #d1d5db', borderRadius: 16, padding: '32px 16px', textAlign: 'center', background: '#fafafa', cursor: 'pointer', transition: 'border 0.2s', marginBottom: 20 }}>
                <span style={{ fontSize: 32, display: 'block', marginBottom: 12 }}>🪪</span>
                <span style={{ fontSize: 14, fontWeight: 600, color: '#374151', display: 'block' }}>
                  {file ? file.name : 'Select Farmer ID Card Image'}
                </span>
                <span style={{ fontSize: 12, color: '#6b7280', marginTop: 4, display: 'block' }}>
                  PNG, JPG or JPEG (try files containing 'mismatch' or 'low' in name to test flows)
                </span>
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleFileChange} 
                  style={{ display: 'block', margin: '16px auto 0', fontSize: 13 }}
                  required
                />
              </div>

              {err && (
                <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 10, color: '#EF4444', fontSize: 13, marginBottom: 16 }}>
                  ⚠️ {err}
                </div>
              )}

              <button 
                type="submit" 
                className="btn btn-primary" 
                disabled={busy || !file}
                style={{ width: '100%', padding: '12px 20px', borderRadius: 12, fontWeight: 600, fontSize: 15 }}
              >
                {busy ? 'Extracting Text...' : 'Upload & Perform OCR'}
              </button>
            </form>
          </div>
        )}

        {/* OCR Result Review Screen */}
        {ocrData && (
          <div className="card" style={{ padding: 32, borderRadius: 24, boxShadow: '0 4px 20px -2px rgba(0,0,0,0.05)', background: 'white', display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 4px', color: '#111827' }}>Review Extracted Information</h2>
              <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>
                We highlighted fields where OCR confidence is low. Please confirm or correct them.
              </p>
            </div>

            {ocrData.ocr_mismatch && (
              <div style={{ padding: '12px 16px', background: '#fffbeb', border: '1px solid #fef3c7', borderRadius: 12, color: '#b45309', fontSize: 13, display: 'flex', gap: 10 }}>
                <span>⚠️</span>
                <div>
                  <strong>Name Mismatch Detected:</strong> Extracted name (<em>{ocrData.ocr_name}</em>) does not match your account name (<em>{user?.username}</em>). Submitting this will route your profile to <strong>Manual Review</strong>.
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Fields Grid */}
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>Farmer Name</span>
                  <span style={{ 
                    fontSize: 11, 
                    color: ocrData.field_confidence.name < 0.7 ? '#EF4444' : '#2E7D32', 
                    fontWeight: 700 
                  }}>
                    Confidence: {(ocrData.field_confidence.name * 100).toFixed(0)}% 
                    {ocrData.field_confidence.name < 0.7 && ' (Low - Review Required)'}
                  </span>
                </label>
                <input 
                  value={confirmedFields.ocr_name} 
                  onChange={(e) => setConfirmedFields({ ...confirmedFields, ocr_name: e.target.value })}
                  style={{ 
                    width: '100%', 
                    padding: '10px 14px', 
                    borderRadius: 8, 
                    border: ocrData.field_confidence.name < 0.7 ? '1.5px solid #ef4444' : '1px solid #d1d5db',
                    background: ocrData.field_confidence.name < 0.7 ? '#fef2f2' : 'white'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>Farmer Address</span>
                  <span style={{ 
                    fontSize: 11, 
                    color: ocrData.field_confidence.address < 0.7 ? '#EF4444' : '#2E7D32', 
                    fontWeight: 700 
                  }}>
                    Confidence: {(ocrData.field_confidence.address * 100).toFixed(0)}%
                    {ocrData.field_confidence.address < 0.7 && ' (Low - Review Required)'}
                  </span>
                </label>
                <input 
                  value={confirmedFields.ocr_address} 
                  onChange={(e) => setConfirmedFields({ ...confirmedFields, ocr_address: e.target.value })}
                  style={{ 
                    width: '100%', 
                    padding: '10px 14px', 
                    borderRadius: 8, 
                    border: ocrData.field_confidence.address < 0.7 ? '1.5px solid #ef4444' : '1px solid #d1d5db',
                    background: ocrData.field_confidence.address < 0.7 ? '#fef2f2' : 'white'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                    District
                  </label>
                  <input 
                    value={confirmedFields.ocr_district} 
                    onChange={(e) => setConfirmedFields({ ...confirmedFields, ocr_district: e.target.value })}
                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                    Date of Birth
                  </label>
                  <input 
                    value={confirmedFields.ocr_dob} 
                    onChange={(e) => setConfirmedFields({ ...confirmedFields, ocr_dob: e.target.value })}
                    placeholder="YYYY-MM-DD"
                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db' }}
                  />
                </div>
              </div>

              {/* Aadhaar Last 4 verification */}
              <div style={{ marginTop: 8, padding: 16, background: '#f9fafb', borderRadius: 12, border: '1px solid #e5e7eb' }}>
                <label style={{ fontSize: 13, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 6 }}>
                  Confirm Aadhaar Association
                </label>
                <p style={{ margin: '0 0 12px', fontSize: 12, color: '#6b7280' }}>
                  Please enter the last 4 digits of your registered Aadhaar to link the details.
                </p>
                <input 
                  type="text" 
                  maxLength={4}
                  value={aadhaarLast4}
                  onChange={(e) => setAadhaarLast4(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 1234"
                  style={{ width: 120, padding: '8px 12px', borderRadius: 8, border: '1px solid #d1d5db', textAlign: 'center', fontSize: 16, fontWeight: 700, letterSpacing: 2 }}
                />
              </div>
            </div>

            {err && (
              <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 10, color: '#EF4444', fontSize: 13 }}>
                ⚠️ {err}
              </div>
            )}

            {statusMsg && (
              <div style={{ padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, color: '#2E7D32', fontSize: 13 }}>
                ✅ {statusMsg}
              </div>
            )}

            <div style={{ display: 'flex', gap: 12 }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setOcrData(null)}
                style={{ flex: 1 }}
              >
                Re-upload
              </button>
              <button 
                type="button" 
                className="btn btn-primary" 
                onClick={handleVerifyKYC}
                disabled={busy}
                style={{ flex: 2, padding: '12px 20px', borderRadius: 12, fontWeight: 700, fontSize: 15 }}
              >
                {busy ? 'Verifying...' : 'Submit Verification'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
