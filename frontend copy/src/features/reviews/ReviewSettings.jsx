import { useState } from 'react';
import { Download, QrCode } from 'lucide-react';
import { getReviewSettings, updateReviewSettings } from '../../api/reviews';
import ErrorMessage from '../../components/ErrorMessage';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { downloadPng } from '../../utils/download';

export default function ReviewSettings() {
  const { data: settings, error } = useFetch(getReviewSettings, 'Could not load review settings.');
  const action = useAction();
  const [editedUrl, setEditedUrl] = useState(null);
  const [notice, setNotice] = useState('');
  const url = editedUrl ?? settings?.url ?? '';

  const save = async (event) => {
    event.preventDefault();
    setNotice('');
    if (await action.run(() => updateReviewSettings({ url }), 'Could not save the review destination.')) {
      setNotice('External review destination saved.');
    }
  };

  return (
    <>
      <ErrorMessage>{action.error || error}</ErrorMessage>
      {notice && <p className="success-notice" role="status">{notice}</p>}
      <section className="panel review-settings-panel">
        <div className="review-icon"><QrCode /></div>
        <div className="review-settings-content">
          <h2>Review links and QR codes</h2>
          <form onSubmit={save}>
            <label>
              External review destination
              <input type="url" value={url} onChange={(event) => setEditedUrl(event.target.value)} placeholder="https://..." required />
            </label>
            <button className="primary-button" type="submit">Save external link</button>
          </form>
          <div className="review-qr-actions">
            <button className="secondary-button" onClick={() => downloadPng('/review/qr', 'cafe-musafir-external-review-qr.png')}>
              <Download size={17} /> External review QR
            </button>
            <button className="secondary-button" onClick={() => downloadPng('/review/feedback-qr', 'cafe-musafir-feedback-qr.png')}>
              <Download size={17} /> In-app feedback QR
            </button>
          </div>
          <p className="review-hint">The in-app form is open to anyone with its QR. New feedback stays private until approved below.</p>
        </div>
      </section>
    </>
  );
}
