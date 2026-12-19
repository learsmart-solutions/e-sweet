// The legal and policy pages (pages/LegalPage.jsx), from "e'sweet Website
// Legal & Policy Pages" (2 Dec 2026, corrected 10 Dec 2026). The wording
// is the document's; change it there first, then here.
//
// A page: { slug, title, navLabel, description, updated, intro?, blocks }.
// Blocks: { h } a heading, { p } a paragraph, { ul: [] } a list,
// { table: { head: [], rows: [[]] } }. Text can hold **bold** and
// [links](/legal/privacy). The support email and the phone number are
// linked wherever they appear.

export const LEGAL_UPDATED = "December 10, 2026";

export const LEGAL_COMPANY = "ESWEET MEAL HUB LTD";
export const LEGAL_EMAIL = "support@e-sweet.ng";
export const LEGAL_PHONE = "+234 706 277 9851";

const terms = {
  slug: "terms",
  title: "Terms of Use",
  navLabel: "Terms of Use",
  description: "The terms that apply to e-sweet.ng and every order you place with e'sweet.",
  intro: [
    `Welcome to e'sweet. These Terms of Use ("Terms") apply to e-sweet.ng and our online ordering pages (together, the "Platform"), and to every order you place with us online, by WhatsApp, by phone or at our serving window. The Platform is owned and operated by ESWEET MEAL HUB LTD, trading as e'sweet, of 20A Idiroko Road, Sango Ota, Ogun State ("e'sweet", "we", "us", "our").`,
    `Please read these Terms before you order. By using the Platform or placing an order, you agree to them. If you don't agree, please don't use the Platform. Questions? WhatsApp or call +234 706 277 9851, or email support@e-sweet.ng.`,
  ],
  blocks: [
    { h: "1. Who we are and what we do" },
    { p: `1.1. e'sweet is a quick-service container kitchen at 20A Idiroko Road, Sango Ota, Ogun State. We cook and sell our own meals, snacks and drinks.` },
    { p: `1.2. You can order online for pickup at our window or for delivery within 9 km of our kitchen, or order in person at the window. We also take scheduled orders and catering orders (see our [Catering, Promotions and Referral Terms](/legal/promotions)).` },
    { p: `1.3. Unlike a marketplace, e'sweet prepares every item itself. We are responsible for the food we sell, subject to these Terms and Nigerian law.` },

    { h: "2. Your account" },
    { p: `2.1. You can browse the menu and fill your bag without an account. To order online you need an account. You sign up with your email or with Google, confirm your email with a code, and add your name and a phone number, which we confirm once by SMS. For delivery you also give an address.` },
    { p: `2.2. By creating an account you confirm that you are 18 or older, or that you have a parent's or guardian's permission to use the Platform and pay.` },
    { p: `2.3. Keep your login details private. If you sign in with Google, keep your Google account secure too. You are responsible for orders placed through your account. If you think someone else has used it, tell us straight away.` },
    { p: `2.4. Give accurate details. We are not responsible for failed or late deliveries caused by a wrong address or an unreachable phone number.` },
    { p: `2.5. You must not use the Platform for anything unlawful or fraudulent, place fake or prank orders, abuse our staff or riders, misuse promo or referral codes, open more than one account, or try to copy, hack or disrupt the Platform. We may suspend or close accounts that do.` },
    { p: `2.6. You can delete your account at any time in Settings → Profile → Delete account. Our [Privacy Policy](/legal/privacy) explains what happens to your data.` },
    { p: `2.7. We work to keep the Platform running, but we don't guarantee it will always be available or error-free.` },
    { p: `2.8. By creating an account you agree to these Terms and our [Privacy Policy](/legal/privacy).` },

    { h: "3. Menu, prices and availability" },
    { p: `3.1. Prices are in Naira (₦) and include any applicable taxes. The total is shown at checkout before you pay. It includes a take-away pack fee for each food item (currently ₦400 per food item; drinks don't need one), any delivery fee and any discount. The amount shown at checkout is the one that applies.` },
    { p: `3.2. Food photos are for illustration. Portions, garnish and packaging may look slightly different.` },
    { p: `3.3. Items can sell out. If something you ordered is unavailable, we will contact you to offer a swap or a refund for that item.` },
    { p: `3.4. If a price on the Platform is clearly wrong (for example, a typing error), we may cancel the order and refund you in full, even after you have paid.` },
    { p: `3.5. We may change the menu, prices, fees and opening hours at any time. Changes don't affect orders already confirmed.` },

    { h: "4. Placing and confirming an order" },
    { p: `4.1. Your order is confirmed when payment is received. You'll get an order code and can follow your order in Order history: Received, Cooking, then On the way and Delivered for delivery orders.` },
    { p: `4.2. We may cancel an order, with a full refund, if an item is unavailable, the address is more than 9 km from our kitchen, we suspect fraud, or we cannot fulfil it for reasons beyond our control.` },
    { p: `4.3. Special requests (less pepper, no onions) go in the kitchen note. We will try to follow them but cannot guarantee every request. To order for later, choose a time at checkout. For allergies, read our [Allergen and Food Safety Notice](/legal/allergens) before ordering.` },

    { h: "5. Payment" },
    { p: `5.1. Orders on our website are paid online at checkout by card, bank transfer or USSD through Paystack. Pay on delivery isn't available. At our serving window you can also pay by cash, transfer or POS.` },
    { p: `5.2. We do not see or store your card details. They are handled by Paystack under its own terms and security standards.` },
    { p: `5.3. If a payment fails or is reversed, the order is not confirmed. If you are charged but receive no confirmation, contact us with your payment reference and we will investigate.` },

    { h: "6. Pickup and delivery" },
    { p: `6.1. Most orders are ready in about 15 minutes; at peak times allow 20–30 minutes. Times are estimates, not guarantees.` },
    { p: `6.2. We deliver within 9 km of our kitchen at 20A Idiroko Road, Sango Ota. Pickup and delivery are covered in our [Delivery and Pickup Policy](/legal/delivery), which forms part of these Terms.` },

    { h: "7. Cancellations and refunds" },
    { p: `Cancellations, refunds and complaints are covered in our [Refund and Cancellation Policy](/legal/refunds), which forms part of these Terms. Nothing in these Terms takes away your rights under the Federal Competition and Consumer Protection Act 2018 or other Nigerian consumer law.` },

    { h: "8. Promotions, discounts and referral rewards" },
    { p: `Promo codes, launch offers, free items and referral rewards are subject to our [Catering, Promotions and Referral Terms](/legal/promotions) and to any conditions stated with the offer. They have no cash value and can be withdrawn if misused.` },

    { h: "9. Food safety and allergies" },
    { p: `We prepare food in a small kitchen that handles nuts, fish, shellfish and gluten. We cannot guarantee that any dish is free from them. Eat food promptly after pickup or delivery; we are not responsible for food that is stored or reheated incorrectly after it reaches you.` },

    { h: "10. Intellectual property" },
    { p: `The e'sweet name, logo, the chef-in-the-window icon, the taglines "Your belle go thank you" and "From our hands to your hearts", our photos, menu designs and website content belong to us or our licensors. You may not copy or use them for commercial purposes without our written permission. You may share photos of your own meal and tag us; we love that.` },

    { h: "11. Reviews and content you post" },
    { p: `If you send us reviews, photos or comments, or tag us on social media, you allow us to repost or feature them (with credit where possible). Don't post anything false, offensive or that infringes someone else's rights. We may remove such content.` },

    { h: "12. Our liability" },
    { p: `12.1. Nothing in these Terms limits our liability for death or personal injury caused by our negligence, for fraud, or for anything that cannot be limited under Nigerian law.` },
    { p: `12.2. Otherwise, our total liability for any order is limited to the amount you paid for that order.` },
    { p: `12.3. We are not liable for indirect or consequential losses, or for delays or failures caused by events outside our reasonable control, such as extreme weather, power or network failure, road closures, civil unrest or government action.` },
    { p: `12.4. Links to other websites are for convenience only. We are not responsible for their content.` },

    { h: "13. Indemnity" },
    { p: `You agree to cover any loss we suffer because you broke these Terms, gave false information, or misused the Platform.` },

    { h: "14. Changes to these Terms" },
    { p: `We may update these Terms from time to time. The date at the top shows the latest version. Orders are governed by the Terms in force when the order was placed.` },

    { h: "15. Governing law and disputes" },
    { p: `These Terms are governed by the laws of the Federal Republic of Nigeria. If something goes wrong, please contact us first; we will try to resolve it within 14 days. If we can't agree, either party may refer the dispute to mediation in Ogun State or to the courts of Ogun State, without affecting your right to complain to the Federal Competition and Consumer Protection Commission.` },

    { h: "16. Contact us" },
    { p: `e'sweet (ESWEET MEAL HUB LTD), 20A Idiroko Road, Sango Ota, Ogun State. WhatsApp and phone: +234 706 277 9851. Email: support@e-sweet.ng. Instagram: @esweet_ng. TikTok: @esweet_ng1.` },
  ],
};

