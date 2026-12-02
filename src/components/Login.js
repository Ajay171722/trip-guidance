import React, { useState } from 'react';
import { FaArrowRight, FaCompass } from 'react-icons/fa';
import DestinationImage from './DestinationImage';
import './Login.css';

const Login = ({ onLogin, onSignup, busy = false, error = '' }) => {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === 'signup') {
      await onSignup({ name: name.trim(), email: email.trim(), password });
    } else {
      await onLogin({ email: email.trim(), password });
    }
  };

  return (
    <main className="login-shell">
      <section className="login-visual" aria-label="Travel inspiration">
        <DestinationImage
          className="login-visual-image"
          src="https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1800&q=88"
          alt="The Taj Mahal reflected in the water at sunrise"
          query="Taj Mahal, Agra, India"
          category="monument"
        />
        <div className="login-visual-shade" />
        <div className="login-visual-brand"><FaCompass aria-hidden="true" /> <span>TRIP</span></div>
        <div className="login-visual-copy">
          <span className="login-overline">GO A LITTLE FURTHER</span>
          <h1>Some journeys<br />stay with you.</h1>
          <p>Find the places, details, and moments that make a trip yours.</p>
        </div>
        <span className="login-photo-caption">Taj Mahal · Agra, India</span>
      </section>

      <section className="login-panel">
        <a className="login-mobile-brand" href="#top" aria-label="TRIP home">
          <FaCompass aria-hidden="true" /> <span>TRIP</span>
        </a>
        <div className="login-box">
          <div className="login-header">
            <span className="login-overline">{mode === 'signup' ? 'CREATE YOUR TRIP ACCOUNT' : 'WELCOME TO TRIP'}</span>
            <h2>{mode === 'signup' ? 'Your next journey starts here.' : 'Let’s plan something unforgettable.'}</h2>
            <p>{mode === 'signup' ? 'Create an account to save and revisit your trip plans.' : 'Sign in to pick up where every great journey begins.'}</p>
          </div>

          <form onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <label className="login-field" htmlFor="account-name">
                Your name
                <input
                  type="text"
                  id="account-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="How should we call you?"
                  autoComplete="name"
                  minLength="2"
                  maxLength="80"
                  required
                />
              </label>
            )}
            <label className="login-field" htmlFor="email">
              Email address
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>
            <label className="login-field" htmlFor="account-password">
              Password
              <input
                type="password"
                id="account-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={mode === 'signup' ? 8 : undefined}
                maxLength={72}
                required
              />
            </label>
            {error && <p className="login-error" role="alert">{error}</p>}
            <button type="submit" className="login-submit" disabled={busy}>
              <span>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in and plan'}</span>
              {!busy && <FaArrowRight aria-hidden="true" />}
            </button>
          </form>
          <p className="login-auth-toggle">
            {mode === 'signup' ? 'Already have an account?' : 'New to TRIP?'}{' '}
            <button type="button" onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')} disabled={busy}>
              {mode === 'signup' ? 'Sign in' : 'Create an account'}
            </button>
          </p>
          <p className="login-note">Your password is securely hashed before it is saved.</p>
        </div>
        <span className="login-panel-foot">TRIP · Travel, thoughtfully planned</span>
      </section>
    </main>
  );
};

export default Login; 