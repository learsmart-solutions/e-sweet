import React, { useCallback, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { useStore } from "../context/StoreContext";
import { formatPhone } from "../lib/validation";
import ActiveOrderCard from "../components/settings/ActiveOrderCard";
import SettingsDesktopNav from "../components/settings/SettingsDesktopNav";
import SettingsSidebar from "../components/settings/SettingsSidebar";
import SignedOutPrompt from "../components/settings/SignedOutPrompt";
import SignOutDialog from "../components/settings/SignOutDialog";
import ProfilePage from "../components/settings/account/ProfilePage";
import Referral from "../components/settings/Referral";
import Notifications from "../components/settings/Notifications";
import FoodPreferencesPage from "../components/settings/account/FoodPreferencesPage";
import HelpPage from "../components/settings/account/HelpPage";
import SavedAddresses, {
  AddressModal,
  DeleteAddressDialog,
  PlusIcon,
} from "../components/settings/SavedAddresses";
import Toast from "../components/settings/Toast";
import useMediaQuery from "../hooks/useMediaQuery";
import OrderHistory from "../components/settings/orders/OrderHistory";
import MobileOrderDetail from "../components/settings/orders/MobileOrderDetail";
import ReportOrderDialog from "../components/settings/orders/ReportOrderDialog";
import ReorderDialog from "../components/settings/orders/ReorderDialog";
import TrackOrderDialog from "../components/settings/orders/TrackOrderDialog";
import PaymentReturn from "../components/settings/orders/PaymentReturn";
import useOrderHistory, {
  ORDERS_PATH,
  orderPath,
} from "../components/settings/orders/useOrderHistory";
import useOrdersRequest, {
  useOrderDetails,
} from "../components/settings/orders/useOrdersRequest";
import { isPaystackReturn } from "../lib/orders";
import { useMenu } from "../lib/menu";
import { getActiveOrderCard } from "../components/settings/orders/orderUtils";
import { DESKTOP_QUERY } from "../components/settings/settingsStyles";
import useAddressesRequest from "../components/settings/useAddressesRequest";
import {
  BottomSignOutButton,
  LegalInfo,
  PhoneTopBar,
  ProfileSummary,
  SettingsGroup,
  SignOutButton,
} from "../components/settings/SettingsParts";
import {
  SETTINGS_PATH,
  settingsGroups,
  settingsItems,
} from "../components/settings/sections";

// Section pages (Profile, Saved addresses, …) are being built separately.
// Until one lands, its route shows this panel inside the Settings shell.
const ComingSoon = ({ label }) => (
  <div className="w-full rounded-[20px] bg-cream-light p-6 text-[14px] leading-5 text-muted">
    {label} is coming soon.
  </div>
);

// Section pages that are built, by section key.
const sectionPages = {
  profile: ProfilePage,
  addresses: SavedAddresses,
  referral: Referral,
  orders: OrderHistory,
  notifications: Notifications,
  "food-preferences": FoodPreferencesPage,
  help: HelpPage,
};

// /settings/orders/ES-1042 is Order history with that order open. Returns
// the section's own route and the order code (null when there is none).
// A malformed code (e.g. /settings/orders/%E0%A4%A) can't be decoded; it's
// treated as no order selected instead of crashing the page.
const parseRoute = (route) => {
  if (route.startsWith(`${ORDERS_PATH}/`)) {
    let code = null;
    try {
      code = decodeURIComponent(route.slice(ORDERS_PATH.length + 1)) || null;
    } catch {
      code = null;
    }
    return { sectionRoute: ORDERS_PATH, orderCode: code };
  }
  return { sectionRoute: route, orderCode: null };
};

const OFFLINE_SAVE_MESSAGE =
  "You're offline, so that wasn't saved. Try again when you're back online.";

// Settings renders a phone tree and a desktop tree and hides one with CSS.
// Only the visible copy mounts a section page, so a page never runs twice
// (one request, one toast) and nothing can open inside the hidden tree.
// `pageProps[section.key]` is passed through to that page.
const SectionBody = ({ section, layout, pageProps = {} }) => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const Page = sectionPages[section.key];
  if (!Page) return <ComingSoon label={section.label} />;
  if (isDesktop !== (layout === "desktop")) return null;
  return <Page layout={layout} {...pageProps[section.key]} />;
};