const privacy = {
  slug: "privacy",
  title: "Privacy Policy",
  navLabel: "Privacy Policy",
  description: "How e'sweet collects, uses and protects your personal data under the NDPA 2023.",
  intro: [
    `This Privacy Policy explains how ESWEET MEAL HUB LTD, trading as e'sweet ("we", "us"), collects, uses and protects your personal data when you visit e-sweet.ng, order from us, message us or visit our kitchen. We are the data controller for the data described here. We process personal data in line with the Nigeria Data Protection Act 2023 (NDPA) and the regulations and guidance of the Nigeria Data Protection Commission (NDPC), including registration with the NDPC where the law requires it. For anything about your personal data, contact our data protection team at support@e-sweet.ng.`,
  ],
  blocks: [
    { h: "1. Data we collect" },
    {
      table: {
        head: ["Type", "Examples", "Where it comes from"],
        rows: [
          ["Account and sign-in", "Email; password (stored only in hashed form, so we can't read it); one-time codes we email or text you", "You, when you sign up"],
          ["Google sign-in (if you use it)", "Your Google name, email and profile photo", `Google, when you choose "Continue with Google"`],
          ["Identity and contact", "Name, phone number", "You"],
          ["Phone check", "The phone number you give and when you confirmed it by SMS code", "You; our SMS provider"],
          ["Profile photo (optional)", "A small photo you upload", "You"],
          ["Saved addresses", `Label (e.g. "Mum's place"), address, landmark, default address`, "You, in Settings"],
          ["Food preferences", "A standing kitchen note, and allergies if you choose to save them", "You, in Settings → Food preferences"],
          ["Notes our staff save", "How you like your order, an allergy you told us about", "Our staff, from what you tell them"],
          ["Order details", "Items, pickup or delivery, scheduled time, take-away packs, coupon used, kitchen notes, order history", "Your orders"],
          ["Payment details", "Payment reference, amount, status, last 4 card digits. We never receive your full card number or PIN.", "Paystack"],
          ["Window orders", "Items, amount, payment method (cash, transfer, POS); name and phone only if you give them", "Our staff at the serving window"],
          ["Referrals and coupons", "Your referral code (made from your name), who invited you, coupons earned and used", "You and the people you invite"],
          ["Notification choices", "WhatsApp/SMS order updates on or off; promotions on or off", "You, in Settings → Notifications"],
          ["Support reports", "Category, description, order code, photos you send", `You, through "Report an issue" (opens WhatsApp)`],
          ["Communications", "WhatsApp chats, emails, calls, reviews, complaints", "You"],
          ["Device and usage", "IP address, browser, pages visited, cookies and local storage", "Your device, when you use the site (see our [Cookie Policy](/legal/cookies))"],
        ],
      },
    },
    { p: `Allergies and dietary needs are health information, which the law treats as sensitive. If you write one in an order's kitchen note, we use it only for that order. If you save allergies in Food preferences, or ask our staff to note them, we keep them on your account with your explicit consent until you remove them or delete your account. You can remove them at any time in Settings.` },

    { h: "2. Why we use it and our lawful basis" },
    {
      table: {
        head: ["Purpose", "Lawful basis under the NDPA"],
        rows: [
          ["Take, prepare, deliver and support your order", "Performing our contract with you"],
          ["Process payments and refunds, and prevent fraud", "Contract; legitimate interest; legal obligation"],
          ["Contact you about your order (WhatsApp, SMS, call, email)", "Contract"],
          ["Manage your account", "Contract"],
          ["Confirm your email and phone, protect accounts from misuse (codes, limits on attempts)", "Legitimate interest"],
          ["Run the referral programme", "Contract"],
          ["Keep saved allergies on your account", "Your explicit consent"],
          [`Welcome messages, "we miss you" offers and other promotions by WhatsApp or SMS`, "Your consent (Settings → Notifications → Promotions, off unless you turn it on)"],
          ["Improve our menu, website and service", "Legitimate interest"],
          ["Keep tax and accounting records", "Legal obligation"],
          ["Security and handling disputes", "Legitimate interest; legal claims"],
        ],
      },
    },

    { h: "3. Who we share it with" },
    { p: `We don't sell your personal data. We share it only as needed with:` },
    {
      ul: [
        `Paystack, to process online payments and refunds`,
        `our own delivery riders, who are e'sweet staff and see only your name, phone number, address and order`,
        `Google, if you use "Continue with Google"; the map on our home page and our web fonts also come from Google (see our [Cookie Policy](/legal/cookies))`,
        `WhatsApp (Meta), for order updates, support chats and reports`,
        `our SMS provider and email provider, to send codes and order updates`,
        `Cloudflare, for website hosting and security`,
        `our database hosting provider (Neon, running on Amazon Web Services)`,
        `professional advisers`,
        `government or law enforcement bodies, when the law requires it`,
      ],
    },
    { p: `These providers may only use your data to provide their service to us.` },

    { h: "4. Transfers outside Nigeria" },
    { p: `Our website and database are hosted by Cloudflare and Neon (on Amazon Web Services), and WhatsApp and Google are run by companies outside Nigeria, so your data is stored and processed outside Nigeria. When this happens we rely on safeguards the NDPA allows, such as adequacy, contractual protections or your consent.` },

    { h: "5. How long we keep it" },
    {
      ul: [
        `Order and payment records: 6 years, for tax and accounting.`,
        `Sign-ups that never confirm their email: deleted after 7 days.`,
        `One-time codes: expire after 10 minutes.`,
        `Saved allergies and food preferences: until you remove them or delete your account.`,
        `Account details: when you delete your account in Settings → Profile → Delete account, we delete your profile, photo, addresses, food preferences, notification choices, referral record and staff notes straight away. We keep order and payment records for 6 years for tax, without your address, phone or notes.`,
        `Marketing choices: until you turn promotions off.`,
      ],
    },

    { h: "6. Your rights" },
    { p: `Under the NDPA you can ask us to: tell you what data we hold and give you a copy; correct it; delete it; restrict or object to how we use it (including stopping marketing at any time); move it to another provider; and withdraw consent. We don't make decisions about you by automated means alone.` },
    { p: `You can do some of this yourself:` },
    {
      ul: [
        `Delete your account: Settings → Profile → Delete account.`,
        `Stop promotions: Settings → Notifications.`,
        `Remove saved allergies: Settings → Food preferences.`,
        `To change the email on your account, contact us.`,
      ],
    },
    { p: `For anything else, email support@e-sweet.ng or WhatsApp +234 706 277 9851. We will respond within 30 days. If you're unhappy with our answer, you can complain to the Nigeria Data Protection Commission (NDPC).` },

    { h: "7. Security" },
    { p: `We use HTTPS, access controls and trusted providers to protect your data, store passwords only in hashed form, and limit staff access to what they need for their work. No system is completely secure. If a breach is likely to put your rights at risk, we will notify the NDPC within 72 hours of becoming aware of it, and tell you without undue delay.` },

    { h: "8. Children" },
    { p: `Our services are not aimed at children. If you are under 18, you need a parent's or guardian's permission to create an account or pay. If you think a child has given us data without that permission, contact us and we will delete it.` },

    { h: "9. Changes" },
    { p: `We may update this policy. The date at the top shows the latest version, and we'll tell you about major changes on the site or by message.` },

    { h: "10. Contact" },
    { p: `Data protection team, ESWEET MEAL HUB LTD (e'sweet), 20A Idiroko Road, Sango Ota, Ogun State. Email: support@e-sweet.ng. WhatsApp: +234 706 277 9851.` },
  ],
};

