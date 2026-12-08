// Llamadas públicas de la tarjeta: eventos de estadísticas y token CSRF para el formulario.
const API = '/api';

// Registra un evento sin estorbar a la tarjeta: sendBeacon si existe, si no fetch con keepalive.
// El servidor ignora bots, al dueño con sesión iniciada y tipos que no estén en su lista blanca.
export function trackEvent(shortCode, type) {
  if (!shortCode || !type || typeof window === 'undefined') return;
  try {
    const url = `${API}/cards/short/${encodeURIComponent(shortCode)}/event`;
    const body = JSON.stringify({ type });
    if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }))) return;
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true, credentials: 'include' }).catch(() => {});
  } catch (e) {
    // las estadísticas nunca deben romper la tarjeta
  }
}

export async function fetchCsrf() {
  const res = await fetch(`${API}/csrf-token`, { credentials: 'include' });
  if (!res.ok) throw new Error('csrf');
  const { csrfToken } = await res.json();
  return csrfToken;
}

// Descarga un archivo desde una URL del mismo sitio (CSV)
export function downloadUrl(url) {
  const a = document.createElement('a');
  a.href = url;
  a.download = '';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
