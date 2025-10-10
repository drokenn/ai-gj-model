import React, { useEffect, useState } from 'react';
import CheckoutForm from './CheckoutForm';
import { validBin } from '../../utils/bin';
import { createPreference } from '../../utils/api';

const MP_SDK_SRC = 'https://sdk.mercadopago.com/js/v2'; // CDN oficial (ejemplo)

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (window.MercadoPago) return resolve(window.MercadoPago);
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve(window.MercadoPago || window.mercadopago || null);
    s.onerror = (e) => reject(e);
    document.head.appendChild(s);
  });
}

export default function Checkout({ onSuccess, onInfo }) {
  const [mp, setMp] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const MP = await loadScript(MP_SDK_SRC);
        if (!mounted) return;
        setMp(MP);
        onInfo && onInfo('SDK cargado');
      } catch (err) {
        console.error('Error cargando MercadoPago SDK', err);
        onInfo && onInfo('No se pudo cargar el SDK de MercadoPago');
      } finally {
        setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [onInfo]);

  // Handler para crear preferencia y devolver init_point
  const handleCreatePreference = async (payload) => {
    try {
      const data = await createPreference(payload);
      if (!data) throw new Error('No data from create_preference');
      const init = data.sandbox_init_point || data.init_point || data.sandbox_init_point;
      if (init) {
        window.open(init, '_blank', 'noopener,noreferrer');
      } else {
        onInfo && onInfo('Preferencia creada: ' + (data.id || 'sin init_point'));
      }
    } catch (err) {
      console.error('create preference error', err);
      onInfo && onInfo('Error creando preferencia');
    }
  };

  if (loading) return <div>Cargando checkout...</div>;
  if (!mp) return <div>No disponible: SDK no cargado</div>;

  return (
    <div>
      <CheckoutForm
        MercadoPago={mp}
        onCreatePreference={handleCreatePreference}
        validBin={validBin}
        onSuccess={onSuccess}
        onInfo={onInfo}
      />
    </div>
  );
}