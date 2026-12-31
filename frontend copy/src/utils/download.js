import client from '../api/client';

const REVOKE_DELAY_MS = 1000;

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // The browser needs the URL until the download has started.
  window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}

export async function downloadPng(endpoint, filename) {
  try {
    const { data } = await client.get(endpoint, { responseType: 'blob' });
    downloadBlob(data, filename);
  } catch (error) {
    const status = error.response?.status;
    window.alert(status
      ? `PNG download failed (HTTP ${status}).`
      : 'PNG download failed. Check your connection and try again.');
  }
}

export function downloadCsv(rows, filename) {
  const csv = rows.map((row) => row.join(',')).join('\n');
  downloadBlob(new Blob([csv], { type: 'text/csv' }), filename);
}
