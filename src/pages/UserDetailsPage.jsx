import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../../config';

const TIERS = {
  500: { kn: 'ಸಾಮಾನ್ಯ ಸದಸ್ಯತ್ವ', en: 'General Membership' },
  5000: { kn: 'ವಿಶೇಷ ಸದಸ್ಯತ್ವ', en: 'Special Membership' },
  10000: { kn: 'ಪ್ರೀಮಿಯಂ ಸದಸ್ಯತ್ವ', en: 'Premium Membership' },
  25000: { kn: 'ಆಜೀವ ಸದಸ್ಯತ್ವ', en: 'Lifetime Membership' },
  50000: { kn: 'ಪೋಷಕ ಸದಸ್ಯತ್ವ', en: 'Patron Membership' },
  100000: { kn: 'ಮಹಾಪೋಷಕ ಸದಸ್ಯತ್ವ', en: 'Chief Patron Membership' },
  500000: { kn: 'ಪ್ರೀಮಿಯಂ ಚಿನ್ನದ ಸದಸ್ಯತ್ವ', en: 'Premium Gold Membership' },
};

// Values come back either plain ({label, value}) or wrapped by mongoose ({_doc: {label, value}, media})
const fieldLabel = (f) => f?.label ?? f?._doc?.label ?? '';
const fieldValue = (f) => (f?.value !== undefined ? f.value : f?._doc?.value);