const refunds = {
  slug: "refunds",
  title: "Refund and Cancellation Policy",
  navLabel: "Refunds and cancellations",
  description: "When you can cancel an e'sweet order and how we put things right when we get it wrong.",
  intro: [
    `We cook every order fresh, so once cooking starts we can't reuse the food. This policy explains when you can cancel and how we put things right when we get an order wrong.`,
  ],
  blocks: [
    { h: "1. Cancelling an order" },
    { p: `You can follow your order's status in Order history.` },
    {
      table: {
        head: ["Your order shows", "What happens if you cancel"],
        rows: [
          ["Received", "Full refund"],
          ["Cooking (or later)", "No refund, but you can still collect it or we deliver it"],
          ["Scheduled orders", "Free cancellation up to 2 hours before the scheduled time"],
          ["Catering orders", "See our [Catering, Promotions and Referral Terms](/legal/promotions)"],
        ],
      },
    },
    { p: `There is no cancel button on the website. To cancel, WhatsApp +234 706 277 9851 with your order code as soon as possible.` },

    { h: "2. When we cancel" },
    { p: `If we cancel because an item is sold out, the address is more than 9 km from our kitchen, the kitchen is closed unexpectedly or for any reason on our side, you get a full refund.` },

    { h: "3. Problems with your order" },
    { p: `We will refund or replace (your choice, where possible) if:` },
    {
      ul: [
        `an item is missing or you got the wrong item;`,
        `the food is spoiled, undercooked or contains a foreign object;`,
        `the packaging arrived badly damaged or leaking, so the food can't be eaten.`,
      ],
    },
    { p: `To report a problem, use **Report an issue** on the order in Order history, or WhatsApp us, **within 2 hours** of pickup or delivery. Include your order code and a photo of the food and packaging. Please keep the food until we respond, in case we need to collect it.` },

    { h: "4. When we can't refund" },
    {
      ul: [
        `You changed your mind or didn't like the taste after cooking started.`,
        `The delivery failed because of a wrong address, an unreachable phone, or nobody there to receive it (see our [Delivery and Pickup Policy](/legal/delivery)).`,
        `You didn't collect a pickup order within 60 minutes of it being ready.`,
        `The issue comes from how food was stored or reheated after it reached you.`,
        `A pepper level or allergy request wasn't in the kitchen note.`,
      ],
    },

    { h: "5. How refunds are paid" },
    { p: `Online payments are refunded to the original payment method through Paystack. We start the refund within 24 hours of approving it; banks usually take 3–7 working days to show it. Orders paid at the window in cash are refunded in cash; orders paid at the window by transfer or POS are refunded by bank transfer.` },

    { h: "6. Charged but no order?" },
    { p: `If you were debited but didn't get an order confirmation, send us your payment reference. If the order wasn't created, we'll refund in full or create the order for you.` },

    { h: "7. Your rights" },
    { p: `This policy doesn't limit your rights under the Federal Competition and Consumer Protection Act 2018. If you aren't satisfied with how we handled your complaint, you can contact the Federal Competition and Consumer Protection Commission.` },
  ],
};

