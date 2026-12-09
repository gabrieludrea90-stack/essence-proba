import { lazy, Suspense, type ReactNode } from 'react';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { ThemeProvider } from 'next-themes';
import { Route, Switch, Redirect, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppShell } from '@/components/app-shell';
import { KitchenProvider } from '@/components/kitchen';
import TodayPage from '@/pages/today';

const MenuPage = lazy(() => import('@/pages/menu'));
const RecipesPage = lazy(() => import('@/pages/recipes'));
const PantryPage = lazy(() => import('@/pages/pantry'));
const ProductPage = lazy(() => import('@/pages/product'));
const GroceryPage = lazy(() => import('@/pages/grocery'));
const HouseholdPage = lazy(() => import('@/pages/household'));
const NotFound = lazy(() => import('@/pages/not-found'));

// Data stays on the phone between visits, so the app opens instantly and still shows the list without signal.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 10_000, gcTime: 7 * 24 * 3600_000, refetchOnWindowFocus: true, retry: 1, networkMode: 'offlineFirst' },
    mutations: { networkMode: 'offlineFirst' },
  },
});
const persister = createSyncStoragePersister({ storage: typeof window !== 'undefined' ? window.localStorage : undefined, key: 'mancare-cache' });

function Router() {
  return (
    <AppShell>
      <RoutedErrorBoundary>
        <Suspense fallback={null}>
          <Switch>
            <Route path="/" component={TodayPage} />
            <Route path="/plan" component={MenuPage} />
            <Route path="/retete" component={RecipesPage} />
            <Route path="/alimente" component={PantryPage} />
            <Route path="/alimente/:id" component={ProductPage} />
            <Route path="/lista" component={GroceryPage} />
            <Route path="/familie" component={HouseholdPage} />
            <Route path="/setari"><Redirect to="/familie" /></Route>
            <Route component={NotFound} />
          </Switch>
        </Suspense>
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
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 7 * 24 * 3600_000, buster: 'v2' }}>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
              <KitchenProvider>
                <Router />
              </KitchenProvider>
            </WouterRouter>
            <Toaster position="top-center" mobileOffset={{ top: 'calc(8px + env(safe-area-inset-top))' }} offset={{ top: 16 }} toastOptions={{ duration: 5000, classNames: { toast: '!rounded-2xl !border-0 !bg-[hsl(150_14%_14%)] !text-white !shadow-[var(--shadow-lg)] !text-[15px]', actionButton: '!bg-transparent !text-[hsl(140_55%_62%)] !font-semibold !text-[15px]' } }} />
          </TooltipProvider>
      </PersistQueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
