import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/EmptyState';
import { furnoButton } from '@/components/FurnoButton';

const NotFound = () => (
  <div className="container py-20">
    <EmptyState
      title="404 — burnt to a crisp"
      body="This page went up in smoke."
      action={
        <Link to="/" className={furnoButton()}>
          Back home
        </Link>
      }
    />
  </div>
);

export default NotFound;
