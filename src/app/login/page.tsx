import { getOAuthAvailability } from "@/auth.config";
import { LoginClient } from "@/components/login-client";

export default function LoginPage() {
  const { googleEnabled, githubEnabled } = getOAuthAvailability();
  return <LoginClient googleEnabled={googleEnabled} githubEnabled={githubEnabled} />;
}
