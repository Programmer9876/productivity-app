import ErrorBoundary from "@/components/ErrorBoundary";
import Home from "@/components/Home";
import Login from "@/components/Login";
import Message from "@/components/Message";
import TimerProvider from "@/components/TimerProvider";
import ToastProvider from "@/components/ToastProvider";
import UserDataProvider from "@/data/UserDataProvider";
import { missingConfig } from "@/firebase";
import { useAuthUser } from "@/hooks/useAuthUser";

function Session() {
  const user = useAuthUser();

  if (user === undefined) return <Message title="Loading…" />;
  if (user === null) return <Login />;
  return (
    // Keyed so that switching accounts starts from a clean slate.
    <UserDataProvider key={user.uid} uid={user.uid}>
      <ToastProvider>
        <TimerProvider>
          <Home />
        </TimerProvider>
      </ToastProvider>
    </UserDataProvider>
  );
}

export default function App() {
  if (missingConfig.length > 0) {
    return (
      <Message title="Firebase isn't set up">
        Set {missingConfig.join(", ")} in .env, or in the hosting project's environment variables,
        then rebuild.
      </Message>
    );
  }
  return (
    <ErrorBoundary>
      <Session />
    </ErrorBoundary>
  );
}
