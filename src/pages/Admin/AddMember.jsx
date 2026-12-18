import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import AdminLayout from "./AdminLayout";
import MembershipCard from "../../components/MembershipCard";
import { API_BASE_URL } from "../../../config";

const PHOTO_LABEL = "ಛಾಯಾಚಿತ್ರ /Upload photo";
// Shown as their own inputs, never as generic fields
const DEDICATED_LABELS = ["Membership Amount", "Blood Group", "Email ID", "Adhar No", "Referred By", PHOTO_LABEL];

const TIERS = [
  { amount: 500, label: "General ₹500 (G) — ಸಾಮಾನ್ಯ ಸದಸ್ಯತ್ವ" },
  { amount: 5000, label: "Special ₹5,000 (S) — ವಿಶೇಷ ಸದಸ್ಯತ್ವ" },
  { amount: 10000, label: "Premium ₹10,000 (P) — ಪ್ರೀಮಿಯಂ ಸದಸ್ಯತ್ವ" },
  { amount: 25000, label: "Lifetime ₹25,000 (L) — ಆಜೀವ ಸದಸ್ಯತ್ವ" },
  { amount: 50000, label: "Patron ₹50,000 (PT) — ಪೋಷಕ ಸದಸ್ಯತ್ವ" },
  { amount: 100000, label: "Chief Patron ₹1,00,000 (CPT) — ಮಹಾಪೋಷಕ ಸದಸ್ಯತ್ವ" },
];
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const fieldLabel = (f) => f?.label ?? f?._doc?.label ?? "";
const fieldValue = (f) => (f?.value !== undefined ? f.value : f?._doc?.value);
const idOf = (x) => x?._id || x?.id || "";

const inputCls = "w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400";
const labelCls = "block text-sm font-semibold text-gray-700 mb-1";

