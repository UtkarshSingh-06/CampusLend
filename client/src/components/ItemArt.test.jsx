import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ItemArt from './ItemArt.jsx';

describe('ItemArt', () => {
  it('uses category SVG when imageUrl is a random placeholder host', () => {
    render(
      <ItemArt
        category="textbook"
        title="Calculus"
        imageUrl="https://picsum.photos/seed/calc/400/300"
      />,
    );
    expect(screen.getByRole('img', { name: /illustration for calculus/i })).toBeInTheDocument();
    expect(document.querySelector('.item-art__photo')).toBeNull();
  });

  it('falls back to category SVG when photo fails to load', async () => {
    render(
      <ItemArt category="lab" title="Goggles" imageUrl="https://example.com/broken.jpg" />,
    );
    const photo = document.querySelector('.item-art__photo');
    fireEvent.error(photo);
    await waitFor(() => {
      expect(document.querySelector('.item-art__photo')).toBeNull();
    });
    expect(screen.getByRole('img', { name: /illustration for goggles/i })).toBeInTheDocument();
  });
});