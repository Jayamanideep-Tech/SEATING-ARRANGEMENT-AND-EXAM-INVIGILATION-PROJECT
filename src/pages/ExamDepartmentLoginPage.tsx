import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { findExamUser, setExamSession } from "@/lib/authStore";
import { verifyTotpCode } from "@/lib/totp";

export default function ExamDepartmentLoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const user = findExamUser(username, email);
    if (!user) {
      setError("User not found. Contact admin.");
      return;
    }

    if (!verifyTotpCode(user.secret, otp.trim())) {
      setError("Invalid authentication code.");
      return;
    }

    setExamSession({ id: user.id, username: user.username, email: user.email });
    navigate("/portal", { replace: true });
  };

  return (
    <div className="min-h-screen bg-red-50 px-6 py-10">
      <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-8 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl font-bold text-red-800">Exam Department Login</h1>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="rounded-md border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
          >
            Back
          </button>
        </div>

        <p className="mt-3 text-sm text-red-700">
          Login with admin-issued username, email and Google Authenticator code.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-semibold text-red-800">
              Username
            </label>
            <input
              id="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="mt-1 w-full rounded-md border border-red-300 px-3 py-2 outline-none focus:border-red-500"
              required
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-red-800">
              Email ID
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 w-full rounded-md border border-red-300 px-3 py-2 outline-none focus:border-red-500"
              required
            />
          </div>

          <div>
            <label htmlFor="otp" className="block text-sm font-semibold text-red-800">
              Authentication Code
            </label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
              className="mt-1 w-full rounded-md border border-red-300 px-3 py-2 text-lg tracking-[0.35em] outline-none focus:border-red-500"
              placeholder="000000"
              required
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            className="w-full rounded-md bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800"
          >
            Verify and Login
          </button>
        </form>
      </div>
    </div>
  );
}
