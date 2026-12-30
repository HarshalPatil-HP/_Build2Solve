import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ImageUploader from '../../components/scan/ImageUploader';
import ScanLoadingState from '../../components/scan/ScanLoadingState';
import { adaptScanResponse, scanErrorMessage } from '../../services/scanAdapter';
import { scanService } from '../../services/scanService';
import { Shield, Sparkles, AlertCircle } from 'lucide-react';

export default function ScanPage({ guest = false }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [metadata, setMetadata] = useState({
    productName: '',
    category: 'other', // 'food' | 'cosmetics' | 'electronics' | 'other'
    isImported: false,
  });

  const navigate = useNavigate();
  const [params] = useSearchParams();
  const visit = !guest && params.get('inspection');

  const handleMetadataChange = (e) => {
    const { name, value, type, checked } = e.target;
    setMetadata((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleScanSubmit = async (e) => {
    e.preventDefault();
    if (images.length === 0) {
      setError('Please upload or capture at least 1 label panel image.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      images.forEach((imgObj) => {
        if (imgObj.file) {
          formData.append('images', imgObj.file);
        }
      });

      if (metadata.productName) formData.append('productName', metadata.productName);
      if (metadata.category) formData.append('category', metadata.category);
      formData.append('isImported', metadata.isImported ? 'true' : 'false');
      formData.append('useAi', 'true');

      const response = await scanService.createScan(formData, guest);
      const scan = response.data || response;
      const scanId = adaptScanResponse(response).scanId;
      if (!scanId) throw new Error('The server returned no scan ID. Please try again.');

      const base = guest ? '/try/' : '/scan/';
      navigate(base + scanId + '/result', { state: { scan, visit } });
    } catch (err) {
      setError(scanErrorMessage(err));
      setLoading(false);
    }
  };

  if (loading) {
    return <ScanLoadingState />;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {guest && <p>Scan without signing in. To file a complaint, sign in within one hour in this browser.</p>}
      {visit && <p>Inspection in progress. This product will be linked to your visit.</p>}
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-text-primary">Packaged Commodity Label Scanner</h1>
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            Legal Metrology (Packaged Commodities) Rules, 2011 · Automated OCR & Placement Verification Engine
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-status-non-compliant">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Scan Request Error</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Main Upload Form */}
      <form onSubmit={handleScanSubmit} className="space-y-6">
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-6">
          <ImageUploader images={images} onImagesChange={setImages} maxImages={4} />

          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-text-primary mb-1">
                    Product Name / Brand (required)
                  </label>
                  <input
                    type="text"
                    name="productName"
                    required
                    minLength={2}
                    maxLength={200}
                    value={metadata.productName}
                    onChange={handleMetadataChange}
                    placeholder="e.g. Fortified Edible Sunflower Oil"
                    className="w-full rounded-lg border border-border bg-bg px-3 py-2 focus:border-primary focus:bg-surface focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-primary mb-1">
                    Product Category (required)
                  </label>
                  <select
                    name="category"
                    value={metadata.category}
                    onChange={handleMetadataChange}
                    className="w-full rounded-lg border border-border bg-bg px-3 py-2 focus:border-primary focus:bg-surface focus:outline-none"
                  >
                    <option value="other">General / Electronics / Other</option>
                    <option value="food">Food & Edible Commodities (FSSA 2006)</option>
                    <option value="cosmetics">Cosmetics & Toiletries (Drugs Act 1945)</option>
                  </select>
                </div>

          </div>

          <fieldset className="flex flex-wrap items-center gap-4 text-sm">
            <legend className="float-left mr-4 font-semibold">Imported product</legend>
            {[false, true].map(imported => (
              <label key={String(imported)} className="flex cursor-pointer items-center gap-2">
                <input type="radio" name="isImported" value={String(imported)}
                  checked={metadata.isImported === imported}
                  onChange={() => setMetadata(prev => ({ ...prev, isImported: imported }))} />
                {imported ? 'Yes' : 'No'}
              </label>
            ))}
          </fieldset>

        </div>

        <p id="gemini-notice" className="text-sm text-text-secondary">
          Scanning sends all label photos to Google Gemini for a second reading.
          Do not upload personal or confidential photos. If Gemini is unavailable, OCR runs alone.
        </p>

        {/* Submit Action */}
        <button
          type="submit"
          aria-describedby="gemini-notice"
          disabled={images.length === 0}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-base font-bold text-white shadow-md hover:bg-primary-light disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          <Sparkles className="h-5 w-5 text-accent-saffron" />
          <span>Scan with Gemini and OCR ({images.length} panels)</span>
        </button>
      </form>
      <footer className="mt-4 text-center text-xs text-text-secondary">
        AI findings are advisory and must be verified by an inspector.
      </footer>
    </div>
  );
}
