import { lazy, useEffect } from 'react';
import type { ComponentType } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import SiteLayout from './components/SiteLayout';
import LandingPage from './components/LandingPage';
import NotFoundPage from './components/NotFoundPage';
import PixelWipe from './components/fx/PixelWipe';
import ScrollToTop from './components/ScrollToTop';

/** Every page is a file of its own, so a phone only waits for the one it opened. */
const PAGES = {
  home: () => import('./components/HomePage'),
  projects: () => import('./components/ProjectsPage'),
  skills: () => import('./components/SkillsPage'),
  certificates: () => import('./components/CertificatesPage'),
  about: () => import('./components/AboutPage'),
  experience: () => import('./components/ExperiencePage'),
  contact: () => import('./components/ContactPage'),
};

/**
 * An update to the site replaces these files, so a tab left open from before
 * asks for ones that are gone. It is then loaded afresh, once.
 */
const page = (load: () => Promise<{ default: ComponentType }>) =>
  lazy(async () => {
    try {
      const loaded = await load();
      sessionStorage.removeItem('refreshed');
      return loaded;
    } catch (error) {
      if (sessionStorage.getItem('refreshed')) throw error;
      sessionStorage.setItem('refreshed', 'yes');
      window.location.reload();
      return new Promise<never>(() => undefined);
    }
  });
const HomePage = page(PAGES.home);
const ProjectsPage = page(PAGES.projects);
const SkillsPage = page(PAGES.skills);
const CertificatesPage = page(PAGES.certificates);
const AboutPage = page(PAGES.about);
const ExperiencePage = page(PAGES.experience);
const ContactPage = page(PAGES.contact);

/** Long enough for the opened page to have finished, in milliseconds. */
const QUIET = 2500;

/**
 * The front page is a scene to play with rather than a gate: the bar at the
 * top of it leads everywhere, so nobody in a hurry has to click through it.
 * It fills the screen exactly, which is why it goes without the footer.
 */
function App() {
  // The other pages follow once things are quiet, so that moving on is instant.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      // One that fails now is asked for again when somebody goes there.
      Object.values(PAGES).forEach((load) => void load().catch(() => undefined));
    }, QUIET);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <BrowserRouter>
      <PixelWipe>
        {(location) => (
          <>
            <ScrollToTop location={location} />
            <Routes location={location}>
              <Route element={<SiteLayout footer={false} />}>
                <Route path="/" element={<LandingPage />} />
              </Route>
              <Route element={<SiteLayout />}>
                <Route path="/home" element={<HomePage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/skills" element={<SkillsPage />} />
                <Route path="/certificates" element={<CertificatesPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/experience" element={<ExperiencePage />} />
                <Route path="/contact" element={<ContactPage />} />
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </>
        )}
      </PixelWipe>
    </BrowserRouter>
  );
}

export default App;
