// Minimal stand-in for Express' Router, enough for Pantrywise's route files.
type Handler = (req: any, res: any, next: (err?: unknown) => void) => unknown;
export type IRouter = ReturnType<typeof Router>;
export type Route = { method: string; path: string; re: RegExp; keys: string[]; handler: Handler };
const compile = (path: string) => {
  const keys: string[] = [];
  const re = new RegExp("^" + path.replace(/:([A-Za-z_]+)/g, (_m, k) => { keys.push(k); return "([^/]+)"; }) + "/?$");
  return { re, keys };
};
export function Router() {
  const routes: Route[] = [];
  const add = (method: string) => (path: string, handler: Handler) => { routes.push({ method, path, handler, ...compile(path) }); };
  return {
    routes,
    get: add("GET"), post: add("POST"), patch: add("PATCH"), put: add("PUT"), delete: add("DELETE"),
    use(other: { routes: Route[] }) { routes.push(...other.routes); },
  };
}
export default { Router };
