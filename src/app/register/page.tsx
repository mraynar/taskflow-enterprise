import { getOAuthAvailability } from "@/auth.config";
import { RegisterClient } from "@/components/register-client";

export default function RegisterPage() {
  const { googleEnabled, githubEnabled } = getOAuthAvailability();
  return <RegisterClient googleEnabled={googleEnabled} githubEnabled={githubEnabled} />;
}