const delivery = {
  slug: "delivery",
  title: "Delivery and Pickup Policy",
  navLabel: "Delivery and pickup",
  description: "Pickup at the e'sweet window, the delivery area, fees, times and what our riders do.",
  blocks: [
    { h: "1. Pickup" },
    {
      ul: [
        `Pickup at our serving window, 20A Idiroko Road, Sango Ota, is free.`,
        `Most orders are ready in about 15 minutes; allow 20–30 minutes at peak lunch and dinner times.`,
        `Show your order code at the "Pick up here" window. We may ask for the name or phone number on the order.`,
        `Someone else can collect for you if they have the order code.`,
        `Please collect within 60 minutes of the order being ready. After that we can't guarantee quality, and uncollected food may be discarded without refund.`,
      ],
    },

    { h: "2. Delivery area" },
    { p: `We deliver to addresses within 9 km of our kitchen at 20A Idiroko Road, Sango Ota. If your address is further than that, we'll contact you and refund you in full.` },

    { h: "3. Delivery and pack fees" },
    { p: `Delivery is free for now. If we introduce a delivery fee or minimum order, it will be shown clearly at checkout before you pay. A take-away pack fee applies to each food item, for pickup and delivery, and is shown at checkout.` },

    { h: "4. Delivery times" },
    { p: `Delivery times shown are estimates and depend on traffic, weather, distance and how busy the kitchen is. We'll message you if there's a significant delay. You can follow your order in Order history: Received, Cooking, On the way, Delivered.` },

    { h: "5. Receiving your order" },
    {
      ul: [
        `Give a full address, a landmark and a phone number that is on.`,
        `Our rider will call or WhatsApp on arrival and wait up to 10 minutes.`,
        `If you can't be reached, the rider will return to the kitchen and you can collect the order at the window the same day. We redeliver free or refund only if the failure was our fault.`,
        `Riders deliver to the gate, door or reception point that is safe to reach. They won't enter private homes.`,
        `Check that the order is complete and sealed when you receive it. If the seal is broken, tell the rider and contact us before eating.`,
      ],
    },

    { h: "6. Our riders" },
    { p: `Our riders are e'sweet staff. They wear e'sweet vests and carry branded delivery boxes. Please treat them with respect; abusive behaviour may lead to us refusing future orders. Riders don't carry change, as all delivery orders are paid online.` },

    { h: "7. Scheduled orders" },
    { p: `Choose a time at checkout. If we can't make that time, we'll message you before cooking.` },
  ],
};

