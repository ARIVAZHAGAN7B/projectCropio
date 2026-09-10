const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

async function request(path, method, body) {
  const token = localStorage.getItem("cropio_token");
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to update your profile");
  return data.profile;
}

export const getProfile = (role) => request(`/${role.toLowerCase()}/me`, "GET");
export const saveProfile = (role, profile) => request(`/${role.toLowerCase()}/me`, "PUT", profile);
