// Amounts in the app are naira (₦1,500 is 1500). The API sends and stores
// every amount as integer kobo (₦1,500 is 150000), so anything from the API
// goes through nairaFromKobo before it is shown.
export const formatNaira = (amount) =>
  `₦${Number(amount || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

export const nairaFromKobo = (kobo) => Number(kobo || 0) / 100;

export const formatKobo = (kobo) => formatNaira(nairaFromKobo(kobo));
