import { useEffect } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { GoogleIcon } from '../components/ui/GoogleIcon';

export function LoginPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();

  useEffect(() => {
    if (params.get('error')) toast.error('Google login failed, please try again');
  }, [params]);

  if (user) return <Navigate to="/scheduled" replace />;

  //Email form and google login
  function handleEmailLogin(event: FormEvent) {
    event.preventDefault();
    toast('Please use "Login with Google"');
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-[350px] rounded-xl border border-line px-10 py-12">
        <h1 className="mb-6 text-center text-3xl font-semibold">Login</h1>

        {/*backend -> Google consent screen -> back to the dashboard */}
        <Button
          variant="soft"
          className="w-full py-2.5"
          onClick={() => window.location.assign(authApi.googleLoginUrl)}
        >
          <GoogleIcon />
          Login with Google
        </Button>

        <div className="my-5 flex items-center gap-3 text-[11px] text-muted">
          <span className="h-px flex-1 bg-line" />
          or sign up through email
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={handleEmailLogin} className="flex flex-col gap-2.5">
          <TextField type="email" placeholder="Email ID" />
          <TextField type="password" placeholder="Password" />
          <Button type="submit" className="mt-3 w-full py-2.5">
            Login
          </Button>
        </form>
      </div>
    </div>
  );
}
