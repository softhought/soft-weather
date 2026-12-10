import { useState } from 'react';
import { X, MapPin } from 'lucide-react';

export default function AddEstateModal({ onClose, onAdd }) {
  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [elevation, setElevation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);

    if (!name.trim()) {
      setError('Please enter an estate name.');
      return;
    }
    if (Number.isNaN(lat) || lat < -90 || lat > 90) {
      setError('Latitude must be a valid number between -90 and 90.');
      return;
    }
    if (Number.isNaN(lon) || lon < -180 || lon > 180) {
      setError('Longitude must be a valid number between -180 and 180.');
      return;
    }

    onAdd({
      id: `estate-${Date.now()}`,
      name: name.trim(),
      region: region.trim() || 'Darjeeling Tea Belt',
      elevation: elevation.trim() || null,
      latitude: lat,
      longitude: lon,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <MapPin size={18} className="text-emerald" />
            <h3>Add Tea Estate</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <label>
            <span>Estate Name *</span>
            <input
              type="text"
              placeholder="e.g., Castleton Tea Estate"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <div className="coords-row">
            <label>
              <span>Region / Belt</span>
              <input
                type="text"
                placeholder="e.g., Kurseong, Darjeeling"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              />
            </label>
            <label>
              <span>Elevation</span>
              <input
                type="text"
                placeholder="e.g., 2,042 m"
                value={elevation}
                onChange={(e) => setElevation(e.target.value)}
              />
            </label>
          </div>

          <div className="coords-row">
            <label>
              <span>Latitude *</span>
              <input
                type="number"
                step="any"
                placeholder="26.898678"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
              />
            </label>
            <label>
              <span>Longitude *</span>
              <input
                type="number"
                step="any"
                placeholder="88.170261"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
              />
            </label>
          </div>

          {error && <p className="form-error">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Add Estate
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
