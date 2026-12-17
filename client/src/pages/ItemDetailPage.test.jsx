import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ItemDetailPage from './ItemDetailPage.jsx';

const mockPost = vi.fn();
const mockGet = vi.fn();

vi.mock('../api/client.js', () => ({
  default: {
    get: (...args) => mockGet(...args),
    post: (...args) => mockPost(...args),
  },
  getErrorMessage: (e) => e?.message || 'error',
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { _id: 'user-b', name: 'Borrower' },
    isAuthenticated: true,
  }),
}));

vi.mock('../context/ToastContext.jsx', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const sampleItem = {
  _id: 'item-1',
  title: 'TI-84 Plus',
  description: 'Calculator',
  category: 'electronics',
  condition: 'good',
  isListed: true,
  isAvailable: true,
  owner: { _id: 'user-a', name: 'Alice' },
};

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={['/items/item-1']}>
      <Routes>
        <Route path="/items/:id" element={<ItemDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ItemDetailPage request flow', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockGet.mockResolvedValue({ data: { data: sampleItem } });
    mockPost.mockResolvedValue({ data: { data: {} } });
  });

  it('loads item and shows Request item for eligible borrower', async () => {
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'TI-84 Plus' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /request item/i })).toBeInTheDocument();
    expect(document.querySelector('.item-art__photo')).toBeNull();
  });

  it('submits borrow request', async () => {
    const user = userEvent.setup();
    renderDetail();
    await screen.findByRole('button', { name: /request item/i });
    await user.type(screen.getByLabelText(/message to owner/i), 'Need for exam');
    await user.click(screen.getByRole('button', { name: /request item/i }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('/loans', {
        itemId: 'item-1',
        message: 'Need for exam',
      });
    });
  });
});