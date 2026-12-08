# Web

Next.js project for building a web app. Comes with [Wagmi](https://wagmi.sh/), a small built-in wallet connect modal (`src/components/connect-modal.tsx`) and [Tailwind](https://tailwindcss.com/) already configured.

## Local Development

From the parent monorepo directory, install dependencies.

```bash
pnpm install
```

Navigate to the web directory and create a `.env.local` file.

```bash
cd apps/web
cp .env.example .env
```

Start the development server.

```bash
pnpm dev
```
