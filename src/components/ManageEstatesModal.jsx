import { useState } from 'react';
import { X, Pencil, Trash2, Check, MapPin } from 'lucide-react';

export default function ManageEstatesModal({ estates, onClose, onUpdate, onDelete }) {
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [elevation, setElevation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [error, setError] = useState('');

  const startEdit = (est) => {
    setEditingId(est.id);
    setConfirmDeleteId(null);
    setName(est.name);
    setRegion(est.region || '');
    setElevation(est.elevation || '');
    setLatitude(String(est.latitude));
    setLongitude(String(est.longitude));
    setError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setError('');
  };

  const saveEdit = (e) => {
    e.preventDefault();
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);

    if (!name.trim()) {
      setError('Estate name is required.');
      return;
    }
    if (Number.isNaN(lat) || lat < -90 || lat > 90) {
      setError('Latitude must be between -90 and 90.');
      return;
    }
    if (Number.isNaN(lon) || lon < -180 || lon > 180) {
      setError('Longitude must be between -180 and 180.');
      return;
    }

    onUpdate({
      id: editingId,
      name: name.trim(),
      region: region.trim() || 'Tea Belt',
      elevation: elevation.trim() || null,
      latitude: lat,
      longitude: lon,
    });
    setEditingId(null);
    setError('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <MapPin size={18} className="text-emerald" />
            <h3>Manage Estates ({estates.length})</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="manage-list">
          {estates.map((est) => {
            const isEditing = editingId === est.id;
            const isConfirming = confirmDeleteId === est.id;

            if (isEditing) {
              return (
                <form key={est.id} onSubmit={saveEdit} className="manage-edit-form">
                  <div className="coords-row">
                    <label>
                      <span>Name *</span>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                    <label>
                      <span>Region</span>
                      <input
                        type="text"
                        value={region}
                        onChange={(e) => setRegion(e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="coords-row">
                    <label>
                      <span>Elevation</span>
                      <input
                        type="text"
                        placeholder="e.g., 2,042 m"
                        value={elevation}
                        onChange={(e) => setElevation(e.target.value)}
                      />
                    </label>
                    <label>
                      <span>Latitude *</span>
                      <input
                        type="number"
                        step="any"
                        value={latitude}
                        onChange={(e) => setLatitude(e.target.value)}
                      />
                    </label>
                  </div>
                  <label>
                    <span>Longitude *</span>
                    <input
                      type="number"
                      step="any"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                    />
                  </label>
                  {error && <p className="form-error">{error}</p>}
                  <div className="modal-actions">
                    <button type="button" className="btn-secondary" onClick={cancelEdit}>
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary">
                      <Check size={14} /> Save
                    </button>
                  </div>
                </form>
              );
            }

            return (
              <div key={est.id} className="manage-item">
                <div className="manage-item-info">
                  <strong>{est.name}</strong>
                  <span>
                    {est.region}
                    {est.elevation ? ` • ${est.elevation}` : ''} • {Number(est.latitude).toFixed(4)}, {Number(est.longitude).toFixed(4)}
                  </span>
                </div>
                <div className="manage-item-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => startEdit(est)}
                    title={`Edit ${est.name}`}
                    aria-label={`Edit ${est.name}`}
                  >
                    <Pencil size={15} />
                  </button>
                  {estates.length > 1 && (
                    isConfirming ? (
                      <button
                        type="button"
                        className="btn-danger-sm"
                        onClick={() => {
                          onDelete(est.id);
                          setConfirmDeleteId(null);
                        }}
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="icon-btn text-danger"
                        onClick={() => setConfirmDeleteId(est.id)}
                        title={`Delete ${est.name}`}
                        aria-label={`Delete ${est.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
