import { useState, useRef } from 'react';
import api from '../api/axios';

export default function UploadZone({ onResult }) {
  const [dragging, setDragging]   = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress]   = useState(0);
  const inputRef = useRef();

  const handleFile = async (file) => {
    if (!file) return;
    const form = new FormData();
    form.append('media', file);

    setUploading(true);
    try {
      const { data } = await api.post('/upload/media', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) =>
          setProgress(Math.round((e.loaded * 100) / e.total))
      });
      onResult(data.analysisId);
    } catch (err) {
      alert(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div
      onClick={() => inputRef.current.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}
      style={{
        border: `2px dashed ${dragging ? 'var(--color-border-info)' : 'var(--color-border-secondary)'}`,
        borderRadius: 'var(--border-radius-lg)',
        padding: '3rem 2rem',
        textAlign: 'center',
        cursor: 'pointer',
        background: dragging ? 'var(--color-background-info)' : 'var(--color-background-secondary)',
        transition: 'all .2s'
      }}
    >
      <input ref={inputRef} type="file" hidden accept="image/*,video/*"
        onChange={(e) => handleFile(e.target.files[0])} />

      {uploading ? (
        <>
          <p style={{ margin: '0 0 12px', color: 'var(--color-text-secondary)' }}>
            Uploading... {progress}%
          </p>
          <div style={{ height: 4, background: 'var(--color-border-tertiary)', borderRadius: 2 }}>
            <div style={{ width: `${progress}%`, height: '100%', background: 'var(--color-text-info)', borderRadius: 2, transition: 'width .2s' }} />
          </div>
        </>
      ) : (
        <>
          <p style={{ fontSize: 15, fontWeight: 500, margin: '0 0 6px' }}>
            Drop image or video here
          </p>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: 0 }}>
            JPG, PNG, MP4, MOV — up to 100 MB
          </p>
        </>
      )}
    </div>
  );
}