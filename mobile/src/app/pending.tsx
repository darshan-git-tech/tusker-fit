import { useEffect } from "react";

import { Button, Card, Muted, Screen, Title } from "@/components/ui";
import { useAuth } from "@/providers/auth";

export default function Pending() {
  const { profile, refreshProfile, signOut } = useAuth();
  const status = profile?.status ?? "pending";

  // poll so approval unlocks the app without a manual refresh
  useEffect(() => {
    if (status !== "pending") return;
    const id = setInterval(refreshProfile, 15000);
    return () => clearInterval(id);
  }, [status, refreshProfile]);

  const copy = {
    pending: {
      title: "Awaiting approval",
      body: "Your request has been sent to the gym. You'll get a notification as soon as your account is approved.",
    },
    rejected: {
      title: "Request not approved",
      body: profile?.rejection_reason
        ? `Reason: ${profile.rejection_reason}`
        : "Please contact the gym front desk for help.",
    },
    suspended: {
      title: "Account suspended",
      body: "Please contact the gym front desk.",
    },
    active: { title: "", body: "" },
  }[status];

  return (
    <Screen>
      <Title>{copy.title}</Title>
      <Card>
        <Muted>{copy.body}</Muted>
      </Card>
      <Button title="Check status" onPress={refreshProfile} />
      <Button title="Log out" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