const Settings = ({ route = SETTINGS_PATH }) => {
  const {
    user,
    logout,
    addresses = [],
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
    ordersVersion,
    refreshOrders,
    reorderItems,
    notifications,
    updateNotification,
  } = useStore();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [justSignedOut, setJustSignedOut] = useState(false);
  const [addressModal, setAddressModal] = useState({
    open: false,
    mode: "add",
    address: null,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const { sectionRoute, orderCode } = parseRoute(route);
  const section = settingsItems.find((item) => item.to === sectionRoute);
  const isHome = !section;
  const isOrders = sectionRoute === ORDERS_PATH;
  const isAddresses = route === `${SETTINGS_PATH}/addresses`;
  const title = section?.label ?? "Settings";
  const phone = user ? formatPhone(user.phone) : "";
  const addressesRequest = useAddressesRequest(
    user?.email,
    Boolean(user) && isAddresses,
  );
  const { online } = addressesRequest;

  // Stable so the dialog's focus and key handlers are not re-attached on
  // every render.
  const openConfirm = useCallback(() => setConfirmOpen(true), []);
  const closeConfirm = useCallback(() => setConfirmOpen(false), []);

  const showToast = useCallback(
    (message, tone = "info", action = null) =>
      setToast({ message, tone, action, id: Date.now() }),
    [],
  );
  const clearToast = useCallback(() => setToast(null), []);

  // One orders request feeds both Order history and the active-order card
  // on Settings home, so both render what the request returned.
  const ordersRequest = useOrdersRequest(user, {
    enabled: Boolean(user) && (isHome || isOrders),
    version: ordersVersion,
  });
  const { orders, loadDetail } = ordersRequest;
  const orderHistory = useOrderHistory({
    orders,
    orderCode,
    reorderItems,
    loadDetail,
    showToast,
    customerName: user?.name || "",
  });
  // Today's menu, for order thumbnails and reorder (lib/menu shares one
  // copy with the menu page).
  useMenu();

  // Back from Paystack (/settings/orders/{code}?reference=…): confirm the
  // payment over the order. Closing it drops the parameters from the URL,
  // so a reload doesn't ask again.
  const [paymentReturnCode, setPaymentReturnCode] = useState(() =>
    orderCode && isPaystackReturn(window.location.search) ? orderCode : null,
  );
  const closePaymentReturn = useCallback(() => {
    setPaymentReturnCode(null);
    if (orderCode) {
      window.history.replaceState(window.history.state, "", orderPath(orderCode));
    }
  }, [orderCode]);
  // Paid (or closed): the list and the order are fetched again.
  const paymentSettled = useCallback(() => {
    refreshOrders();
    if (paymentReturnCode) loadDetail(paymentReturnCode);
  }, [refreshOrders, paymentReturnCode, loadDetail]);

  // The order open in details (or the URL) and the one in the tracker are
  // loaded in full and asked for again every 25 s while still in progress.
  useOrderDetails({
    codes: [
      orderCode,
      orderHistory.selectedOrder?.id,
      orderHistory.trackingId,
      paymentReturnCode,
    ],
    orders,
    loadDetail,
    enabled: Boolean(user) && (isHome || isOrders),
  });
  // An order link that isn't this customer's (or doesn't exist).
  const orderNotFound =
    Boolean(orderCode) &&
    ordersRequest.loaded &&
    ordersRequest.missing.has(orderCode);

  const openAddAddress = useCallback(
    () => setAddressModal({ open: true, mode: "add", address: null }),
    [],
  );
  const openEditAddress = useCallback(
    (address) => setAddressModal({ open: true, mode: "edit", address }),
    [],
  );
  const closeAddressModal = useCallback(
    () => setAddressModal((prev) => ({ ...prev, open: false })),
    [],
  );
  const requestDeleteAddress = useCallback(
    (address) => setDeleteTarget(address),
    [],
  );
  const cancelDeleteAddress = useCallback(() => setDeleteTarget(null), []);

  // Nothing can reach the server while offline: the handlers below say so
  // and leave the form or dialog open (nothing typed is lost) instead of
  // looking saved.
  const saveAddress = useCallback(
    (data) => {
      if (!online) {
        showToast(OFFLINE_SAVE_MESSAGE);
        return;
      }
      if (addressModal.mode === "edit" && addressModal.address?.id) {
        updateAddress(addressModal.address.id, data);
      } else {
        addAddress(data);
      }
      closeAddressModal();
      showToast("Address saved");
    },
    [
      online,
      addressModal,
      addAddress,
      updateAddress,
      closeAddressModal,
      showToast,
    ],
  );

  const confirmDeleteAddress = useCallback(
    (id) => {
      if (!online) {
        showToast(OFFLINE_SAVE_MESSAGE);
        return;
      }
      deleteAddress(id);
      setDeleteTarget(null);
      setAddressModal((prev) => ({ ...prev, open: false }));
      showToast("Address deleted");
    },
    [online, deleteAddress, showToast],
  );

  const makeDefaultAddress = useCallback(
    (id) => {
      if (!online) {
        showToast(OFFLINE_SAVE_MESSAGE);
        return;
      }
      setDefaultAddress(id);
      showToast("Default address updated");
    },
    [online, setDefaultAddress, showToast],
  );

  // Signing out leaves the visitor on this page, which then shows the
  // signed-out prompt (the flow drawn in Figma). The bag is kept.
  const signOut = () => {
    setConfirmOpen(false);
    setJustSignedOut(true);
    logout();
  };

  const activeOrderCard = getActiveOrderCard(orderHistory.activeOrder);

  const historyProps = {
    orders,
    loading: ordersRequest.loading,
    offline: ordersRequest.offline,
    stale: ordersRequest.stale,
    onRetry: ordersRequest.retry,
    activeOrder: orderHistory.activeOrder,
    pastOrders: orderHistory.pastOrders,
    selectedOrder: orderHistory.selectedOrder,
    detailProps: orderHistory.detailProps,
    onSelect: orderHistory.handleSelect,
    onTrack: orderHistory.handleTrack,
    onReorder: orderHistory.handleReorder,
    notFoundCode: orderNotFound ? orderCode : null,
  };

  // Props for section pages that need state owned here. Saved addresses
  // keep their form, delete dialog and toast in this component, rendered
  // once outside both layouts.
  const pageProps = {
    profile: { showToast },
    addresses: {
      addresses,
      loading: addressesRequest.loading,
      offline: addressesRequest.offline,
      stale: addressesRequest.stale,
      onRetry: addressesRequest.retry,
      onAdd: openAddAddress,
      onEdit: openEditAddress,
      onDelete: requestDeleteAddress,
      onSetDefault: makeDefaultAddress,
    },
    orders: historyProps,
    notifications: {
      user,
      notifications,
      onUpdateNotification: updateNotification,
      showToast,
    },
    "food-preferences": { user, showToast },
    help: { user, showToast },
  };

  const displayGroups = useMemo(() => {
    if (!notifications) return settingsGroups;
    const updateLabel =
      notifications.whatsapp && notifications.sms
        ? "Order updates on"
        : notifications.whatsapp
          ? "WhatsApp on"
          : notifications.sms
            ? "SMS on"
            : "Order updates off";
    const promoLabel = notifications.promotions ? "promos on" : "promos off";
    const notifDesc = `${updateLabel} · ${promoLabel}`;

    return settingsGroups.map((group) => ({
      ...group,
      items: group.items.map((item) =>
        item.key === "notifications"
          ? { ...item, description: notifDesc }
          : item,
      ),
    }));
  }, [notifications]);

  const homeTop = user && (
    <>
      <ProfileSummary
        name={user.name}
        phone={phone}
        editTo={`${SETTINGS_PATH}/profile`}
      />
      {activeOrderCard && (
        <ActiveOrderCard
          order={activeOrderCard}
          onTrack={orderHistory.handleTrack}
        />
      )}
    </>
  );

  return (
    <div className="min-h-svh bg-cream">
      {/* Phone and tablet */}
      <div className="mx-auto w-full max-w-[520px] lg:hidden">
        <PhoneTopBar
          title={user ? title : "Settings"}
          backTo={isHome || !user ? "/menu" : SETTINGS_PATH}
          onSignOut={user && isHome ? openConfirm : undefined}
        />
        <main
          className={`flex flex-col px-4 ${user ? "gap-5 pb-24 pt-2" : "py-6"}`}
        >
          {!user ? (
            <SignedOutPrompt focusOnMount={justSignedOut} />
          ) : isHome ? (
            <>
              {homeTop}
              {displayGroups.map((group) => (
                <SettingsGroup key={group.title} {...group} />
              ))}
              <LegalInfo />
              <BottomSignOutButton onClick={openConfirm} />
            </>
          ) : (
            <SectionBody
              section={section}
              layout="phone"
              pageProps={pageProps}
            />
          )}
        </main>
      </div>

      {/* Desktop */}
      <div className="mx-auto hidden w-full max-w-[1440px] flex-col px-8 pb-10 pt-5 lg:flex xl:px-[130px]">
        <SettingsDesktopNav />
        {!user ? (
          <main className="mt-[60px] flex justify-center">
            <SignedOutPrompt focusOnMount={justSignedOut} />
          </main>
        ) : (
          <div className="mt-7 flex items-start gap-8">
            <SettingsSidebar
              user={user}
              phone={phone}
              activeKey={section?.key}
            />
            <main className="flex min-w-0 flex-1 flex-col gap-5">
              <header className="flex items-center gap-3">
                <h1 className="min-w-0 flex-1 font-display text-[36px] font-extrabold tracking-[-0.03em] text-ink">
                  {title}
                </h1>
                {isAddresses &&
                  addressesRequest.loaded &&
                  addresses.length > 0 && (
                  <button
                    type="button"
                    onClick={openAddAddress}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-[14px] font-bold text-cream transition-transform hover:-translate-y-0.5 active:translate-y-0"
                  >
                    <PlusIcon size={16} />
                    Add address
                  </button>
                )}
                <SignOutButton onClick={openConfirm} size="lg" />
              </header>
              {isHome ? (
                homeTop
              ) : (
                <SectionBody
                  section={section}
                  layout="desktop"
                  pageProps={pageProps}
                />
              )}
            </main>
          </div>
        )}
      </div>

      <AddressModal
        open={addressModal.open}
        mode={addressModal.mode}
        initialData={addressModal.address}
        onClose={closeAddressModal}
        onSave={saveAddress}
        onDeleteRequest={requestDeleteAddress}
      />
      <DeleteAddressDialog
        open={Boolean(deleteTarget)}
        address={deleteTarget}
        addresses={addresses}
        onCancel={cancelDeleteAddress}
        onConfirm={confirmDeleteAddress}
      />
      <Toast toast={toast} onDone={clearToast} />

      <MobileOrderDetail
        open={orderHistory.mobileDetailOpen}
        order={orderHistory.selectedOrder}
        onClose={orderHistory.closeMobileDetail}
        detailProps={orderHistory.detailProps}
      />
      <ReportOrderDialog
        open={Boolean(orderHistory.reportOrder)}
        order={orderHistory.reportOrder}
        onClose={orderHistory.closeReport}
        onSent={orderHistory.handleReportSent}
      />
      <TrackOrderDialog
        open={Boolean(orderHistory.trackingOrder)}
        order={orderHistory.trackingOrder}
        onClose={orderHistory.closeTracking}
      />
      <AnimatePresence>
        {user && paymentReturnCode && (
          <PaymentReturn
            key={paymentReturnCode}
            code={paymentReturnCode}
            onClose={closePaymentReturn}
            onSettled={paymentSettled}
          />
        )}
      </AnimatePresence>
      <ReorderDialog
        open={Boolean(orderHistory.reorderOrder)}
        order={orderHistory.reorderOrder}
        onClose={orderHistory.closeReorder}
        onGoToBag={orderHistory.handleGoToBag}
        onBrowseMenu={orderHistory.handleBrowseMenu}
      />

      <SignOutDialog
        open={confirmOpen && Boolean(user)}
        email={user?.email}
        onCancel={closeConfirm}
        onConfirm={signOut}
      />
    </div>
  );
};

export default Settings;
