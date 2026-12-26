import { Link } from 'react-router-dom';
import ItemArt from './ItemArt.jsx';
import StatusBadge from './StatusBadge.jsx';

export default function ItemCard({ item }) {
  const status =
    item.availabilityStatus ||
    (item.isListed ? (item.isAvailable ? 'available' : 'on_loan') : 'unlisted');

  const detailPath = `/items/${item._id}`;

  return (
    <Link to={detailPath} className="tile item-tile item-tile-link" aria-label={`View ${item.title}`}>
      <div className="art-wrap">
        <ItemArt category={item.category} title={item.title} imageUrl={item.imageUrl} />
      </div>
      <div className="body">
        <h3>{item.title}</h3>
        <small>
          {item.category} · {item.condition}
          {item.depositAmount ? ` · $${Number(item.depositAmount).toFixed(2)} deposit` : ''}
        </small>
        {item.description ? (
          <p className="item-tile-excerpt muted">{item.description}</p>
        ) : null}
        <div style={{ marginTop: 8 }}>
          <StatusBadge status={status} animateKey={status} />
        </div>
      </div>
    </Link>
  );
}