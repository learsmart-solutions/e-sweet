import React, { useState } from "react";
import Hero from "../components/Hero";
import SiteNav from "../components/SiteNav";
import LandingPage from "../components/LandingPage";
import WhatsAppFab from "../components/WhatsAppFab";
import { useHeroChrome } from "../components/landing/animations/hooks";
import { shouldPlayIntro } from "../components/intro/introPolicy";

const HomePage = () => {
  // Decided once per visit, so the hero and the rest of the page agree.
  const [playIntro] = useState(shouldPlayIntro);
  // Nav and WhatsApp button wait for the hero intro to finish.
  const { showChrome, onNavChange } = useHeroChrome();

  return (
    <main className="bg-cream">
      <SiteNav visible={showChrome} />
      <Hero playIntro={playIntro} onNavChange={onNavChange} />
      {/* While the intro plays, the sections below can't be scrolled to, and
          their ~1 MB of images would compete with the intro video on mobile
          data (it then missed its download budget and was skipped). So they
          are only built once the intro is done; without an intro, at once. */}
      {(!playIntro || showChrome) && <LandingPage />}
      {showChrome && <WhatsAppFab />}
    </main>
  );
};

export default HomePage;
