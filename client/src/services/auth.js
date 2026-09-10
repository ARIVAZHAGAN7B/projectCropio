const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

async function request(path, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }

  return data;
}

export const register = (details) => request("/auth/register", details);
export const login = (details) => request("/auth/login", details);
