import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="page"><header className="page-head"><h1>This branch ends here</h1><p>There is no page at this address.</p><div className="btn-row"><Link className="btn" to="/">Go to the start</Link></div></header></div>
  );
}
