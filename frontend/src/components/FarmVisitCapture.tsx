import { useState } from 'react';
import { api } from '../api/client';

type Props = {
  applicationId: string;
  declaredCrop: string;
  onSuccess: () => void;
};

export default function FarmVisitCapture({ applicationId, declaredCrop, onSuccess }: Props) {
  const [loading, setLoading] = useState(false);
  const [gpsData, setGpsData] = useState<{ lat: number; lon: number; accuracy: number } | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string>('');
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [result, setResult] = useState<{
    gps_within_geofence: boolean;
    distance_from_parcel_m: number;
    crop_detected: boolean;
    crop_match: boolean;
    detection_confidence: number;
    exif_gps_consistent: boolean | null;
  } | null>(null);
  const [err, setErr] = useState('');

  const captureGPS = () => {
    setErr('');
    if (!navigator.geolocation) {
      setErr('Geolocation is not supported by your browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsData({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (error) => {
        setErr(`GPS capture failed: ${error.message}. Please enable GPS permissions.`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErr('');
    const file = e.target.files?.[0];
    if (!file) return;

    // Show preview
    const readerPreview = new FileReader();
    readerPreview.onload = () => {
      setPhotoPreview(readerPreview.result as string);
    };
    readerPreview.readAsDataURL(file);

    // Convert to base64
    const readerBase64 = new FileReader();
    readerBase64.onload = () => {
      const base64Str = readerBase64.result as string;
      setPhotoBase64(base64Str);
    };
    readerBase64.readAsDataURL(file);
  };

  const submitVerification = async () => {
    if (!gpsData) {
      setErr('Please capture your GPS location first.');
      return;
    }
    if (!photoBase64) {
      setErr('Please take or upload a photo of the farm crop.');
      return;
    }

    setLoading(true);
    setErr('');

    try {
      const { data } = await api.post(`/applications/${applicationId}/farm-visit`, {
        application_id: applicationId,
        latitude: gpsData.lat,
        longitude: gpsData.lon,
        gps_accuracy_m: gpsData.accuracy,
        photo_base64: photoBase64,
        captured_at: new Date().toISOString(),
        declared_crop: declaredCrop,
      });

      setResult(data);
      setTimeout(() => {
        onSuccess();
      }, 3000);
    } catch (ex: any) {
      setErr(ex?.response?.data?.detail ?? 'Verification submission failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" style={{ padding: 24, borderRadius: 16, background: '#f8fafc', border: '1px solid #e2e8f0', marginTop: 20 }}>
      <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 8px', color: '#0f172a' }}>🛰️ Farm-Visit Geo-Tagged Photo Verification</h3>
      <p style={{ margin: '0 0 16px', fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
        To complete this application, you must capture a live photo of your crop from the farm. We will verify your location matches your parcel boundaries.
      </p>

      {err && (
        <div style={{ padding: '8px 12px', background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, color: '#EF4444', fontSize: 12, marginBottom: 14 }}>
          ⚠️ {err}
        </div>
      )}

      {/* Verification Results Panel */}
      {result && (
        <div style={{ padding: 16, borderRadius: 12, background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', fontSize: 13, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h4 style={{ margin: 0, fontWeight: 700 }}>Results:</h4>
          <div>
            📍 <strong>Geofence Check:</strong> {result.gps_within_geofence ? 'Passed' : 'Failed Mismatch'} ({result.distance_from_parcel_m}m to parcel)
          </div>
          <div>
            🌿 <strong>Crop Presence:</strong> {result.crop_detected ? `Detected (Confidence: ${(result.detection_confidence * 100).toFixed(0)}%)` : 'Not Detected'}
          </div>
          <div>
            🌾 <strong>Declared Crop Match:</strong> {result.crop_match ? `Matches ${declaredCrop}` : `Mismatched (Does not look like ${declaredCrop})`}
          </div>
          {result.exif_gps_consistent !== null && (
            <div>
              📷 <strong>Camera Metadata check:</strong> {result.exif_gps_consistent ? 'Consistent' : 'Inconsistent / Altered'}
            </div>
          )}
          <div style={{ marginTop: 8, fontStyle: 'italic', fontWeight: 600 }}>
            Recomputing Risk Scorecard and updating application status...
          </div>
        </div>
      )}

      {!result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Step A: GPS location */}
          <div style={{ padding: 12, background: 'white', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>1. Capture Location</div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                {gpsData ? `Lat: ${gpsData.lat.toFixed(5)}, Lon: ${gpsData.lon.toFixed(5)} (Acc: ${gpsData.accuracy.toFixed(1)}m)` : 'GPS coordinates required'}
              </div>
            </div>
            <button className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 12px' }} onClick={captureGPS} type="button">
              {gpsData ? 'Recapture' : 'Locate'}
            </button>
          </div>

          {/* Step B: Photo */}
          <div style={{ padding: 12, background: 'white', border: '1px solid #e2e8f0', borderRadius: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', marginBottom: 8 }}>2. Capture Live Photo</div>
            <input 
              type="file" 
              accept="image/*" 
              capture="environment" 
              onChange={handlePhotoUpload} 
              style={{ fontSize: 12, width: '100%' }}
            />
            {photoPreview && (
              <div style={{ marginTop: 10, borderRadius: 8, overflow: 'hidden', height: 120, border: '1px solid #cbd5e1' }}>
                <img src={photoPreview} alt="Crop Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            )}
          </div>

          <button 
            type="button" 
            className="btn btn-primary" 
            disabled={loading || !gpsData || !photoBase64}
            onClick={submitVerification}
            style={{ padding: '10px 16px', borderRadius: 10, fontWeight: 600, fontSize: 14 }}
          >
            {loading ? 'Submitting & Analyzing photo...' : 'Submit Verification Data'}
          </button>
        </div>
      )}
    </div>
  );
}
