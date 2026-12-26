import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import FormField from '../components/FormField.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ItemArt from '../components/ItemArt.jsx';
import ItemImageUpload from '../components/ItemImageUpload.jsx';
import LoadingState from '../components/LoadingState.jsx';
import { validateOptionalImageUrl } from '../utils/validation.js';

const empty = {
  title: '',
  description: '',
  category: 'textbook',
  condition: 'good',
  imageUrl: '',
  depositAmount: '',
  rentalFee: '',
};

export default function ItemFormPage() {
  const { id: editId } = useParams();
  const isEdit = Boolean(editId);
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(empty);
  const [previewUrl, setPreviewUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  const displayImage = previewUrl || form.imageUrl;

  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/items/${editId}`);
        if (cancelled) return;
        const item = data.data;
        setForm({
          title: item.title,
          description: item.description,
          category: item.category,
          condition: item.condition,
          imageUrl: item.imageUrl || '',
          depositAmount: item.depositAmount ?? '',
          rentalFee: item.rentalFee ?? '',
        });
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [editId, isEdit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const urlErr = validateOptionalImageUrl(form.imageUrl);
    const titleErr = !form.title.trim() ? 'Enter a short title.' : '';
    const descErr = !form.description.trim() ? 'Describe the item so borrowers know what they get.' : '';
    const next = { title: titleErr, description: descErr, imageUrl: urlErr };
    setFieldErrors(next);
    if (titleErr || descErr || urlErr) return;

    setSubmitting(true);
    setError('');
    try {
      const body = { ...form };
      if (!body.imageUrl?.trim()) body.imageUrl = '';
      body.depositAmount = body.depositAmount === '' ? 0 : Number(body.depositAmount);
      body.rentalFee = body.rentalFee === '' ? 0 : Number(body.rentalFee);
      if (isEdit) {
        const { data } = await api.patch(`/items/${editId}`, body);
        toast.success('Listing updated.');
        navigate(`/items/${data.data._id}`);
      } else {
        if (!body.imageUrl) delete body.imageUrl;
        const { data } = await api.post('/items', body);
        toast.success('Listing created.');
        navigate(`/items/${data.data._id}`);
      }
    } catch (err) {
      setError(getErrorMessage(err));
      toast.error(isEdit ? 'Could not update listing.' : 'Could not create listing.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (
      !isEdit ||
      !window.confirm(
        'Delete this listing permanently? You cannot delete while borrow requests are pending or a loan is active.',
      )
    ) {
      return;
    }
    try {
      await api.delete(`/items/${editId}`);
      toast.success('Listing deleted.');
      navigate('/my-items', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState label="Loading listing…" />;

  return (
    <section className="detail-layout">
      <div className="panel">
        <PageHeader
          title={isEdit ? 'Edit item' : 'List an item'}
          subtitle={
            isEdit
              ? 'Update details borrowers see on Discover.'
              : 'Share gear you are not using this term.'
          }
        />
        <ErrorBanner message={error} />
        <form onSubmit={handleSubmit} noValidate>
          <FormField id="title" label="Title" error={fieldErrors.title} required>
            <input
              id="title"
              value={form.title}
              aria-invalid={Boolean(fieldErrors.title)}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </FormField>
          <FormField id="description" label="Description" error={fieldErrors.description} required>
            <textarea
              id="description"
              rows={4}
              value={form.description}
              aria-invalid={Boolean(fieldErrors.description)}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </FormField>

          <ItemImageUpload
            value={form.imageUrl}
            error={fieldErrors.imageUrl}
            onChange={(url) => setForm({ ...form, imageUrl: url })}
            onPreview={setPreviewUrl}
          />

          <FormField id="category" label="Category">
            <select
              id="category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {['textbook', 'electronics', 'tools', 'lab', 'camera', 'other'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>
          <FormField
            id="depositAmount"
            label="Refundable deposit (USD)"
            hint="Held until the item is returned. Leave blank for no deposit."
          >
            <input
              id="depositAmount"
              type="number"
              min="0"
              max="500"
              step="0.01"
              value={form.depositAmount}
              onChange={(e) => setForm({ ...form, depositAmount: e.target.value })}
            />
          </FormField>
          <FormField
            id="rentalFee"
            label="Rental fee (USD)"
            hint="Optional fee kept by the lender after a completed loan."
          >
            <input
              id="rentalFee"
              type="number"
              min="0"
              max="500"
              step="0.01"
              value={form.rentalFee}
              onChange={(e) => setForm({ ...form, rentalFee: e.target.value })}
            />
          </FormField>
          <FormField id="condition" label="Condition">
            <select
              id="condition"
              value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value })}
            >
              {['new', 'good', 'fair', 'worn'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>
          <div className="loan-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'List item'}
            </button>
            {isEdit ? (
              <>
                <Link to={`/items/${editId}`} className="btn alt">
                  Cancel
                </Link>
                <button type="button" className="btn danger" onClick={handleDelete}>
                  Delete listing
                </button>
                <p className="field-hint">
                  Deletion is blocked when there are pending requests or an approved/borrowed loan.
                </p>
              </>
            ) : null}
          </div>
        </form>
      </div>
      <div>
        <h2 className="sr-only">Preview</h2>
        <ItemArt
          category={form.category}
          title={form.title || 'Preview'}
          imageUrl={displayImage}
        />
        <p className="field-hint" style={{ marginTop: '0.75rem' }}>
          Preview updates when your upload finishes, or when category artwork is used.
        </p>
      </div>
    </section>
  );
}