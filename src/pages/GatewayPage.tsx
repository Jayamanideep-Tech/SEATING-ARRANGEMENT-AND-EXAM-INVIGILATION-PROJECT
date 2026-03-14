import { useNavigate } from "react-router-dom";

export default function GatewayPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-100 bg-gray-200 to-red-900 px-6 py-10 text-white">
      <div className="mx-auto flex max-w-7xl justify-end text-sm font-semibold tracking-wide">
        Build by - Team Sun Nexus Solutions
      </div>

      <div className="mx-auto mt-10 flex max-w-5xl items-center justify-center">
        <div className="w-full max-w-3xl rounded-2xl bg-white p-10 text-center text-red-900 shadow-2xl">
          <img
            src="/images.png"
            alt="System logo"
            className="mx-auto h-24 w-auto rounded-lg border border-red-500 bg-white p-2"
          />

          <h1 className="mt-8 text-4xl font-extrabold">Seating Arrangement System</h1>
          <p className="mt-3 text-base text-red-700">
            Secure access with Google Authenticator for Admin and Exam Department users.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => navigate("/admin-login")}
              className="rounded-xl bg-red-700 px-6 py-4 text-lg font-semibold text-white shadow-md transition hover:bg-red-800"
            >
              Admin Login
            </button>
            <button
              type="button"
              onClick={() => navigate("/exam-login")}
              className="rounded-xl border-2 border-red-700 bg-white px-6 py-4 text-lg font-semibold text-red-700 transition hover:bg-red-50"
            >
              Exam Department Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
