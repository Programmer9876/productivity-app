import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import Login from "@/components/Login";

vi.mock("@/firebase", () => ({ auth: "auth" }));
vi.mock("firebase/auth");

const signUp = vi.mocked(createUserWithEmailAndPassword);
const signIn = vi.mocked(signInWithEmailAndPassword);
const reset = vi.mocked(sendPasswordResetEmail);
const failWith = (code: string) => Object.assign(new Error(code), { code });

beforeEach(() => vi.clearAllMocks());

async function fill(email: string, password: string) {
  if (email) await userEvent.type(screen.getByLabelText("Email"), email);
  if (password) await userEvent.type(screen.getByLabelText("Password"), password);
}
const openSignUp = () => userEvent.click(screen.getByRole("button", { name: /create an account/i }));
const submit = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("Login", () => {
  it("creates an account without trying to sign in first", async () => {
    render(<Login />);
    await openSignUp();
    await fill(" me@example.com ", "secret1");
    await submit("Create account");
    expect(signUp).toHaveBeenCalledExactlyOnceWith("auth", "me@example.com", "secret1");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("stops a short password before it reaches Firebase", async () => {
    render(<Login />);
    await openSignUp();
    await fill("me@example.com", "abc");
    await submit("Create account");
    expect(screen.getByRole("alert")).toHaveTextContent("at least 6 characters");
    expect(signUp).not.toHaveBeenCalled();
  });

  it("explains an email that is already registered", async () => {
    signUp.mockRejectedValueOnce(failWith("auth/email-already-in-use"));
    render(<Login />);
    await openSignUp();
    await fill("me@example.com", "secret1");
    await submit("Create account");
    expect(await screen.findByRole("alert")).toHaveTextContent("already has an account");
  });

  it("signs in once, and never logs the password", async () => {
    const log = vi.spyOn(console, "log");
    render(<Login />);
    await fill("me@example.com", "secret1");
    await submit("Sign in");
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
  });

  it("sends one reset email", async () => {
    render(<Login />);
    await fill("me@example.com", "");
    await submit("Forgot password?");
    expect(await screen.findByRole("status")).toHaveTextContent("reset link");
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("still sends the reset email if the return link is not allowed", async () => {
    reset.mockRejectedValueOnce(failWith("auth/unauthorized-continue-uri"));
    render(<Login />);
    await fill("me@example.com", "");
    await submit("Forgot password?");
    expect(await screen.findByRole("status")).toHaveTextContent("reset link");
    expect(reset).toHaveBeenLastCalledWith("auth", "me@example.com");
  });
});
