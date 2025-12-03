import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ErrorBoundary from "@/components/ErrorBoundary";
import Login from "./pages/Login";
import StudentLogin from "./pages/StudentLogin";
import StudentSignup from "./pages/StudentSignup";
import ProctorSignup from "./pages/ProctorSignup";
import Landing from "./pages/Landing";
import DashboardLayout from "./components/layouts/DashboardLayout";
import StudentPortal from "./pages/StudentPortal";
import StudentExam from "./pages/StudentExam";
import ProctorDashboard from "./pages/ProctorDashboard";
import ProctorSessions from "./pages/ProctorSessions";
import ProctorAnalytics from "./pages/ProctorAnalytics";
import ProctorReports from "./pages/ProctorReports";
import ProctorSettings from "./pages/ProctorSettings";
import NotFound from "./pages/NotFound";
import ProctorLogin from "./pages/ProctorLogin";
import ResetPassword from "./pages/ResetPassword";
import AdminApprovals from "./pages/AdminApprovals";
import ProctorResults from "./pages/ProctorResults";
import ProctorExamAnalysis from "./pages/ProctorExamAnalysis";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
        <ErrorBoundary>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Navigate to="/student-login" replace />} />
          <Route path="/student-login" element={<StudentLogin />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/proctor-login" element={<ProctorLogin />} />
          <Route path="/student-signup" element={<StudentSignup />} />
          <Route path="/proctor-signup" element={<ProctorSignup />} />
          <Route path="/admin-approvals" element={<AdminApprovals />} />
          {/* Dashboard aliases for clearer redirects after auth */}
          <Route path="/student-dashboard" element={<Navigate to="/student" replace />} />
          <Route path="/proctor-dashboard" element={<Navigate to="/proctor" replace />} />
          
          {/* Protected Dashboard Routes */}
          <Route path="/student" element={<DashboardLayout />}>
            <Route index element={<StudentPortal />} />
          </Route>
          
          {/* Student Exam - Full Screen (no sidebar) */}
          <Route path="/student/exam" element={<StudentExam />} />
          
          <Route path="/proctor" element={<DashboardLayout />}>
            <Route index element={<ProctorDashboard />} />
            <Route path="sessions" element={<ProctorSessions />} />
            <Route path="analytics" element={<ProctorAnalytics />} />
            <Route path="exam-analysis" element={<ProctorExamAnalysis />} />
            <Route path="results" element={<ProctorResults />} />
            <Route path="settings" element={<ProctorSettings />} />
          </Route>
          
          {/* Catch-all route */}
          <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </ErrorBoundary>
      </ThemeProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