const allergens = {
  slug: "allergens",
  title: "Allergen and Food Safety Notice",
  navLabel: "Allergens and food safety",
  description: "Allergens in the e'sweet kitchen, spice levels and how to keep your food safe.",
  blocks: [
    { h: "Allergens" },
    { p: `Our kitchen is small and handles **nuts, fish, shellfish and gluten**. We cannot guarantee that any dish is free from these allergens or from cross-contact.` },
    { p: `If you have a food allergy or intolerance:` },
    {
      ul: [
        `Write it in the kitchen note at checkout, or save it in Settings → Food preferences so it's added to every order.`,
        `If it's severe, WhatsApp us on +234 706 277 9851 before ordering.`,
        `If you're not sure a dish is safe for you, please don't order it. We'd rather lose a sale than make you ill.`,
      ],
    },
    { p: `For example: suya spice (yaji) contains groundnut; soups and stews may contain crayfish, stockfish or fish; shawarma bread, pasta and puff-puff contain wheat (gluten).` },

    { h: "Spice levels" },
    { p: `Many of our dishes are spicy. Dishes marked "Spicy" are hot by default. Ask for less pepper in the kitchen note.` },

    { h: "Food safety" },
    {
      ul: [
        `We cook to order and follow the food hygiene and environmental health requirements of Ado-Odo/Ota Local Government and Ogun State.`,
        `Eat hot food within 2 hours of pickup or delivery. If you keep it, refrigerate it promptly and reheat until piping hot. Don't reheat rice more than once.`,
        `Juices, zobo and Chapman are made fresh. Keep them chilled and drink them the same day.`,
      ],
    },
    { p: `If you feel unwell after eating our food, seek medical help first, then contact us on +234 706 277 9851 with your order code so we can investigate.` },
  ],
};

