import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getProfile, saveProfile } from "../services/profile";
import "./ProfilePage.css";

const FARMER_FIELDS = [
  ["farmName", "Farm name"], ["phone", "Phone", "tel"], ["address", "Address"],
  ["village", "Village"], ["district", "District"], ["state", "State"],
  ["pincode", "Pincode", "text", "[0-9]{6}"], ["experienceYears", "Experience (years)", "number"],
];
const DEALER_FIELDS = [
  ["businessName", "Business name"], ["phone", "Phone", "tel"], ["email", "Business email", "email"],
  ["address", "Address"], ["village", "Village"], ["district", "District"], ["state", "State"],
  ["pincode", "Pincode", "text", "[0-9]{6}"], ["gstNumber", "GST number"], ["licenseNumber", "License number"],
];
const FARMING_TYPES = ["SMALL", "MEDIUM", "LARGE"];
const BUSINESS_TYPES = ["SEED", "FERTILIZER", "PESTICIDE", "EQUIPMENT", "PRODUCE", "MULTI_CATEGORY", "OTHER"];

export default function ProfilePage({ role, onLogout }) {
  const isFarmer = role === "FARMER";
  const fields = isFarmer ? FARMER_FIELDS : DEALER_FIELDS;
  const [form, setForm] = useState({});
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    getProfile(role)
      .then((profile) => { setForm(profile); setStatus("ready"); })
      .catch((error) => {
        if (error.message === "Profile not found") { setStatus("ready"); return; }
        setMessage(error.message); setStatus("error");
      });
  }, [role]);

  const update = (event) => setForm((value) => ({ ...value, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setStatus("saving"); setMessage("");
    try {
      const saved = await saveProfile(role, form);
      setForm(saved); setMessage("Profile saved successfully."); setStatus("ready");
    } catch (error) { setMessage(error.message); setStatus("ready"); }
  };

  if (status === "loading") return <main className="profile-page"><p>Loading profile…</p></main>;
  if (status === "error") return <main className="profile-page"><p className="profile-error">{message}</p><button onClick={onLogout}>Sign out</button></main>;

  return (
    <main className="profile-page">
      <header className="profile-header">
        <div><p className="eyebrow">CROPIO · {role}</p><h1>{isFarmer ? "Farmer profile" : "Dealer profile"}</h1><p>Keep your business information up to date.</p></div>
        <div>{isFarmer && <Link className="signout" to="/farms">My farms</Link>} <button type="button" className="signout" onClick={onLogout}>Sign out</button></div>
      </header>
      <form className="profile-card" onSubmit={submit}>
        <div className="profile-grid">
          {fields.map(([name, label, type = "text", pattern]) => (
            <label key={name}>{label}
              <input name={name} type={type} pattern={pattern} min={name === "experienceYears" ? "0" : undefined} value={form[name] || ""} onChange={update} required={!isFarmer && ["businessName"].includes(name)} />
            </label>
          ))}
          <label>{isFarmer ? "Farming type" : "Business type"}
            <select name={isFarmer ? "farmingType" : "businessType"} value={form[isFarmer ? "farmingType" : "businessType"] || ""} onChange={update} required={!isFarmer}>
              <option value="">Select an option</option>
              {(isFarmer ? FARMING_TYPES : BUSINESS_TYPES).map((option) => <option key={option} value={option}>{option.replaceAll("_", " ")}</option>)}
            </select>
          </label>
        </div>
        {message && <p className={message.includes("success") ? "profile-success" : "profile-error"} role="alert">{message}</p>}
        <div className="verification">Verification: <strong>{form.verificationStatus || "PENDING"}</strong></div>
        <button className="save" disabled={status === "saving"}>{status === "saving" ? "Saving…" : "Save profile"}</button>
      </form>
    </main>
  );
}
