/** Prevent destructive dev tools and predictable demo credentials on shared databases. */
/** @param {string} databaseUrl */
function isLocalDatabase(databaseUrl) {
  const url = new URL(databaseUrl);
  if (url.protocol === "file:") return url.hostname === "";
  return ["localhost", "127.0.0.1", "[::1]"].includes(
    url.hostname.toLowerCase(),
  );
}

module.exports = { isLocalDatabase };