const cookies = {
  slug: "cookies",
  title: "Cookie Policy",
  navLabel: "Cookie Policy",
  description: "The cookies and local storage e-sweet.ng uses, and your choices.",
  intro: [
    `We use cookies and similar technologies, such as your browser's local storage, to make e-sweet.ng work. They keep you signed in, remember your bag, your checkout choices and your saved details on this device, and let Cloudflare protect the site from bots and attacks. These are essential, so they don't need your consent.`,
  ],
  blocks: [
    {
      table: {
        head: ["Type", "What it does", "Set by"],
        rows: [
          ["Essential", "Keeps you signed in, remembers your bag and checkout, keeps the site secure", "e'sweet; Cloudflare"],
          ["Preferences", "Remembers choices like your delivery address or pickup option on this device", "e'sweet"],
          ["Google services", "The map on our home page is a Google Map, and our web fonts load from Google Fonts. When a page with them loads, your browser sends your IP address to Google, and Google Maps may set its own cookies.", "Google"],
        ],
      },
    },
    { p: `We don't use advertising or tracking cookies, and we don't run analytics tools.` },
    { p: `**Your choices.** You can clear or block cookies and local storage in your browser settings at any time. Blocking essential cookies may stop ordering from working. For how Google uses data, see [Google's privacy policy](https://policies.google.com/privacy).` },
    { p: `For how we handle personal data, see our [Privacy Policy](/legal/privacy). If we add advertising or analytics tools in future, we will update this policy and ask for your consent first.` },
  ],
};

