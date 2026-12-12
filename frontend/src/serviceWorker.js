// The app no longer ships a service worker. Earlier (CRA-era) deployments may have left one
// registered in users' browsers, so we keep unregistering it on every load.
export function unregister() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then(registration => {
        registration.unregister();
      })
      .catch(error => {
        console.error(error.message);
      });
  }
}
