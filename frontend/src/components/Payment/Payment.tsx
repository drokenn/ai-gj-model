import React, { useState } from 'react';

type Item = {
  id?: string;
  title: string;
  quantity: number;
  unit_price: number;
  currency_id?: string;
};

type PreferenceResult = {
  id?: string;
  init_point?: string;
  sandbox_init_point?: string;
  [k: string]: any;
};

export default function Payment() {
  const [email, setEmail] = useState<string>('test_user_123@testuser.com');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [pref, setPref] = useState<PreferenceResult | null>(null);

  const items: Item[] = [
    { id: 'ITEM-1', title: 'Puntos', quantity: 1, unit_price: 100, currency_id: 'ARS' }
  ];

  async function createPreference(payload: { items: Item[]; payer: { email: string }; external_reference?: string }) {
    const res = await fetch('/api/payments/create_preference', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const json = await res.json().catch(() => ({ error: 'invalid_json' }));
    if (!res.ok) {
      const details = json?.details ?? json;
      throw new Error(typeof details === 'string' ? details : JSON.stringify(details));
    }
    return json as PreferenceResult;
  }

  async function onContinue(): Promise<void> {
    setError(null);
    setLoading(true);
    try {
      const external_reference = `ORDER-${Date.now()}`;
      const payload = { items, payer: { email }, external_reference };
      const result = await createPreference(payload);
      setPref(result);

      const redirect = result.sandbox_init_point || result.init_point;
      if (!redirect) throw new Error('No se obtuvo sandbox_init_point o init_point de MercadoPago');

      // Abrir checkout en nueva ventana para pruebas manuales
      window.open(redirect, '_blank', 'noopener,noreferrer');
    } catch (e: unknown) {
      const msg = e && typeof e === 'object' && 'message' in e ? String((e as any).message) : 'Error al crear preferencia';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: 16 }}>
      <h3>Complete los datos de la tarjeta</h3>

      <div style={{ marginBottom: 12 }}>
        <label style={{ display: 'block', marginBottom: 4 }}>Email del comprador</label>
        <input
          value={email}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
          style={{ width: '100%', padding: 8 }}
        />
      </div>

      <div style={{ marginBottom: 12 }}>
        <strong>Detalles de pago</strong>
        <div>Puntos: $100</div>
        <div style={{ marginTop: 8 }}>
          <small>Items enviados al backend:</small>
          <pre style={{ background: '#f6f6f6', padding: 8, overflowX: 'auto' }}>
            {JSON.stringify(items, null, 2)}
          </pre>
        </div>
      </div>

      {error && <div style={{ color: 'crimson', marginBottom: 12 }}>{error}</div>}

      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => window.history.back()} disabled={loading} style={{ padding: '8px 16px' }}>
          Volver
        </button>

        <button onClick={onContinue} disabled={loading} style={{ padding: '8px 16px' }}>
          {loading ? 'Procesando...' : 'Continuar'}
        </button>
      </div>

      {pref && (
        <div style={{ marginTop: 16, background: '#f0f8ff', padding: 12 }}>
          <strong>Preferencia creada</strong>
          <div>id: {pref.id ?? '—'}</div>
          <div>
            sandbox_init_point:{' '}
            {pref.sandbox_init_point ? (
              <a href={pref.sandbox_init_point} target="_blank" rel="noreferrer">
                Abrir
              </a>
            ) : (
              '—'
            )}
          </div>
          <div>
            init_point:{' '}
            {pref.init_point ? (
              <a href={pref.init_point} target="_blank" rel="noreferrer">
                Abrir
              </a>
            ) : (
              '—'
            )}
          </div>
          <div style={{ marginTop: 8 }}>
            Consulta estado con: <code>{pref.id ? `/api/payments/status/${pref.id}` : '/api/payments/status/{id}'}</code>
          </div>
        </div>
      )}
    </div>
  );
}