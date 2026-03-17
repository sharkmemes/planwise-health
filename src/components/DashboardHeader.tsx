import { Bell, Search } from "lucide-react";

const DashboardHeader = () => {
  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Good morning, Sarah
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Day 12 of your clinical plan • 1,240 / 1,800 kcal today
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center hover:bg-muted transition-colors">
          <Search className="w-4 h-4 text-muted-foreground" />
        </button>
        <button className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center hover:bg-muted transition-colors relative">
          <Bell className="w-4 h-4 text-muted-foreground" />
          <span className="absolute top-2 right-2 w-2 h-2 bg-accent rounded-full" />
        </button>
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
          SA
        </div>
      </div>
    </div>
  );
};

export default DashboardHeader;
