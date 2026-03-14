import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import {
  addExamUser,
  deleteExamUser,
  ExamDepartmentUser,
  regenerateAdminSecret,
  loadAuthState,
  setAdminAuthenticated,
} from "@/lib/authStore";
import { createOtpAuthUrl } from "@/lib/totp";

function SetupPanel({ user }: { user: ExamDepartmentUser | null }) {
  const [qrCode, setQrCode] = useState("");

  useEffect(() => {
    if (!user) {
      setQrCode("");
      return;
    }

    QRCode.toDataURL(createOtpAuthUrl(`${user.username} (${user.email})`, user.secret))
      .then(setQrCode)
      .catch(() => setQrCode(""));
  }, [user]);

  if (!user) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Select a user to view setup QR and secret.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <h3 className="text-base font-semibold">Google Authenticator Setup</h3>
      <p className="mt-1">User: {user.username}</p>
      <p className="text-xs">Email: {user.email}</p>
      {qrCode ? (
        <img src={qrCode} alt="User QR Code" className="mt-3 w-44 rounded-lg border border-red-200 bg-white p-2" />
      ) : (
        <p className="mt-3 text-red-600">QR could not be generated.</p>
      )}
      <p className="mt-3 break-all text-xs font-semibold">Secret: {user.secret}</p>
    </div>
  );
}

export default function AdminPanelPage() {
  const navigate = useNavigate();
  const initialState = useMemo(() => loadAuthState(), []);
  const initialUsers = initialState.examUsers;
  const [users, setUsers] = useState<ExamDepartmentUser[]>(initialUsers);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [selectedUser, setSelectedUser] = useState<ExamDepartmentUser | null>(null);
  const [adminSecret, setAdminSecret] = useState(initialState.adminSecret);
  const [adminQrCode, setAdminQrCode] = useState("");
  const [adminMessage, setAdminMessage] = useState("");

  useEffect(() => {
    if (!adminSecret) {
      setAdminQrCode("");
      return;
    }

    QRCode.toDataURL(createOtpAuthUrl("admin", adminSecret))
      .then(setAdminQrCode)
      .catch(() => setAdminQrCode(""));
  }, [adminSecret]);

  const refreshUsers = () => {
    const nextUsers = loadAuthState().examUsers;
    setUsers(nextUsers);
    if (selectedUser) {
      const updated = nextUsers.find((user) => user.id === selectedUser.id) || null;
      setSelectedUser(updated);
    }
  };

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");

    try {
      const createdUser = addExamUser(username, email);
      setUsername("");
      setEmail("");
      setSelectedUser(createdUser);
      refreshUsers();
      setMessage(`User ${createdUser.username} created. Share QR/secret securely.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to create user.");
    }
  };

  const handleDelete = (id: string) => {
    deleteExamUser(id);
    refreshUsers();
    setMessage("User access deleted.");
  };

  const logout = () => {
    setAdminAuthenticated(false);
    navigate("/", { replace: true });
  };

  const handleRegenerateAdminSecret = () => {
    const newSecret = regenerateAdminSecret();
    setAdminSecret(newSecret);
    setAdminMessage("New admin secret generated. Scan this QR code in Google Authenticator now.");
  };

  return (
    <div className="min-h-screen bg-red-50 px-6 py-10">
      <div className="mx-auto max-w-5xl rounded-2xl border border-red-200 bg-white p-8 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold text-red-800">Admin Control Panel</h1>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="rounded-md border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              Home
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-md bg-red-700 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800"
            >
              Logout
            </button>
          </div>
        </div>

        <p className="mt-3 text-sm text-red-700">
          Only admin can manage Exam Department authenticator access. Data is managed locally in this application.
        </p>

        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-red-800">Admin Authenticator Control</h2>
              <p className="text-sm text-red-700">Use this button only when admin wants a new QR/secret.</p>
            </div>
            <button
              type="button"
              onClick={handleRegenerateAdminSecret}
              className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
            >
              Change Admin QR/Secret
            </button>
          </div>
          {adminMessage && <p className="mt-3 text-sm text-red-700">{adminMessage}</p>}
          {adminQrCode && (
            <div className="mt-4 flex flex-wrap items-start gap-4">
              <img
                src={adminQrCode}
                alt="Admin QR Code"
                className="w-40 rounded-lg border border-red-200 bg-white p-2"
              />
              <p className="max-w-xl break-all text-xs font-semibold text-red-900">Secret: {adminSecret}</p>
            </div>
          )}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleCreate} className="rounded-xl border border-red-200 p-4">
            <h2 className="text-lg font-semibold text-red-800">Add Exam Department User</h2>
            <label htmlFor="exam-username" className="mt-3 block text-sm font-medium text-red-700">
              Username
            </label>
            <input
              id="exam-username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="mt-1 w-full rounded-md border border-red-300 px-3 py-2 outline-none focus:border-red-500"
              required
            />
            <label htmlFor="exam-email" className="mt-3 block text-sm font-medium text-red-700">
              Email
            </label>
            <input
              id="exam-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 w-full rounded-md border border-red-300 px-3 py-2 outline-none focus:border-red-500"
              required
            />
            <button
              type="submit"
              className="mt-4 w-full rounded-md bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800"
            >
              Create Authenticator Access
            </button>
            {message && <p className="mt-3 text-sm text-red-700">{message}</p>}
          </form>

          <SetupPanel user={selectedUser} />
        </div>

        <div className="mt-8 rounded-xl border border-red-200 p-4">
          <h2 className="text-lg font-semibold text-red-800">Exam Department Users</h2>
          {users.length === 0 ? (
            <p className="mt-3 text-sm text-red-700">No users added yet.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {users.map((user) => (
                <div
                  key={user.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-100 bg-red-50 p-3"
                >
                  <div>
                    <p className="font-semibold text-red-900">{user.username}</p>
                    <p className="text-sm text-red-700">{user.email}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedUser(user)}
                      className="rounded-md border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-white"
                    >
                      View Setup
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(user.id)}
                      className="rounded-md bg-red-700 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800"
                    >
                      Delete Access
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
