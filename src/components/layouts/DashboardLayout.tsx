import { useEffect } from "react";
import { useNavigate, Outlet, useLocation } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import ThemeToggle from "@/components/ThemeToggle";
import { supabase } from "@/lib/supabase";
import { Input } from "@/components/ui/input";
import ToggleGroup from "@/components/ui/ToggleGroup";
import { applyPrefsToRoot } from "@/lib/prefs";

const DashboardLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Auth + role guard via Supabase (with graceful fallback to localStorage)
    const run = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          // No authenticated user -> login
          navigate("/login");
          return;
        }

        // Resolve role from user metadata or fallback
        const user = session.user;
        const storedRole = sessionStorage.getItem("userRole") || localStorage.getItem("userRole");
        const metaRole = (user?.app_metadata as any)?.role || (user?.user_metadata as any)?.role;
        // Prefer route-driven role; then stored; then meta
        const path = location.pathname;
        const routeRole = path.startsWith("/proctor") ? "proctor" : path.startsWith("/student") ? "student" : undefined;
        const role = (routeRole || storedRole || metaRole || "student") as string;
        sessionStorage.setItem("userRole", role);
        localStorage.setItem("userRole", role);

        // Enforce route-level role access (only protect proctor area)
        if (path.startsWith("/proctor") && role !== "proctor") {
          navigate("/student", { replace: true });
          return;
        }
        // Student area is always accessible; if role is unrecognized, go login
        if (path.startsWith("/student") && !(role === "student" || role === "proctor")) {
          navigate("/login", { replace: true });
          return;
        }
      } catch {
        // If Supabase is not configured, fall back to prior behavior
        const userRole = localStorage.getItem("userRole");
        if (!userRole) navigate("/login");
      }
    };
    run();
    // Re-evaluate on path changes for role sync
  }, [navigate, location.pathname]);

  // Apply the modern gradient background while inside dashboard
  useEffect(() => {
    document.body.classList.add("app-bg");
    applyPrefsToRoot();
    return () => { document.body.classList.remove("app-bg"); };
  }, []);

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <main className="flex-1">
          <header className="sticky top-0 z-20 h-16 flex items-center justify-between border-b bg-white/70 backdrop-blur dark:bg-slate-900/60 px-4">
            {(() => {
              // Derive role like AppSidebar: route has final say, then stored role
              const currentPath = location.pathname;
              const routeRole = currentPath.startsWith("/proctor")
                ? "proctor"
                : currentPath.startsWith("/student")
                ? "student"
                : undefined;
              const storedRole = (sessionStorage.getItem("userRole") || localStorage.getItem("userRole")) as
                | "proctor"
                | "student"
                | null;
              const role: "proctor" | "student" = (routeRole || storedRole || "student") as any;

              return (
                <>
                  <div className="flex items-center gap-3">
                    <SidebarTrigger />
                    <div>
                      <h1 className="text-base font-semibold tracking-tight">
                        {role === "proctor" ? "Proctor Dashboard" : "Student Portal"}
                      </h1>
                      <p className="text-xs text-muted-foreground">
                        {role === "proctor"
                          ? "Real-time monitoring and exam management"
                          : "System check, exam access, and results"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {role === "proctor" && (
                      <div className="hidden md:flex items-center gap-2">
                        <span className="inline-flex items-center text-xs text-muted-foreground">
                          <span className="mr-2 h-2 w-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden />
                          Live
                        </span>
                        <Input aria-label="Search" placeholder="Search…" className="h-8 w-44" />
                      </div>
                    )}
                    <ThemeToggle />
                    {role === "proctor" && <ToggleGroup />}
                  </div>
                </>
              );
            })()}
          </header>
          <div className="px-4 py-4 md:px-6 md:py-6">
            <div className="mx-auto w-full max-w-[1400px]">
              <Outlet />
            </div>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default DashboardLayout;