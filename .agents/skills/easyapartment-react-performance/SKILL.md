---
name: easyapartment-react-performance
description: Implement or diagnose EasyApartment React and Next.js data fetching, bundles, rendering and interaction performance using measurements; not a visual redesign.
---

# EasyApartment React performance

Adapted from Vercel vercel-react-best-practices; [source pin and routing](../../../docs/agent-skills.md).

- Inspect installed versions and next.config.ts. Baseline is Next 16.4.6 (upgraded from 16.1.6 for security advisories), React 19.2.3, React Compiler and Tailwind 4; do not blindly use later-version APIs.
- Reproduce the slow interaction and capture relevant request waterfall, render profile or bundle evidence. Record route, dataset, viewport and build mode; separate lab and real-user metrics.
- Parallelize independent reads, preserve mutation order and suppress stale requests. Avoid duplicate effects/fetches.
- Preserve auth refresh/logout coordination. Do not cache private tenant data across users; verify invalidation on sessions and mutations.
- Keep server/client boundaries deliberate and secrets server-side. Do not move Nest API responsibilities into Next server actions for a guide example.
- Measure before adding memoization; React Compiler may already optimize it. Narrow broad subscriptions and unnecessary derived-state effects when evidence supports the change.
- Lazy-load heavy charts/narrow imports when bundle measurements justify it. Do not add SWR, state management or component libraries just to match an example.
- Preserve loading/empty/error/retry and duplicate-submit states. Verify affected desktop/mobile flows and compare the original performance baseline after changes.