const promotions = {
  slug: "promotions",
  title: "Catering, Promotions and Referral Terms",
  navLabel: "Catering, promotions and referrals",
  description: "Terms for e'sweet catering and bulk orders, promo codes and the referral programme.",
  blocks: [
    { h: "Catering and bulk orders" },
    {
      ul: [
        `We cook party trays, jollof, small chops and more for events and offices. Give us at least 48 hours' notice; events of more than 100 guests need 7 days.`,
        `Send the date, time, guest count, menu, delivery address and any allergies by WhatsApp to +234 706 277 9851. We'll send a written quote.`,
        `A 50% deposit confirms your booking. The balance is due 24 hours before the event. Dates are not held without a deposit.`,
        `Changes to quantity or menu are possible up to 48 hours before the event, subject to an updated quote.`,
        `Cancellation: more than 72 hours before the event, full refund of the deposit; 24–72 hours before, 50% of the deposit refunded; less than 24 hours, the deposit is not refundable because ingredients have been bought.`,
        `Delivery and set-up for catering may carry a fee shown in the quote.`,
        `Food should be served within 2 hours of delivery. We are not responsible for quality once food has been left out longer than that.`,
      ],
    },

    { h: "Promotions and promo codes" },
    {
      ul: [
        `Launch offers and other promotions are limited to one per person, while stocks last, on the dates stated.`,
        `Promo codes (for example, our "We miss you" offer) can't be combined unless stated, have no cash value, can't be exchanged or transferred, and expire on the date shown with the code.`,
        `If an order using a promo code is refunded, the code may not be reissued.`,
        `We may end or change a promotion at any time, and cancel rewards obtained by fraud or misuse (for example, multiple accounts).`,
        `Competitions and giveaways will have their own entry rules, published with the competition. Winners may be asked to agree to their name and photo being shared.`,
      ],
    },

    { h: "Referral programme" },
    {
      ul: [
        `Share your referral link from your account. A friend who signs up with it gets ₦500 off their first order of ₦3,000 or more.`,
        `When that order is completed, and once your friend has confirmed their phone number, you get a ₦500 reward.`,
        `You can't use your own code, each person can have only one account, and one coupon can be used per order.`,
        `Rewards have no cash value and expire 90 days after they are issued.`,
        `We may change or end the referral programme, and cancel rewards obtained by misuse.`,
      ],
    },
  ],
};

// In the order the document lists them (and the pages' side menu shows).
export const LEGAL_PAGES = [terms, privacy, refunds, delivery, allergens, cookies, promotions];

export const LEGAL_BASE = "/legal";
export const legalPath = (slug) => `${LEGAL_BASE}/${slug}`;
export const findLegalPage = (slug) => LEGAL_PAGES.find((page) => page.slug === slug) ?? null;
