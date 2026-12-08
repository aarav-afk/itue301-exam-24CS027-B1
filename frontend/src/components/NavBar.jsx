import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function NavBar() {
  const { customer, role, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  if (!customer) return null;

  return (
    <header className="topbar">
      <NavLink className="brand" to={role === 'agent' ? '/agent' : '/book'}>
        <span className="brand-mark">S</span>
        <span>swift<span className="brand-accent">parcel</span><small>COURIER NETWORK</small></span>
      </NavLink>
      <nav className="nav-links" aria-label="Main navigation">
        {role === 'customer' && <>
          <NavLink to="/book">Book a parcel</NavLink>
          <NavLink to="/my-parcels">My parcels</NavLink>
        </>}
        {role === 'agent' && <NavLink to="/agent">Agent desk</NavLink>}
      </nav>
      <div className="account-menu">
        <span className="account-name">{customer.name}</span>
        <span className="role-chip">{role}</span>
        <button className="button button-quiet button-small" onClick={handleLogout}>Log out</button>
      </div>
    </header>
  );
}
