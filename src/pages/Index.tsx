import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import Dashboard from "./Dashboard";

const Index = () => {
  const { user, loading, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  // Route based on role
  if (hasRole("nutritionist")) return <Navigate to="/nutritionist" replace />;
  if (hasRole("admin")) return <Navigate to="/admin" replace />;

  return <Dashboard />;
};

export default Index;
