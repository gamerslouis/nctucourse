export const isMaintaining = false;
export const isDev = !import.meta.env.PROD;

// API base. Production is served same-origin (''); in dev set VITE_HOST (or the legacy
// REACT_APP_HOST) to point at another backend.
export const url_base = import.meta.env.PROD
  ? ""
  : import.meta.env.VITE_HOST || import.meta.env.REACT_APP_HOST || "http://127.0.0.1:8000";
export const api_url = (url) => {
  return url_base + url;
};
