import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import SiteLayout from './site/SiteLayout';
import Home from './site/Home';
import HowItWorks from './site/HowItWorks';
import Tools from './site/Tools';
import ApiReference from './site/ApiReference';
import Setup from './site/Setup';
import About from './site/About';
import NotFound from './site/NotFound';

const AppLayout = lazy(() => import('./app/AppLayout'));
const page = (load) => lazy(load);
const PAGES = {
  search: page(() => import('./app/pages/Search')),
  ask: page(() => import('./app/pages/Ask')),
  query: page(() => import('./app/pages/Query')),
  onboarding: page(() => import('./app/pages/Onboarding')),
  architecture: page(() => import('./app/pages/Architecture')),
  decisions: page(() => import('./app/pages/Decisions')),
  'time-machine': page(() => import('./app/pages/TimeMachine')),
  trends: page(() => import('./app/pages/Trends')),
  security: page(() => import('./app/pages/Security')),
  review: page(() => import('./app/pages/Review')),
  dependencies: page(() => import('./app/pages/Dependencies')),
  diff: page(() => import('./app/pages/Diff')),
  debug: page(() => import('./app/pages/Debug')),
  pair: page(() => import('./app/pages/Pair')),
  tests: page(() => import('./app/pages/Tests')),
  commits: page(() => import('./app/pages/Commits')),
};
const Overview = page(() => import('./app/pages/Overview'));

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="tools" element={<Tools />} />
          <Route path="api" element={<ApiReference />} />
          <Route path="setup" element={<Setup />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="app" element={<AppLayout />}>
          <Route index element={<Overview />} />
          {Object.entries(PAGES).map(([slug, Page]) => <Route key={slug} path={slug} element={<Page />} />)}
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
