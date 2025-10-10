const API = process.env.REACT_APP_API_URL || 'http://127.0.0.1:5000';

export async function createPreference(payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const resp = await fetch(`${API}/api/payments/create_preference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeout);
    const json = await resp.json().catch(() => null);
    if (!resp.ok) {
      console.error('createPreference failed', resp.status, json);
      throw new Error(json?.error || 'create_preference failed');
    }
    return json;
  } finally {
    clearTimeout(timeout);
  }
}