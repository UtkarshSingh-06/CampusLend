import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

export default function ProfilePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const userId = id || user?._id;
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    api
      .get(`/users/${userId}/profile`)
      .then(({ data }) => setProfile(data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [userId]);

  if (!profile && !error) return <ItemGridSkeleton count={1} />;

  return (
    <section>
      <PageHeader title={profile?.user?.name || 'Profile'} subtitle="Campus reputation from completed loans." />
      <ErrorBanner message={error} />
      {profile ? (
        <div className="panel">
          <p>
            Rating:{' '}
            {profile.reputation.averageRating
              ? profile.reputation.averageRating.toFixed(1)
              : 'No reviews yet'}{' '}
            ({profile.reputation.reviewCount})
          </p>
          <p className="muted">
            {profile.user.emailVerified ? 'Email verified' : 'Email not verified'}
          </p>
          <ul>
            {profile.reviews.map((review) => (
              <li key={review._id}>
                {review.rating}/5 — {review.comment || 'No comment'} ({review.reviewer?.name})
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
