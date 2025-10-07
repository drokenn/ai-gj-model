// frontend/src/App.js
import React, { useState } from 'react';

function App() {
  const [imageUrl, setImageUrl] = useState(''); // para subir por URL opcional
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [generatedUrl, setGeneratedUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [progressText, setProgressText] = useState('');

  // cuando el usuario selecciona archivo o toma foto
  const onFileChange = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setGeneratedUrl('');
  };

  // subir archivo al backend como FormData
  const handleUploadFile = async () => {
    if (!file) {
      alert('Seleccioná o tomá una foto antes de subir.');
      return;
    }
    setLoading(true);
    setProgressText('Subiendo imagen al servidor...');
    try {
      const form = new FormData();
      form.append('image', file);

      const resp = await fetch('http://127.0.0.1:5000/upload-file', {
        method: 'POST',
        body: form,
      });

      setProgressText('Procesando imagen con IA...');
      const json = await resp.json();
      if (!resp.ok) {
        alert('Error: ' + (json.error || 'Fallo al procesar'));
        setLoading(false);
        return;
      }

      // json debería contener { generatedUrl: 'https://...' }
      setGeneratedUrl(json.generatedUrl);
      setProgressText('Listo');
    } catch (err) {
      console.error(err);
      alert('Error al subir/procesar la imagen. Revisá la consola.');
    } finally {
      setLoading(false);
    }
  };

  // para descarga directa
  const handleDownload = () => {
    if (!generatedUrl) return;
    const a = document.createElement('a');
    a.href = generatedUrl;
    a.download = 'ai-generated.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div style={{ padding: 20 }}>
      <h1>Subir foto o tomar desde dispositivo</h1>

      <div style={{ marginBottom: 12 }}>
        <label>
          Elegir foto / Tomar foto:
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={onFileChange}
            style={{ display: 'block', marginTop: 8 }}
          />
        </label>
      </div>

      {preview && (
        <div style={{ marginBottom: 12 }}>
          <h3>Preview:</h3>
          <img src={preview} alt="preview" width="300" />
        </div>
      )}

      <div>
        <button onClick={handleUploadFile} disabled={loading} style={{ padding: '8px 12px' }}>
          {loading ? 'Procesando...' : 'Generar con IA'}
        </button>
      </div>

      <div style={{ marginTop: 12 }}>
        <strong>{progressText}</strong>
      </div>

      {generatedUrl && (
        <div style={{ marginTop: 20 }}>
          <h2>Resultado generado:</h2>
          <img src={generatedUrl} alt="Generada" width="400" />
          <div style={{ marginTop: 8 }}>
            <button onClick={handleDownload} style={{ padding: '8px 12px' }}>Descargar</button>
            <a href={generatedUrl} target="_blank" rel="noreferrer" style={{ marginLeft: 12 }}>
              Abrir en nueva pestaña
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;