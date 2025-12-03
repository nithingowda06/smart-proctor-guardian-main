import { supabase } from "@/lib/supabase";

export async function signUp(email: string, password: string, role: "student" | "proctor") {
  return supabase.auth.signUp({
    email: email.toLowerCase(),
    password,
    options: { data: { role } },
  });
}

export async function login(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email: email.toLowerCase(), password });
}

// Map common Supabase Auth error messages to friendlier messages for users (exact per request)
export function mapSupabaseAuthError(err: any): string {
  if (!err || !err.message) return "An unknown error occurred.";
  const msg = err.message.toLowerCase();
  if (msg.includes("invalid login credentials")) return "Incorrect email or password.";
  if (msg.includes("email not confirmed")) return "Please verify your email before logging in.";
  if (msg.includes("password should be at least") || msg.includes("password must be at least")) 
    return "Password must meet the minimum length requirement.";
  return err.message; // fallback
}
