import { SignIn } from "@clerk/nextjs";
import { AuthPageShell } from "@/components/public/auth-page-shell";

export default function SignInPage() {
  return (
    <AuthPageShell>
      <SignIn
        path="/sign-in"
        routing="path"
        signUpUrl="/sign-up"
        appearance={{
          elements: {
            rootBox: "clerk-root",
            card: "clerk-card",
          },
        }}
      />
    </AuthPageShell>
  );
}
