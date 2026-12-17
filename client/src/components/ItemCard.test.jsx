import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ItemCard from './ItemCard.jsx';

describe('ItemCard', () => {
  it('shows title and availability badge', () => {
    render(
      <MemoryRouter>
        <ItemCard
          item={{
            _id: 'abc',
            title: 'Test Book',
            category: 'textbook',
            condition: 'good',
            imageUrl: 'https://example.com/x.jpg',
            isListed: true,
            isAvailable: true,
          }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /View Test Book/i })).toBeInTheDocument();
    expect(screen.getByText('Test Book')).toBeInTheDocument();
    expect(screen.getByText('available')).toBeInTheDocument();
  });
});