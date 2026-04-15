import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import DashboardShell from "./pages/DashboardShell.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import PredictiveEngine from "./pages/PredictiveEngine.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

const RedirectWithSearch = ({ to }: { to: string }) => {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}`} replace />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/dashboard" element={<DashboardShell />}>
            <Route index element={<RedirectWithSearch to="overview" />} />
            <Route path="overview" element={<Dashboard />} />
            <Route path="predict" element={<PredictiveEngine />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
