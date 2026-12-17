import { useId, useRef, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
const MAX_MB = 5;

export default function ItemImageUpload({ value, onChange, onPreview, error }) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const uploadFile = async (file) => {
    if (!file.type.startsWith('image/')) {
      setUploadError('Choose a JPEG, PNG, WebP, or GIF file.');
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setUploadError(`Image must be ${MAX_MB} MB or smaller.`);
      return;
    }

    setUploadError('');
    setUploading(true);
    const localPreview = URL.createObjectURL(file);
    onPreview(localPreview);

    const formData = new FormData();
    formData.append('image', file);

    try {
      const { data } = await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onPreview('');
      onChange(data.data.url);
    } catch (err) {
      onPreview('');
      onChange('');
      setUploadError(getErrorMessage(err));
    } finally {
      setUploading(false);
      URL.revokeObjectURL(localPreview);
    }
  };

  const onFileInput = (e) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = '';
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  };

  return (
    <div className="form-field">
      <label htmlFor={inputId}>Item photo</label>
      <div
        className={`upload-dropzone${dragOver ? ' upload-dropzone--active' : ''}`}
        onDragEnter={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <p className="upload-dropzone__text">
          {uploading ? 'Uploading…' : 'Drag and drop an image here, or'}
        </p>
        <button
          type="button"
          className="btn alt small"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          Choose file
        </button>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          onChange={onFileInput}
        />
        {value ? <p className="field-hint">Photo saved. List item when the rest is ready.</p> : null}
      </div>
      {(error || uploadError) && (
        <p className="field-error" role="alert">
          {error || uploadError}
        </p>
      )}
      <p className="field-hint">
        Optional, up to {MAX_MB} MB. Leave empty to use category artwork instead.
      </p>
    </div>
  );
}