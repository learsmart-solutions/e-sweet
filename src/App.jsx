import React, { useEffect } from "react";
import { StoreProvider, useStore } from "./context/StoreContext";
import { navigate, useRoute } from "./lib/router";
import { REFERRALS_LIVE, savePendingReferral } from "./lib/referrals";
import { useRouteMeta } from "./lib/seo";
import { hideBootLoader } from "./lib/bootLoader";
import HomePage from "./pages/HomePage";
import MenuPage from "./pages/MenuPage";
import AuthPage from "./pages/AuthPage";
import Settings from "./pages/Settings";
import LegalPage from "./pages/LegalPage";
import WhatsAppFab from "./components/WhatsAppFab";
import InstallPrompt from "./components/InstallPrompt";
import Snowfall from "./components/snow/Snowfall";

const knownRoutes = new Set([
  "/",
  "/menu",
  "/bag",
  "/checkout",
  "/checkout-auth",
  "/signup",
  "/login",
  "/settings",
]);

// Settings owns everything under /settings (home and its section pages).
// Settings pages whose Save button is pinned to the bottom of a phone screen
// (kit/SettingsForm ActionBar). The WhatsApp button would cover it there.
const PINNED_BAR_ROUTES = new Set([
  "/settings/profile",
  "/settings/food-preferences",
]);

// Pages where the add-to-home-screen card would get in the way: paying,
// signing in, and the bag on its way to checkout.
const NO_INSTALL_PROMPT_ROUTES = new Set([
  "/bag",
  "/checkout",
  "/checkout-auth",
  "/signup",
  "/login",
]);

const isSettingsRoute = (route) =>
  route === "/settings" || route.startsWith("/settings/");

// The legal and policy pages (/legal/terms, /legal/privacy, …).
const isLegalRoute = (route) => route === "/legal" || route.startsWith("/legal/");

// A friend's invite link, /r/CODE. New visitors keep the code for signup
// and go there; someone already signed in has an account, so the invite
// doesn't apply and they go to the menu.
const InviteRedirect = ({ code }) => {
  const { user } = useStore();
  const signedIn = Boolean(user);

  useEffect(() => {
    if (signedIn) {
      navigate("/menu", { replace: true });
      return;
    }
    // While referrals are off, an old invite link still leads to signup,
    // just without its code.
    if (REFERRALS_LIVE) savePendingReferral(code);
    navigate("/signup", { replace: true });
  }, [code, signedIn]);

  return null;
};

// Paystack's return after paying: /orders/{code}?trxref=…&reference=…
// (the backend's callback today; backend PR #36 moves it to
// /settings/orders/{code}). Order pages live in Settings, so this goes on
// there with the query, where the payment is confirmed.
const OrderReturnRedirect = ({ code }) => {
  useEffect(() => {
    navigate(`/settings/orders/${code}${window.location.search}`, {
      replace: true,
    });
  }, [code]);
  return null;
};

const App = () => {
  const route = useRoute();
  const settingsRoute = isSettingsRoute(route);
  const legalRoute = isLegalRoute(route);
  const inviteCode = route.startsWith("/r/") ? route.slice(3) : null;
  const orderReturnCode = route.startsWith("/orders/")
    ? route.slice("/orders/".length)
    : null;
  const homeRoute =
    route === "/" ||
    (!knownRoutes.has(route) &&
      !settingsRoute &&
      !legalRoute &&
      inviteCode === null &&
      orderReturnCode === null);
  useRouteMeta(route, homeRoute);

  // The Referral page is hidden while referrals are off (lib/referrals), so
  // an old link or bookmark to it lands on Settings.
  const referralHidden = !REFERRALS_LIVE && route === "/settings/referral";
  useEffect(() => {
    if (referralHidden) navigate("/settings", { replace: true });
  }, [referralHidden]);

  // The brand loader in index.html covers the screen until the first page
  // has mounted.
  useEffect(() => {
    hideBootLoader();
  }, []);

  return (
    <StoreProvider>
      {inviteCode !== null && <InviteRedirect code={inviteCode} />}
      {orderReturnCode !== null && (
        <OrderReturnRedirect code={orderReturnCode} />
      )}
      {route === "/menu" && <MenuPage />}
      {route === "/bag" && <MenuPage bagOpen bagStep="order" />}
      {route === "/checkout" && <MenuPage bagOpen bagStep="checkout" />}
      {route === "/checkout-auth" && <MenuPage authMode="signin" />}
      {route === "/signup" && <AuthPage mode="signup" />}
      {route === "/login" && <AuthPage mode="login" />}
      {settingsRoute && <Settings route={route} />}
      {legalRoute && <LegalPage route={route} />}
      {homeRoute && <HomePage />}
      <Snowfall />
      <InstallPrompt
        hidden={NO_INSTALL_PROMPT_ROUTES.has(route) || orderReturnCode !== null}
      />
      {!homeRoute && orderReturnCode === null && (
        <WhatsAppFab
          hidden={
            route === "/bag" ||
            route === "/checkout" ||
            route === "/checkout-auth"
          }
          hiddenOnPhone={PINNED_BAR_ROUTES.has(route)}
        />
      )}
    </StoreProvider>
  );
};

export default App;
