import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import { isAdminSetupPending, loadAuthState, markAdminSetupSeen, setAdminAuthenticated } from "@/lib/authStore";
import { createOtpAuthUrl, verifyTotpCode } from "@/lib/totp";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const authState = useMemo(() => loadAuthState(), []);
  const showSetup = useMemo(() => isAdminSetupPending(), []);
  const [otp, setOtp] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!showSetup) {
      setQrCode("");
      return;
    }

    QRCode.toDataURL(createOtpAuthUrl("admin", authState.adminSecret))
      .then(setQrCode)
      .catch(() => setQrCode(""));
  }, [authState.adminSecret, showSetup]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!verifyTotpCode(authState.adminSecret, otp.trim())) {
      setError("Invalid authentication code.");
      return;
    }

    setAdminAuthenticated(true);
    if (showSetup) {
      markAdminSetupSeen();
    }
    navigate("/admin-panel", { replace: true });
  };

  return (
    <div className="min-h-screen bg-red-50 px-6 py-10">
      <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-white p-8 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl font-bold text-red-800">Admin Login</h1>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="rounded-md border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
          >
            Back
          </button>
        </div>

        <p className="mt-3 text-sm text-red-700">
          Enter the code generated in Google Authenticator for the admin account.
        </p>

        <div className={`mt-6 grid gap-6 ${showSetup ? "md:grid-cols-2" : "md:grid-cols-1"}`}>
          {showSetup && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <h2 className="text-lg font-semibold text-red-800">Admin Authenticator Setup</h2>
              <p className="mt-2 text-sm text-red-700">This is shown only for first admin login.</p>
              {qrCode ? (
                <img
                  src={qrCode}
                  alt="Admin QR Code"
                  className="mt-4 w-48 rounded-lg border border-red-200 bg-white p-2"
                />
              ) : (
                <p className="mt-4 text-sm text-red-600">QR could not be generated.</p>
              )}
              <p className="mt-3 break-all text-xs font-semibold text-red-900">Secret: {authState.adminSecret}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="rounded-xl border border-red-200 p-4">
            <label htmlFor="admin-otp" className="block text-sm font-semibold text-red-800">
              Authentication Code
            </label>
            <input
              id="admin-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
              className="mt-2 w-full rounded-md border border-red-300 px-3 py-2 text-lg tracking-[0.35em] outline-none focus:border-red-500"
              placeholder="000000"
              required
            />
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              className="mt-5 w-full rounded-md bg-red-700 px-4 py-2 font-semibold text-white transition hover:bg-red-800"
            >
              Verify and Continue
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
