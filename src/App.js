import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Routes, Route } from 'react-router-dom';
import './App.css';
import Login from './components/Login';
import TripPlanner from './components/TripPlanner';
import MyTrips from './components/MyTrips';
import BookingPage from './components/BookingPage/BookingPage';
import ChatBox from './components/ChatBox/ChatBox';
import DestinationDetails from './components/DestinationDetails';
import { getCurrentUser, login, logout, signup } from './api';

function App() {
  const [authState, setAuthState] = useState({ status: 'checking', user: null, error: '' });
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(({ user }) => {
        if (active) setAuthState({ status: 'authenticated', user, error: '' });
      })
      .catch((error) => {
        if (!active) return;
        setAuthState({
          status: 'anonymous',
          user: null,
          error: error.status === 401 ? '' : error.message
        });
      });

    return () => { active = false; };
  }, []);

  const completeAuthentication = ({ user }) => {
    setAuthState({ status: 'authenticated', user, error: '' });
  };

  const handleLogin = async (credentials) => {
    setAuthBusy(true);
    setAuthState((current) => ({ ...current, error: '' }));
    try {
      completeAuthentication(await login(credentials));
    } catch (error) {
      setAuthState((current) => ({ ...current, status: 'anonymous', error: error.message }));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignup = async (details) => {
    setAuthBusy(true);
    setAuthState((current) => ({ ...current, error: '' }));
    try {
      completeAuthentication(await signup(details));
    } catch (error) {
      setAuthState((current) => ({ ...current, status: 'anonymous', error: error.message }));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('The server session could not be cleared:', error.message);
    } finally {
      setAuthState({ status: 'anonymous', user: null, error: '' });
    }
  };

  return (
    <Router>
      <div className="App">
        {authState.status === 'checking' ? (
          <div className="auth-checking" role="status">Checking your TRIP session…</div>
        ) : authState.status === 'authenticated' ? (
          <>
            <Routes>
              <Route path="/" element={<TripPlanner username={authState.user.name} onLogout={handleLogout} />} />
              <Route path="/my-trips" element={<MyTrips username={authState.user.name} onLogout={handleLogout} />} />
              <Route path="/booking" element={<BookingPage />} />
              <Route path="/destinations/:slug" element={<DestinationDetails />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <ChatBox />
          </>
        ) : (
          <Routes>
            <Route path="*" element={(
              <Login
                onLogin={handleLogin}
                onSignup={handleSignup}
                busy={authBusy}
                error={authState.error}
              />
            )} />
          </Routes>
        )}
      </div>
    </Router>
  );
}

export default App; 