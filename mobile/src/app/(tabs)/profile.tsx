import { Button, Card, Muted, Screen, Title } from "@/components/ui";
import { useAuth } from "@/providers/auth";

export default function Profile() {
  const { profile, signOut } = useAuth();
  return (
    <Screen>
      <Title>Profile</Title>
      <Card>
        <Title>{profile?.full_name}</Title>
        <Muted>{profile?.email}</Muted>
        <Muted>{profile?.phone}</Muted>
      </Card>
      <Button title="Log out" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
