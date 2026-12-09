import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { I18nProvider } from '@/lib/i18n';
import { AppShell } from '@/components/app-shell';
import NotFound from '@/pages/not-found';
import TodayPage from '@/pages/today';
import MenuPage from '@/pages/menu';
import PantryPage from '@/pages/pantry';
import ProductPage from '@/pages/product';
import GroceryPage from '@/pages/grocery';
import HouseholdPage from '@/pages/household';
import RecipesPage from '@/pages/recipes';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false } } });

function Router() {
  return (
    <AppShell>
      <RoutedErrorBoundary>
        <Switch>
          <Route path="/" component={TodayPage} />
          <Route path="/plan" component={MenuPage} />
          <Route path="/retete" component={RecipesPage} />
          <Route path="/alimente" component={PantryPage} />
          <Route path="/alimente/:id" component={ProductPage} />
          <Route path="/lista" component={GroceryPage} />
          <Route path="/setari" component={HouseholdPage} />
          <Route component={NotFound} />
        </Switch>
      </RoutedErrorBoundary>
    </AppShell>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

export default App;
