import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Link to="/">🍽️ Restaurant Reservations</Link>
      </div>
      <div className="navbar-links">
        {!user && (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
        {user && user.role === 'customer' && <Link to="/dashboard">My Reservations</Link>}
        {user && user.role === 'admin' && (
          <Link to="/admin" className="admin-link">
            Admin Panel
          </Link>
        )}
        {user && (
          <>
            <span className="navbar-user">
              {user.name} <span className="badge">{user.role}</span>
            </span>
            <button className="btn-link" onClick={handleLogout}>
              Logout
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
