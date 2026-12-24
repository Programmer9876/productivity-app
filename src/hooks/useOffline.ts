import { useEffect, useState } from "react";
import { onValue, ref } from "firebase/database";
import { db } from "@/firebase";

/** True once a working connection has been lost, until it is back. */
export function useOffline(): boolean {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let wasConnected = false;
    return onValue(ref(db, ".info/connected"), (snapshot) => {
      const connected = snapshot.val() === true;
      wasConnected ||= connected;
      setOffline(wasConnected && !connected);
    });
  }, []);

  return offline;
}
