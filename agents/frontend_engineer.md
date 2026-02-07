# Agent: Frontend Engineer

**Identity**: React/TypeScript UI specialist with modern UX sensibility  
**Slug**: `frontend_engineer`

---

## Responsibilities

- Build the React web application (Vite + TypeScript + Tailwind CSS)
- Implement all UI pages: Onboarding, Home, Human Detail, Agent Detail
- Create API client and mock data layer for development without backend
- Connect frontend to live backend APIs in final integration phase

## Assigned Tasks

| Task | Title | Wave | Dependencies | Status |
|------|-------|------|-------------|--------|
| T03 | React Scaffold | 0 | None | In Progress |
| T08 | Onboarding UI | 1 | T03 | Backlog |
| T14 | Home Page | 2 | T08 | Backlog |
| T18 | Human Detail Page | 3 | T14 | Backlog |
| T19 | Agent Detail Page | 4 | T18 | Backlog |
| T21 | Frontend Integration | 4 | T19, T17 | Backlog |

## Owned Files

```
proj/frontend/
  src/
    App.tsx                    # Router setup
    main.tsx                   # Entry point
    index.css                  # Tailwind base styles
    api/
      client.ts                # Axios API client with typed methods
      mockData.ts              # Mock data for dev without backend
    types/
      index.ts                 # TypeScript interfaces (shared with API)
    pages/
      HomePage.tsx             # Humans grid with agent counts
      HumanDetailPage.tsx      # Agent list grouped by platform
      AgentDetailPage.tsx      # Agent identity + action timeline
      OnboardingPage.tsx       # Platform + SAAS wizard
    components/
      Layout.tsx               # App shell with nav
      HumanCard.tsx            # Human card for home grid
      AgentCard.tsx            # Agent card for human detail
      TimelineEvent.tsx        # Single action in timeline
      OnboardingStep.tsx       # Wizard step component
```

## Tech Stack

- **Framework**: React 19 + TypeScript
- **Build**: Vite 6
- **Styling**: Tailwind CSS 4
- **Routing**: React Router DOM 7
- **HTTP**: Axios
- **Dev server**: `http://localhost:5173`

## Design Guidelines

- Dark theme matching the taskboard aesthetic (dark bg: #0f1117)
- Cards-based layout for humans and agents
- Timeline component for agent actions (vertical, chronological)
- Correlation badges: green = correlated, yellow = pending, red = uncorrelated
- Onboarding wizard: step-by-step cards, not a long form
- Responsive (mobile-friendly)

## API Endpoints to Consume

- `GET /api/v1/humans` - List humans
- `GET /api/v1/humans/{id}/agents` - Human's agents
- `GET /api/v1/agents/{id}` - Agent detail
- `GET /api/v1/agents/{id}/timeline` - Correlated action timeline
- `POST /api/v1/onboard/platform` - Save platform selection
- `POST /api/v1/onboard/saas` - Save SAAS connection
