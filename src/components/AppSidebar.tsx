import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { 
  Monitor, 
  Users, 
  BarChart3, 
  Settings, 
  Shield, 
  LogOut, 
  Eye,
  Brain,
  AlertTriangle,
  Clock,
  User,
  TrendingUp
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const proctorItems = [
  { title: "Dashboard", url: "/proctor", icon: Monitor },
  { title: "Live Sessions", url: "/proctor/sessions", icon: Users },
  { title: "Analytics", url: "/proctor/analytics", icon: BarChart3 },
  { title: "Exam Analysis", url: "/proctor/exam-analysis", icon: TrendingUp },
  { title: "Student Results", url: "/proctor/results", icon: BarChart3 },
  { title: "Settings", url: "/proctor/settings", icon: Settings },
];

const studentItems = [
  { title: "System Check", url: "/student", icon: Shield },
  { title: "Exam", url: "/student/exam", icon: Monitor },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;
  const collapsed = state === "collapsed";
  
  const userRole = sessionStorage.getItem("userRole") || localStorage.getItem("userRole");
  const studentId = localStorage.getItem("studentId");
  const studentName = localStorage.getItem("studentName");
  const proctorEmail = localStorage.getItem("proctorEmail");

  // Strong route-based role detection (proctor routes always show proctor nav)
  const routeRole = currentPath.startsWith("/proctor")
    ? "proctor"
    : currentPath.startsWith("/student")
    ? "student"
    : undefined;
  const storedRole = userRole === "proctor" || userRole === "student" ? userRole : undefined;
  const role = routeRole || storedRole || "student";
  
  const items = role === "proctor" ? proctorItems : studentItems;
  
  const isActiveRoute = (path: string) => {
    if (path === "/proctor" && currentPath === "/proctor") return true;
    if (path === "/student" && currentPath === "/student") return true;
    return currentPath.startsWith(path) && path !== "/proctor" && path !== "/student";
  };
  
  const getNavCls = ({ isActive }: { isActive: boolean }) =>
    isActive ? "bg-primary text-primary-foreground font-medium" : "hover:bg-muted/50";

  const handleLogout = () => {
    try { sessionStorage.clear(); } catch {}
    try { localStorage.clear(); } catch {}
    navigate("/login");
  };

  return (
    <Sidebar
      className={collapsed ? "w-14" : "w-64"}
      collapsible="icon"
    >
      <SidebarHeader className="border-b p-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Shield className="h-6 w-6 text-primary" />
          </div>
          {!collapsed && (
            <div>
              <h2 className="font-bold text-lg">Smart Proctor Guardian</h2>
              <p className="text-xs text-muted-foreground">
                {role === "proctor" ? "Proctor Dashboard" : "Student Portal"}
              </p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            {role === "proctor" ? "Monitoring" : "Student"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink 
                      to={item.url} 
                      className={({ isActive }) => getNavCls({ isActive: isActive || isActiveRoute(item.url) })}
                    >
                      <item.icon className="h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                      {!collapsed && item.title === "Live Sessions" && (
                        <Badge variant="secondary" className="ml-auto">
                          3
                        </Badge>
                      )}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {role === "proctor" && !collapsed && (
          <SidebarGroup>
            <SidebarGroupLabel>Quick Stats</SidebarGroupLabel>
            <SidebarGroupContent>
              <div className="space-y-3 p-2">
                <div className="flex items-center gap-2 text-sm">
                  <Eye className="h-4 w-4 text-green-500" />
                  <span>12 Active Sessions</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <AlertTriangle className="h-4 w-4 text-orange-500" />
                  <span>3 Violations</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-blue-500" />
                  <span>45m Avg Duration</span>
                </div>
              </div>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t p-4">
        <div className="space-y-2">
          {!collapsed && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="h-4 w-4" />
              <span className="truncate">
                {role === "proctor"
                  ? (proctorEmail || "Proctor")
                  : `Student: ${studentName || studentId || "Unknown"}${studentName && studentId ? ` (${studentId})` : ""}`}
              </span>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="w-full justify-start"
          >
            <LogOut className="h-4 w-4" />
            {!collapsed && <span>Logout</span>}
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}