/* Public AdSense site verification. Set an Ad Manager unit when rewarded demand is ready. */
const ArcadePierSettings = (() => {
  const gameOrigin = "https://payroll-arcade-pier.pages.dev";
  const home = "https://payroll-arcade.pages.dev";
  const dashboardOrigins = [home, "https://payroll-arcade-hk.spicy-dog-4235.chatgpt.site"];
  const publisherId = "pub-2974854560906868";
  const adUnitPath = "";
  const authorizedSellers = ["google.com, pub-2974854560906868, DIRECT, f08c47fec0942fa0"];
  const markets = ["HK", "MO", "TW", "US"];
  function validUnit(path) {
    return (
      typeof path === "string" &&
      /^\/[1-9]\d{0,19}(?:,[1-9]\d{0,19})?(?:\/[\w.-]+)+$/.test(path) &&
      !/^\/(?:6355419|22639388115)(?:[,/])/.test(path)
    );
  }
  return Object.freeze({
    gameOrigin,
    home,
    dashboardOrigins,
    publisherId,
    adUnitPath,
    authorizedSellers,
    markets,
    validUnit,
  });
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadePierSettings;
