import React from "react";
import Hero from "../components/Hero";
import SiteNav from "../components/SiteNav";
import LandingPage from "../components/LandingPage";
import WhatsAppFab from "../components/WhatsAppFab";
import { useHeroChrome } from "../components/landing/animations/hooks";

const HomePage = () => {
  // Nav and WhatsApp button wait for the hero to finish playing.
  const { showChrome, onNavChange } = useHeroChrome();

  return (
    <main className="bg-cream">
      <SiteNav visible={showChrome} />
      <Hero onNavChange={onNavChange} />
      <LandingPage />
      {showChrome && <WhatsAppFab />}
    </main>
  );
};

export default HomePage;
