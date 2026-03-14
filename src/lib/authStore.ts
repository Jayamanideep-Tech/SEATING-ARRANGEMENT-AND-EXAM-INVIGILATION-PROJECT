import { generateSecret } from "@/lib/totp";

export type ExamDepartmentUser = {
  id: string;
  username: string;
  email: string;
  secret: string;
  createdAt: string;
};

type AuthState = {
  adminSecret: string;
  adminSetupSeen: boolean;
  examUsers: ExamDepartmentUser[];
};

const AUTH_STORAGE_KEY = "seating_auth_state_v1";
const ADMIN_SESSION_KEY = "seating_admin_authenticated";
const EXAM_SESSION_KEY = "seating_exam_session";

function createUserId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex
      .slice(6, 8)
      .join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}`;
  }

  return `user-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getDefaultState(): AuthState {
  return {
    adminSecret: generateSecret(),
    adminSetupSeen: false,
    examUsers: [],
  };
}

export function loadAuthState(): AuthState {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) {
    const initial = getDefaultState();
    saveAuthState(initial);
    return initial;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<AuthState>;
    const nextState: AuthState = {
      adminSecret: parsed.adminSecret || generateSecret(),
      adminSetupSeen: typeof parsed.adminSetupSeen === "boolean" ? parsed.adminSetupSeen : false,
      examUsers: Array.isArray(parsed.examUsers) ? parsed.examUsers : [],
    };

    if (
      !parsed.adminSecret ||
      !Array.isArray(parsed.examUsers) ||
      typeof parsed.adminSetupSeen !== "boolean"
    ) {
      saveAuthState(nextState);
    }

    return nextState;
  } catch {
    const fallback = getDefaultState();
    saveAuthState(fallback);
    return fallback;
  }
}

export function saveAuthState(state: AuthState): void {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state));
}

export function isAdminSetupPending(): boolean {
  return !loadAuthState().adminSetupSeen;
}

export function markAdminSetupSeen(): void {
  const state = loadAuthState();
  if (state.adminSetupSeen) {
    return;
  }
  state.adminSetupSeen = true;
  saveAuthState(state);
}

export function regenerateAdminSecret(): string {
  const state = loadAuthState();
  state.adminSecret = generateSecret();
  state.adminSetupSeen = true;
  saveAuthState(state);
  return state.adminSecret;
}

export function addExamUser(username: string, email: string): ExamDepartmentUser {
  const state = loadAuthState();
  const normalizedUsername = username.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (
    state.examUsers.some(
      (user) =>
        user.username.toLowerCase() === normalizedUsername.toLowerCase() &&
        user.email.toLowerCase() === normalizedEmail,
    )
  ) {
    throw new Error("This exam department user already exists.");
  }

  const newUser: ExamDepartmentUser = {
    id: createUserId(),
    username: normalizedUsername,
    email: normalizedEmail,
    secret: generateSecret(),
    createdAt: new Date().toISOString(),
  };

  state.examUsers.push(newUser);
  saveAuthState(state);
  return newUser;
}

export function deleteExamUser(userId: string): void {
  const state = loadAuthState();
  state.examUsers = state.examUsers.filter((user) => user.id !== userId);
  saveAuthState(state);
}

export function findExamUser(username: string, email: string): ExamDepartmentUser | undefined {
  const state = loadAuthState();
  const normalizedUsername = username.trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();

  return state.examUsers.find(
    (user) =>
      user.username.toLowerCase() === normalizedUsername && user.email.toLowerCase() === normalizedEmail,
  );
}

export function setAdminAuthenticated(value: boolean): void {
  if (value) {
    sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
    return;
  }
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
}

export function isAdminAuthenticated(): boolean {
  return sessionStorage.getItem(ADMIN_SESSION_KEY) === "true";
}

export function setExamSession(user: Pick<ExamDepartmentUser, "id" | "username" | "email"> | null): void {
  if (!user) {
    sessionStorage.removeItem(EXAM_SESSION_KEY);
    return;
  }

  sessionStorage.setItem(EXAM_SESSION_KEY, JSON.stringify(user));
}

export function getExamSession(): Pick<ExamDepartmentUser, "id" | "username" | "email"> | null {
  const raw = sessionStorage.getItem(EXAM_SESSION_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);
    if (parsed?.id && parsed?.username && parsed?.email) {
      return parsed;
    }
  } catch {
    // Ignore malformed session data.
  }

  sessionStorage.removeItem(EXAM_SESSION_KEY);
  return null;
}
