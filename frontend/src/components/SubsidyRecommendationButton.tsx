import { useState } from 'react';
import { api } from '../api/client';

type Recommendation = {
  scheme_name: string;
  match_reason: string;
  confidence: number;
};

export default function SubsidyRecommendationButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [err, setErr] = useState('');

  const fetchRecommendations = async () => {
    setLoading(true);
    setErr('');
    setOpen(true);
    try {
      const { data } = await api.post('/subsidies/recommend');
      setRecommendations(data);
    } catch (ex) {
      setErr('Failed to fetch recommendations. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Sparkle Recommendation Button */}
      <button
        onClick={fetchRecommendations}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
          color: 'white',
          border: 'none',
          padding: '12px 20px',
          borderRadius: 14,
          fontSize: 14,
          fontWeight: 700,
          boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)',
          cursor: 'pointer',
          transition: 'all 0.2s',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'translateY(-1.5px)';
          e.currentTarget.style.boxShadow = '0 6px 20px rgba(16, 185, 129, 0.4)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'none';
          e.currentTarget.style.boxShadow = '0 4px 14px rgba(16, 185, 129, 0.3)';
        }}
      >
        ✨ Check My Eligible Subsidies
      </button>

      {/* Modal Overlay */}
      {open && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: 'white',
              borderRadius: 24,
              width: '100%',
              maxWidth: 550,
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '90vh',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 24px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#1e293b' }}>
                ✨ Recommended Subsidies for You
              </h3>
              <button
                onClick={() => setOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: 24,
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                ×
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: 24, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {loading && (
                <div style={{ textAlign: 'center', padding: '32px 0' }}>
                  <span style={{ fontSize: 24, display: 'block', marginBottom: 8 }}>🤖</span>
                  <div style={{ fontSize: 14, color: '#64748b', fontWeight: 600 }}>Analyzing your profile and matching schemes...</div>
                </div>
              )}

              {err && (
                <div style={{ padding: 12, borderRadius: 10, background: '#fef2f2', border: '1px solid #fca5a5', color: '#EF4444', fontSize: 13 }}>
                  ⚠️ {err}
                </div>
              )}

              {!loading && !err && recommendations.length === 0 && (
                <div style={{ textAlign: 'center', padding: '32px 0', color: '#64748b', fontSize: 14 }}>
                  No recommended schemes found for your current profile.
                </div>
              )}

              {!loading && !err && recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: 16,
                    borderRadius: 16,
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{rec.scheme_name}</h4>
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: 999,
                        background: rec.confidence >= 0.85 ? '#dcfce7' : '#fef3c7',
                        color: rec.confidence >= 0.85 ? '#166534' : '#92400e',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      {(rec.confidence * 100).toFixed(0)}% Match
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
                    {rec.match_reason}
                  </p>
                </div>
              ))}
            </div>

            {/* Modal Footer / Disclaimer */}
            <div
              style={{
                padding: '16px 24px',
                background: '#fffbeb',
                borderTop: '1px solid #fef3c7',
                color: '#92400e',
                fontSize: 12,
                lineHeight: 1.4,
              }}
            >
              ℹ️ <strong>Disclaimer:</strong> Recommendations are advisory. Final eligibility is verified programmatically and cadastral registry records during application processing.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
