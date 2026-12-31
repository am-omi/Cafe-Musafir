import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login } from '../../api/auth';
import Brand from '../../components/Brand';
import ErrorMessage from '../../components/ErrorMessage';
import { getHomePath } from '../../constants/roles';
import { useAction } from '../../hooks/useAction';
import { saveSession } from '../../utils/session';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { error, run } = useAction();

  const submit = (event) => {
    event.preventDefault();
    run(async () => {
      const session = await login({ email, password });
      saveSession(session);
      navigate(getHomePath(session.admin.role));
    }, 'Login failed');
  };

  return (
    <main className="login-shell">
      <form className="login-card" onSubmit={submit}>
        <Brand />
        <p className="eyebrow">Management portal</p>
        <h1>Welcome back</h1>
        <ErrorMessage>{error}</ErrorMessage>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        <button className="primary-button" type="submit">Sign in</button>
      </form>
    </main>
  );
}
