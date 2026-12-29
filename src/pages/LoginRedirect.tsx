import { useEffect } from "react";
import { CUSTOMER_LOGIN_URL } from "../constants/account";

// An old /login address (a bookmark, a link in an email) lands here and is sent on.
const LOGIN_URL = CUSTOMER_LOGIN_URL;

function LoginRedirect() {
  useEffect(() => {
    window.location.replace(LOGIN_URL);
  }, []);

  return (
    <div className="min-h-screen bg-white px-6 pt-32 text-center text-slate-700">
      <p className="mb-5 text-lg font-medium">Opening your account...</p>
      <a
        href={LOGIN_URL}
        className="inline-flex rounded-md px-6 py-3 font-semibold text-white shadow-lg transition-all hover:brightness-110"
        style={{ backgroundColor: "var(--primary-blue)" }}
      >
        Continue to sign in
      </a>
    </div>
  );
}

export default LoginRedirect;
