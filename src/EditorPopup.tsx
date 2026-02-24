import { useState, useEffect } from 'react';
import { QueryBuilder } from './components/QueryBuilder';
import { X, Check } from 'lucide-react';
import './EditorPopup.css';

const STORAGE_KEY = 'acoustic-query-editor-value';

export function EditorPopup() {
  const [value, setValue] = useState('');
  const [originalValue, setOriginalValue] = useState('');

  useEffect(() => {
    // Get initial value from URL hash (using hash to avoid CDN access denied issues)
    const hash = window.location.hash.substring(1); // Remove the #
    const params = new URLSearchParams(hash);
    const initialValue = params.get('value') || '';

    // URLSearchParams already decodes, but we encoded with encodeURIComponent
    // so we need to decode once more
    const decodedValue = decodeURIComponent(initialValue);
    setValue(decodedValue);
    setOriginalValue(decodedValue);
  }, []);

  const handleSave = () => {
    // Save to localStorage - parent will pick this up
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }

    // Also try postMessage as backup
    try {
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage({ type: 'QUERY_SAVED', value }, '*');
      }
    } catch (e) {
      console.error('Failed to postMessage:', e);
    }

    // Small delay to ensure storage is written before closing
    setTimeout(() => {
      window.close();
    }, 100);
  };

  const handleCancel = () => {
    window.close();
  };

  const hasChanges = value !== originalValue;

  return (
    <div className="editor-popup">
      <div className="editor-popup-header">
        <h1>Query Editor</h1>
        <div className="editor-popup-actions">
          <button className="btn-cancel" onClick={handleCancel}>
            <X className="w-4 h-4" />
            Cancel
          </button>
          <button className="btn-save" onClick={handleSave} disabled={!hasChanges}>
            <Check className="w-4 h-4" />
            Save
          </button>
        </div>
      </div>
      <div className="editor-popup-content">
        <QueryBuilder
          value={value}
          onChange={setValue}
          disabled={false}
        />
      </div>
    </div>
  );
}