// Same label lookups the printed card uses, so the page shows exactly what is on the card
function pick(values, ...labels) {
  for (const label of labels) {
    const want = label.trim().toLowerCase();
    const hit = values.find((f) => {
      const l = fieldLabel(f).trim().toLowerCase();
      return l === want || l.includes(want);
    });
    const v = hit ? fieldValue(hit) : '';
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
}

function photoUrl(values) {
  const field = values.find((f) => fieldLabel(f).includes('Upload photo'));
  const path = field?.media?.[0]?.image_url?.full?.high_res;
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_BASE_URL}${path.replace(/^\/+/, '')}`;
}

function Row({ label, value }) {
  if (!value) return null;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: 12, padding: '10px 0', borderBottom: '1px solid #e2e8f0' }}>
      <div style={{ color: '#64748b', fontSize: 14, fontWeight: 600 }}>{label}</div>
      <div style={{ color: '#0f172a', fontSize: 15, fontWeight: 600, whiteSpace: 'pre-line', wordBreak: 'break-word' }}>
        {value.replace(/^"|"$/g, '')}
      </div>
    </div>
  );
}

export default function UserDetailsPage() {
  const { membershipId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`${API_BASE_URL}membership/submission/${encodeURIComponent(membershipId)}`)
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.status === 404 ? 'No member found for this card.' : 'Could not load member details. Please try again.');
      });
    return () => { cancelled = true; };
  }, [membershipId]);

  if (error) return <div style={{ color: '#e11d48', textAlign: 'center', marginTop: 60, fontSize: 18, fontWeight: 600 }}>{error}</div>;
  if (!data) return <div style={{ textAlign: 'center', marginTop: 60 }}>Loading...</div>;

  const values = Array.isArray(data.values) ? data.values : [];
  const amount = parseInt(pick(values, 'Membership Amount'), 10);
  const tier = TIERS[amount];
  const verified = data.paymentResult?.status === 'COMPLETED' && !!data.membershipId;
  const photo = photoUrl(values);
  const district = data.district?.k_name || data.district?.name || '';
  const taluk = data.taluk?.k_name || data.taluk?.name || '';

  const name = pick(values, 'ಅರ್ಜಿದಾರನ/ಳ ಹೆಸರು/ Applicant Name', 'Name', 'Your Name');
  const dob = pick(values, 'Date of Birth', 'ಜನ್ಮ ದಿನಾಂಕ/Date of Birth', 'Birth');
  const address = pick(values,
    'ವಿಳಾಸ / Address', 'Address', 'ಪ್ರಸ್ತುತ ವಿಳಾಸ / Current Address', 'Current Address',
    'Permanent adress', 'Permanent Address', 'ಖಾಯಂ ವಿಳಾಸ / Permanent adress');
  const education = pick(values, 'ವಿದ್ಯಾರ್ಹತೆ', 'Qualification');

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', padding: '32px 12px', fontFamily: "'Noto Sans Kannada','Inter','Segoe UI',Arial,sans-serif" }}>
      <div style={{ maxWidth: 520, margin: '0 auto', background: '#fff', borderRadius: 16, boxShadow: '0 8px 32px rgba(15,23,42,0.10)', overflow: 'hidden' }}>
        <div style={{ background: '#374151', color: '#fff', textAlign: 'center', padding: '18px 16px' }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>ಕರ್ನಾಟಕ ಮಾದರ ಮಹಾಸಭಾ (ರಿ.,)</div>
          <div style={{ fontSize: 16, fontWeight: 600, opacity: 0.9 }}>Karnataka Madara Mahasabha (R.,)</div>
          <div style={{ fontSize: 13, opacity: 0.75, marginTop: 4 }}>ಸದಸ್ಯತ್ವ ವಿವರ / Membership Details</div>
        </div>

        <div style={{ padding: '24px 24px 8px', textAlign: 'center' }}>
          <div
            style={{
              display: 'inline-block', padding: '6px 14px', borderRadius: 999, fontSize: 14, fontWeight: 700,
              background: verified ? '#dcfce7' : '#fef3c7', color: verified ? '#166534' : '#92400e',
            }}
          >
            {verified ? '✓ ಮಾನ್ಯ ಸದಸ್ಯರು / Verified Member' : 'Membership not active'}
          </div>

          <div style={{ marginTop: 18 }}>
            {photo ? (
              <img src={photo} alt={name || 'Member photo'} style={{ width: 130, height: 160, objectFit: 'cover', borderRadius: 8, border: '3px solid #6b7280' }} />
            ) : (
              <div style={{ width: 130, height: 160, margin: '0 auto', borderRadius: 8, border: '2px dashed #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: 13 }}>
                No photo
              </div>
            )}
          </div>

          <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', marginTop: 14 }}>{name || '—'}</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#6b7280', marginTop: 4, letterSpacing: 0.5 }}>{data.membershipId || '—'}</div>
          {tier && <div style={{ fontSize: 15, fontWeight: 600, color: '#92400e', marginTop: 4 }}>{tier.kn} / {tier.en}</div>}
        </div>

        <div style={{ padding: '8px 24px 24px' }}>
          <Row label="ಸದಸ್ಯತ್ವ ಸಂಖ್ಯೆ / Membership No." value={data.membershipId || ''} />
          <Row label="ಹೆಸರು / Name" value={name} />
          <Row label="ತಂದೆ/ತಾಯಿ/ಗಂಡನ ಹೆಸರು / Father/Mother/Husband" value={pick(values, 'Father/Mother/Husband')} />
          <Row label="ಲಿಂಗ / Gender" value={pick(values, 'Gender')} />
          <Row label="ಜನ್ಮ ದಿನಾಂಕ / Date of Birth" value={dob} />
          <Row label="ವಿದ್ಯಾರ್ಹತೆ / Qualification" value={education} />
          <Row label="ಖಾಯಂ ವಿಳಾಸ / Address" value={address} />
          <Row label="ಜಿಲ್ಲೆ / District" value={district} />
          <Row label="ತಾಲ್ಲೂಕು / Taluk" value={taluk} />
          <Row label="ವಿಧಾನಸಭಾ ಕ್ಷೇತ್ರ / Constituency" value={pick(values, 'Assembly Constituency')} />
          <Row label="ರಕ್ತದ ಗುಂಪು / Blood Group" value={data.bloodGroup || pick(values, 'Blood Group')} />
          {Array.isArray(data.previousMembershipIds) && data.previousMembershipIds.length > 0 && (
            <Row label="ಹಿಂದಿನ ಸಂಖ್ಯೆ / Previous No." value={data.previousMembershipIds.join(', ')} />
          )}
        </div>
      </div>
    </div>
  );
}
