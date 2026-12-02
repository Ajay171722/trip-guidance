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
      .then((response) => {
        if (!active) return;
        const user = response?.user;
        if (user && typeof user.name === 'string' && user.name.trim()) {
          setAuthState({ status: 'authenticated', user, error: '' });
        } else {
          setAuthState({
            status: 'guest',
            user: null,
            error: 'The TRIP API returned an incomplete session. You can browse in demo mode.'
          });
        }
      })
      .catch((error) => {
        if (!active) return;
        setAuthState({
          status: error.status === 401 ? 'anonymous' : 'guest',
          user: null,
          error: error.status === 401 ? '' : error.message
        });
      });

    return () => { active = false; };
  }, []);

  const completeAuthentication = (response) => {
    const user = response?.user;
    if (!user || typeof user.name !== 'string' || !user.name.trim()) {
      throw new Error('The TRIP API returned an incomplete user profile.');
    }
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

  const demoMode = authState.status === 'guest';

  return (
    <Router>
      <div className="App">
        {authState.status === 'checking' ? (
          <div className="auth-checking" role="status">Checking your TRIP session…</div>
        ) : authState.status === 'authenticated' || authState.status === 'guest' ? (
          <>
            {authState.status === 'guest' && (
              <div className="demo-mode-notice" role="status">
                Demo mode: explore destinations and preview itineraries. Sign-in, bookings, and saving require the backend.
              </div>
            )}
            <Routes>
              <Route path="/" element={(
                <TripPlanner
                  username={authState.user?.name || 'Traveler'}
                  onLogout={authState.status === 'authenticated' ? handleLogout : undefined}
                  demoMode={demoMode}
                />
              )} />
              <Route path="/my-trips" element={(
                <MyTrips
                  username={authState.user?.name || 'Traveler'}
                  onLogout={authState.status === 'authenticated' ? handleLogout : undefined}
                  demoMode={demoMode}
                />
              )} />
              <Route path="/booking" element={<BookingPage demoMode={demoMode} />} />
              <Route path="/destinations/:slug" element={<DestinationDetails demoMode={demoMode} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <ChatBox demoMode={demoMode} />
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