export default function AddMember() {
  const { id: editId } = useParams();
  const isEdit = Boolean(editId);
  const user = useSelector((state) => state.user.value);

  const [formFields, setFormFields] = useState([]); // [{label, inputType, options}]
  const [values, setValues] = useState({}); // label -> value
  const [districts, setDistricts] = useState([]);
  const [taluks, setTaluks] = useState([]);
  const [district, setDistrict] = useState("");
  const [taluk, setTaluk] = useState("");
  const [amount, setAmount] = useState("500");
  const [aadhaar, setAadhaar] = useState("");
  const [email, setEmail] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [referredBy, setReferredBy] = useState("");
  const [membershipId, setMembershipId] = useState("");

  const [photoMediaId, setPhotoMediaId] = useState(null); // newly uploaded photo
  const [photoPreview, setPhotoPreview] = useState("");
  const [uploading, setUploading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [existingMember, setExistingMember] = useState(null); // {id, membershipId} on Aadhaar clash
  const [saved, setSaved] = useState(null); // full record after save, for the card preview

  const loadTaluks = async (districtId) => {
    if (!districtId) return setTaluks([]);
    try {
      const res = await axios.get(`${API_BASE_URL}taluk/public/get-taluk-by-district/${districtId}`);
      setTaluks(res.data?.data?.taluks || []);
    } catch {
      setTaluks([]);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const [formRes, distRes, recordRes] = await Promise.all([
          axios.get(`${API_BASE_URL}membership/form`),
          axios.get(`${API_BASE_URL}district/public/active`),
          isEdit ? axios.get(`${API_BASE_URL}membership/submission/${editId}`) : Promise.resolve(null),
        ]);
        if (cancelled) return;

        const forms = Array.isArray(formRes.data) ? formRes.data : [formRes.data];
        const liveFields = (forms[0]?.fields || [])
          .filter((f) => f.inputType !== "media" && !DEDICATED_LABELS.includes(f.label))
          .map((f) => ({ label: f.label, inputType: f.inputType, options: f.options || [] }));
        setDistricts(Array.isArray(distRes.data) ? distRes.data : distRes.data?.data || []);

        const record = recordRes?.data;
        if (!record) {
          setFormFields(liveFields);
          return;
        }

        // Edit: show the live form's fields plus any extra fields this member already has
        const recValues = record.values || [];
        const extra = recValues
          .map(fieldLabel)
          .filter((l) => l && !DEDICATED_LABELS.includes(l) && !liveFields.some((f) => f.label === l))
          .map((l) => ({ label: l, inputType: /address|ವಿಳಾಸ/i.test(l) ? "textarea" : "text", options: [] }));
        setFormFields([...liveFields, ...extra]);

        const v = {};
        recValues.forEach((f) => {
          const l = fieldLabel(f);
          if (l && !DEDICATED_LABELS.includes(l)) v[l] = fieldValue(f) ?? "";
        });
        setValues(v);
        const amt = recValues.find((f) => fieldLabel(f) === "Membership Amount");
        setAmount(String(parseInt(fieldValue(amt), 10) || 500));
        setAadhaar(record.adhar_no || "");
        setEmail(record.email || "");
        setBloodGroup(record.bloodGroup || "");
        setReferredBy(record.referredBy || "");
        setMembershipId(record.membershipId || "");
        const dId = idOf(record.district);
        setDistrict(dId);
        setTaluk(idOf(record.taluk));
        loadTaluks(dId);
        const photo = recValues.find((f) => fieldLabel(f).includes("Upload photo"));
        const path = photo?.media?.[0]?.image_url?.full?.high_res;
        if (path) setPhotoPreview(`${API_BASE_URL}${path}`);
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.message || "Failed to load the form. Please refresh.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editId, isEdit]);

  const nameField = useMemo(() => formFields.find((f) => /applicant name/i.test(f.label)), [formFields]);

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose an image file for the photo.");
    setError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("media", file);
      const res = await axios.post(`${API_BASE_URL}media`, fd);
      const mediaId = res.data?.data || res.data?.id;
      if (!mediaId) throw new Error("Upload did not return an id");
      setPhotoMediaId(mediaId);
      setPhotoPreview(URL.createObjectURL(file));
    } catch (err) {
      setError(err.response?.status === 413 ? "Photo is too large." : "Photo upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setExistingMember(null);
    if (!isEdit && !photoMediaId) return setError("Please upload the member's photo.");
    if (aadhaar.replace(/\D/g, "").length !== 12) return setError("Aadhaar number must have 12 digits.");
    if (!district || !taluk) return setError("Please select district and taluk.");
    if (nameField && !String(values[nameField.label] || "").trim()) return setError("Applicant name is required.");

    const body = {
      membershipAmount: Number(amount),
      district,
      taluk,
      adhar_no: aadhaar,
      email,
      bloodGroup,
      referredBy,
      photoMediaId,
      values: formFields.map((f) => ({ label: f.label, value: values[f.label] ?? "" })),
    };
    const headers = { Authorization: user?.access_token };

    setSaving(true);
    try {
      const res = isEdit
        ? await axios.put(`${API_BASE_URL}membership/admin/member/${editId}`, body, { headers })
        : await axios.post(`${API_BASE_URL}membership/admin/member`, body, { headers });
      const full = await axios.get(`${API_BASE_URL}membership/submission/${res.data.id}`);
      setMembershipId(res.data.membershipId);
      setSaved(full.data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 409 && data?.existingId) {
        setExistingMember({ id: data.existingId, membershipId: data.existingMembershipId });
      }
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError("Your admin session has expired. Please log out and log in again.");
      } else {
        setError(data?.message || "Failed to save member.");
      }
    } finally {
      setSaving(false);
    }
  };

  const renderField = (f) => {
    const val = values[f.label] ?? "";
    const set = (v) => setValues((prev) => ({ ...prev, [f.label]: v }));
    if (f.inputType === "textarea" || /address|ವಿಳಾಸ/i.test(f.label)) {
      return <textarea className={inputCls} rows={3} value={val} onChange={(e) => set(e.target.value)} />;
    }
    if ((f.inputType === "radio" || f.inputType === "dropdown") && f.options.length) {
      return (
        <select className={inputCls} value={val} onChange={(e) => set(e.target.value)}>
          <option value="">Select...</option>
          {f.options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      );
    }
    return <input className={inputCls} value={val} onChange={(e) => set(e.target.value)} />;
  };

  if (saved) {
    return (
      <AdminLayout>
        <div className="p-8 bg-white rounded-lg shadow-lg max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-green-700 mb-2">
            Member {isEdit ? "updated" : "added"}: {membershipId}
          </h2>
          {saved.previousMembershipIds?.length > 0 && (
            <p className="text-sm text-gray-600 mb-2">
              Previous ID {saved.previousMembershipIds.join(", ")} still opens this member when an old card is scanned.
            </p>
          )}
          <p className="text-sm text-gray-600 mb-6">
            Download or send the card from Membership Report (search for {membershipId}).
          </p>
          <div className="overflow-x-auto">
            <MembershipCard membershipData={saved} />
          </div>
          <div className="flex flex-wrap gap-3 mt-6">
            <a href="/dashboard/report" className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded font-semibold">
              Go to Membership Report
            </a>
            <a href={`/dashboard/member/edit/${idOf(saved)}`} className="bg-amber-500 hover:bg-amber-600 text-white px-5 py-2 rounded font-semibold">
              Edit again
            </a>
            <a href="/dashboard/member/add" className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-5 py-2 rounded font-semibold">
              Add another member
            </a>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-8 bg-white rounded-lg shadow-lg max-w-4xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-800 mb-1">
          {isEdit ? `Edit Member ${membershipId}` : "Add Member Manually"}
        </h2>
        <p className="text-sm text-gray-500 mb-6">
          {isEdit
            ? "Changing the membership type gives the member a new ID for that type. Cards already printed with the old ID will still open this member."
            : "For members who paid offline. The member gets a ★ membership ID and a card right away, with no online payment."}
        </p>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-50 text-red-700 border border-red-200">
            {error}
            {existingMember && (
              <a href={`/dashboard/member/edit/${existingMember.id}`} className="ml-2 underline font-semibold">
                Edit {existingMember.membershipId || "existing member"}
              </a>
            )}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-gray-600">Loading...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid md:grid-cols-[180px_1fr] gap-6 items-start">
              <div>
                <span className={labelCls}>Photo {isEdit ? "" : "*"}</span>
                <div className="w-36 h-44 border-2 border-dashed border-gray-300 rounded overflow-hidden flex items-center justify-center bg-gray-50">
                  {photoPreview ? (
                    <img src={photoPreview} alt="Member" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs text-gray-400">No photo</span>
                  )}
                </div>
                <label className="mt-2 inline-block cursor-pointer bg-gray-100 hover:bg-gray-200 text-sm font-semibold px-3 py-1.5 rounded">
                  {uploading ? "Uploading..." : photoPreview ? "Change photo" : "Upload photo"}
                  <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} disabled={uploading} />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Membership type *</label>
                  <select className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)}>
                    {TIERS.map((t) => (
                      <option key={t.amount} value={t.amount}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Aadhaar number *</label>
                  <input className={inputCls} value={aadhaar} onChange={(e) => setAadhaar(e.target.value)} inputMode="numeric" placeholder="1234 5678 9012" />
                </div>
                <div>
                  <label className={labelCls}>Blood group</label>
                  <select className={inputCls} value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                    <option value="">Select...</option>
                    {[...new Set([...BLOOD_GROUPS, ...(bloodGroup ? [bloodGroup] : [])])].map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>District *</label>
                  <select
                    className={inputCls}
                    value={district}
                    onChange={(e) => {
                      setDistrict(e.target.value);
                      setTaluk("");
                      loadTaluks(e.target.value);
                    }}
                  >
                    <option value="">Select district...</option>
                    {districts.map((d) => (
                      <option key={idOf(d)} value={idOf(d)}>{d.name}{d.k_name ? ` / ${d.k_name}` : ""}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Taluk *</label>
                  <select className={inputCls} value={taluk} onChange={(e) => setTaluk(e.target.value)} disabled={!district}>
                    <option value="">Select taluk...</option>
                    {taluks.map((t) => (
                      <option key={idOf(t)} value={idOf(t)}>{t.name}{t.k_name ? ` / ${t.k_name}` : ""}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Referred by</label>
                  <input className={inputCls} value={referredBy} onChange={(e) => setReferredBy(e.target.value)} />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 border-t pt-6">
              {formFields.map((f) => (
                <div key={f.label} className={f.inputType === "textarea" || /address|ವಿಳಾಸ/i.test(f.label) ? "sm:col-span-2" : ""}>
                  <label className={labelCls}>
                    {f.label}
                    {f === nameField ? " *" : ""}
                  </label>
                  {renderField(f)}
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving || uploading}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 text-white px-6 py-2 rounded font-semibold"
              >
                {saving ? "Saving..." : isEdit ? "Save changes" : "Add member & create card"}
              </button>
              <a href="/dashboard/report" className="px-6 py-2 rounded font-semibold bg-gray-100 hover:bg-gray-200 text-gray-800">
                Cancel
              </a>
            </div>
          </form>
        )}
      </div>
    </AdminLayout>
  );
}
