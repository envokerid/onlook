import { STARTER_BACKSTOP_JS, STARTER_PORT_GUARD_JS, STARTER_SERVER_FILE } from '../scaffold.js';
import type { ManagerChoice, StarterAdapter } from '../adapter.js';

// Exact pins the user's project inherits, proven as a set: bump together, with `react.pty.ts` run.
export const REACT_PINS = {
  '@radix-ui/react-slot': '1.5.3',
  '@tailwindcss/vite': '4.3.5',
  '@tanstack/react-router': '1.170.32',
  '@tanstack/router-plugin': '1.168.35',
  '@types/react': '19.2.18',
  '@types/react-dom': '19.2.5',
  '@vitejs/plugin-react': '6.1.0',
  'class-variance-authority': '0.7.1',
  clsx: '2.1.1',
  react: '19.2.8',
  'react-dom': '19.2.8',
  'tailwind-merge': '3.7.3',
  tailwindcss: '4.3.5',
  'tw-animate-css': '1.5.0',
  typescript: '5.9.3',
  vite: '8.2.2',
} as const;

function packageJson(manager: ManagerChoice | undefined): string {
  const pick = (names: readonly (keyof typeof REACT_PINS)[]): Record<string, string> =>
    Object.fromEntries(names.map((name) => [name, REACT_PINS[name]]));
  const manifest: Record<string, unknown> = {
    name: 'new-project',
    private: true,
    type: 'module',
    // Only the versioned form: a corepack pnpm/yarn shim refuses a bare name.
    ...(manager?.version !== undefined ? { packageManager: `${manager.name}@${manager.version}` } : {}),
    scripts: { dev: 'vite' },
    dependencies: pick([
      '@radix-ui/react-slot',
      '@tanstack/react-router',
      'class-variance-authority',
      'clsx',
      'react',
      'react-dom',
      'tailwind-merge',
    ]),
    devDependencies: pick([
      '@tailwindcss/vite',
      '@tanstack/router-plugin',
      '@types/react',
      '@types/react-dom',
      '@vitejs/plugin-react',
      'tailwindcss',
      'tw-animate-css',
      'typescript',
      'vite',
    ]),
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

const GITIGNORE = 'node_modules\ndist\n';

const TSCONFIG_JSON = `{
  "compilerOptions": {
    "target": "ES2022",
    "lib": [
      "ES2022",
      "DOM",
      "DOM.Iterable"
    ],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "paths": {
      "@/*": [
        "./src/*"
      ]
    }
  },
  "include": [
    "src",
    "vite.config.ts"
  ]
}
`;

const VITE_CONFIG_TS = `import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
export default defineConfig({
  plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: { alias: { '@': '/src' } },
});
`;

const COMPONENTS_JSON = `{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/styles.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "iconLibrary": "lucide",
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  }
}
`;

const UTILS_TS = `import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
`;

const BUTTON_TSX = `import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90',
        destructive: 'bg-destructive text-white shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40',
        outline: 'border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50',
        secondary: 'bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2 has-[>svg]:px-3',
        sm: 'h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5',
        lg: 'h-10 rounded-md px-6 has-[>svg]:px-4',
        icon: 'size-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
`;

const INDEX_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>New project</title></head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>
`;

const MAIN_TSX = `import { createRouter, RouterProvider } from '@tanstack/react-router';
import { createRoot } from 'react-dom/client';
import { routeTree } from './routeTree.gen';
import './styles.css';
const router = createRouter({ routeTree });
declare module '@tanstack/react-router' { interface Register { router: typeof router } }
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);
`;

const ROOT_ROUTE_TSX = `import { createRootRoute, Outlet } from '@tanstack/react-router';
export const Route = createRootRoute({ component: () => <Outlet /> });
`;

const INDEX_ROUTE_TSX = `import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/')({ component: Index });
function Index() {
  return (
    <main className="grid min-h-screen place-items-center">
      <p className="text-center text-muted-foreground">This is a blank page.<br />Use the chat to start designing the page.</p>
    </main>
  );
}
`;

const PREVIEW_ROUTE_TSX = `/// <reference types="vite/client" />
import { createFileRoute } from '@tanstack/react-router';
import type { ComponentType, ReactNode } from 'react';

const previews = import.meta.glob<{ default: ComponentType }>('../components/ui/*.preview.tsx', { eager: true });
const sources = import.meta.glob<Record<string, unknown>>(['../components/ui/*.tsx', '!../components/ui/*.preview.tsx'], { eager: true });

export const Route = createFileRoute('/preview/$name')({ component: Preview });

function exportName(file: string): string {
  return file.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');
}

function Preview() {
  const { name } = Route.useParams();
  const Example = previews[\`../components/ui/\${name}.preview.tsx\`]?.default;
  const Component = sources[\`../components/ui/\${name}.tsx\`]?.[exportName(name)] as ComponentType<{ children?: ReactNode }> | undefined;
  return (
    <main className="flex min-h-screen flex-wrap items-center justify-center gap-4 p-8">
      {Example ? <Example /> : Component ? <Component>{exportName(name)}</Component> : <p className="text-muted-foreground">src/components/ui/{name}.tsx not found</p>}
    </main>
  );
}
`;

const BUTTON_PREVIEW_TSX = `import { Button } from './button';

export default function ButtonPreview() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Button</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Destructive</Button>
      <Button variant="link">Link</Button>
      <Button size="sm">Small</Button>
      <Button size="lg">Large</Button>
    </div>
  );
}
`;

// Generated, and shipped in the init commit: a reopen renders before the plugin's first regeneration.
const ROUTE_TREE_GEN_TS = `/* eslint-disable */

// @ts-nocheck

// noinspection JSUnusedGlobalSymbols

// This file was automatically generated by TanStack Router.
// You should NOT make any changes in this file as it will be overwritten.
// Additionally, you should also exclude this file from your linter and/or formatter to prevent it from being checked or modified.

import { Route as rootRouteImport } from './routes/__root'
import { Route as IndexRouteImport } from './routes/index'
import { Route as PreviewNameRouteImport } from './routes/preview.$name'

const IndexRoute = IndexRouteImport.update({
  id: '/',
  path: '/',
  getParentRoute: () => rootRouteImport,
} as any)
const PreviewNameRoute = PreviewNameRouteImport.update({
  id: '/preview/$name',
  path: '/preview/$name',
  getParentRoute: () => rootRouteImport,
} as any)

export interface FileRoutesByFullPath {
  '/': typeof IndexRoute
  '/preview/$name': typeof PreviewNameRoute
}
export interface FileRoutesByTo {
  '/': typeof IndexRoute
  '/preview/$name': typeof PreviewNameRoute
}
export interface FileRoutesById {
  __root__: typeof rootRouteImport
  '/': typeof IndexRoute
  '/preview/$name': typeof PreviewNameRoute
}
export interface FileRouteTypes {
  fileRoutesByFullPath: FileRoutesByFullPath
  fullPaths: '/' | '/preview/$name'
  fileRoutesByTo: FileRoutesByTo
  to: '/' | '/preview/$name'
  id: '__root__' | '/' | '/preview/$name'
  fileRoutesById: FileRoutesById
}
export interface RootRouteChildren {
  IndexRoute: typeof IndexRoute
  PreviewNameRoute: typeof PreviewNameRoute
}

declare module '@tanstack/react-router' {
  interface FileRoutesByPath {
    '/': {
      id: '/'
      path: '/'
      fullPath: '/'
      preLoaderRoute: typeof IndexRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/preview/$name': {
      id: '/preview/$name'
      path: '/preview/$name'
      fullPath: '/preview/$name'
      preLoaderRoute: typeof PreviewNameRouteImport
      parentRoute: typeof rootRouteImport
    }
  }
}

const rootRouteChildren: RootRouteChildren = {
  IndexRoute: IndexRoute,
  PreviewNameRoute: PreviewNameRoute,
}
export const routeTree = rootRouteImport
  ._addFileChildren(rootRouteChildren)
  ._addFileTypes<FileRouteTypes>()
`;

const STYLES_CSS = `@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.97 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);
  --accent: oklch(0.97 0 0);
  --accent-foreground: oklch(0.205 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.922 0 0);
  --input: oklch(0.922 0 0);
  --ring: oklch(0.708 0 0);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.269 0 0);
  --muted-foreground: oklch(0.708 0 0);
  --accent: oklch(0.269 0 0);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: oklch(0.556 0 0);
}

@theme inline {
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
  }
}
`;

// No backticks below (template literal); Vite's `allowedHosts` default is the foreign-Host guard here.
const SERVER_MJS = `import { createServer } from 'vite';
${STARTER_PORT_GUARD_JS}
const server = await createServer({ server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'silent' });
await server.listen();
console.log('starter ready http://127.0.0.1:' + PORT);
${STARTER_BACKSTOP_JS}
`;

export function reactFiles(manager?: ManagerChoice): Readonly<Record<string, string>> {
  return {
    'package.json': packageJson(manager),
    '.gitignore': GITIGNORE,
    'tsconfig.json': TSCONFIG_JSON,
    'vite.config.ts': VITE_CONFIG_TS,
    'components.json': COMPONENTS_JSON,
    'index.html': INDEX_HTML,
    'src/main.tsx': MAIN_TSX,
    'src/routes/__root.tsx': ROOT_ROUTE_TSX,
    'src/routes/index.tsx': INDEX_ROUTE_TSX,
    'src/routes/preview.$name.tsx': PREVIEW_ROUTE_TSX,
    'src/routeTree.gen.ts': ROUTE_TREE_GEN_TS,
    'src/styles.css': STYLES_CSS,
    'src/lib/utils.ts': UTILS_TS,
    'src/components/ui/button.tsx': BUTTON_TSX,
    'src/components/ui/button.preview.tsx': BUTTON_PREVIEW_TSX,
    [STARTER_SERVER_FILE]: SERVER_MJS,
  };
}

export const REACT_MARKERS = ['src/routes', 'src/routeTree.gen.ts'] as const;

export const REACT_ADAPTER: StarterAdapter = {
  id: 'react',
  install: true,
  files: reactFiles,
  briefing: (port) =>
    `When this project was opened, Onlook started its Vite dev server for it on port ` +
    `${String(port)} through \`server.mjs\`, which Onlook owns. The project is Vite + React + ` +
    'TypeScript with TanStack Router file-based routes: a page is a file under `src/routes/` ' +
    'and its URL is the filename (`src/routes/pricing.tsx` is `/pricing`), so a variant of a ' +
    'page is a new file and a frame pointed at its URL — never a toggle inside one component. ' +
    '`src/routeTree.gen.ts` is generated; do not edit it. Styling is Tailwind with the theme ' +
    'variables in `src/styles.css`, and its reusable components are shadcn/ui components. ' +
    'Everything else is yours to edit ' +
    'freely. Only ' +
    'if you replace the toolchain — a different framework, a different dev server — start ' +
    'your own on another port and report it with `server_running`; Onlook retires its server ' +
    `when it hears from you. Port ${String(port)} is taken until then.`,
};
