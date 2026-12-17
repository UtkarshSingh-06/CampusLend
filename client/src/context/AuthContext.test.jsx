import { render, screen } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext.jsx';

function Probe() {
  const { loading, isAuthenticated } = useAuth();
  if (loading) return <span>loading</span>;
  return <span>{isAuthenticated ? 'in' : 'out'}</span>;
}

describe('AuthProvider', () => {
  it('starts logged out when no token', async () => {
    localStorage.removeItem('campuslend_token');
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText('out')).toBeInTheDocument();
  });
});