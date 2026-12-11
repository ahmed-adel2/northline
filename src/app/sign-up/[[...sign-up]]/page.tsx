import { SignUp } from "@clerk/nextjs";
import { AuthPageShell } from "@/components/public/auth-page-shell";

export default function Page() {
  return (
    <AuthPageShell>
      <SignUp path="/sign-up" routing="path" signInUrl="/sign-in" />
    </AuthPageShell>
  );
}
