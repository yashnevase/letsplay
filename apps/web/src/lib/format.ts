/** Display dates at the venue's local edge and keep paise out of presentation. */
const zone = "Asia/Kolkata";
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
export const money = (paise: number) => currency.format(paise / 100);
export const localDate = (date = new Date()) =>
  date.toLocaleDateString("sv-SE", { timeZone: zone });
export const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: zone,
  });
export const formatDay = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    weekday: "short",
    timeZone: zone,
  });
