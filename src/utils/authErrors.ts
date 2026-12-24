export const MIN_PASSWORD_LENGTH = 6;

const WRONG_CREDENTIALS = "Email or password is incorrect.";

const MESSAGES: Record<string, string> = {
  "auth/email-already-in-use": "That email already has an account. Sign in instead.",
  "auth/invalid-email": "That doesn't look like an email address.",
  "auth/missing-email": "Enter your email.",
  "auth/missing-password": "Enter your password.",
  "auth/weak-password": `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`,
  "auth/invalid-credential": WRONG_CREDENTIALS,
  "auth/wrong-password": WRONG_CREDENTIALS,
  "auth/user-not-found": WRONG_CREDENTIALS,
  "auth/user-disabled": "This account has been disabled.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "Can't reach the server. Check your connection and try again.",
  "auth/operation-not-allowed":
    "Email sign-in is turned off for this app. Enable it in the Firebase console.",
};

export function authErrorCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    return String(error.code);
  }
  return "";
}

export function authErrorMessage(error: unknown): string {
  return MESSAGES[authErrorCode(error)] ?? "Something went wrong. Try again.";
}
