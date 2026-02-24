import { Edit3 } from 'lucide-react';

interface CompactPreviewProps {
  value: string;
  disabled: boolean;
  onEdit: () => void;
}

export function CompactPreview({ value, disabled, onEdit }: CompactPreviewProps) {
  return (
    <div className="compact-preview">
      <div className="compact-preview-content">
        <div className="compact-preview-label">Query</div>
        <div className="compact-preview-value">
          {value || <span className="placeholder">No query defined</span>}
        </div>
      </div>
      <button
        className="compact-preview-edit"
        onClick={onEdit}
        disabled={disabled}
        title="Open Query Editor"
      >
        <Edit3 className="w-4 h-4" />
        Edit
      </button>
    </div>
  );
}
