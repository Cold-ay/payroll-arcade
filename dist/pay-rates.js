/* salary stores the quoted amount in the selected unit. Older ledgers store a monthly amount. */
const PayRates = (() => {
  "use strict";
  const basis = pay => pay.basis === undefined ? "monthly" : pay.basis;
  const employment = pay => pay.employment === undefined ? "full-time" : pay.employment;

  function valid(pay) {
    return Boolean(pay && ["hourly", "daily", "monthly"].includes(basis(pay)) &&
      ["full-time", "part-time"].includes(employment(pay)) &&
      Number.isFinite(pay.salary) && pay.salary >= .01 && pay.salary <= 99999999.99 &&
      Number.isInteger(pay.days) && pay.days >= 1 && pay.days <= 31 &&
      Number.isFinite(pay.hours) && pay.hours >= .25 && pay.hours <= 24 && typeof pay.autoStop === "boolean" &&
      (pay.pauseOnClose === undefined || typeof pay.pauseOnClose === "boolean"));
  }
  function hourly(pay, days = pay.days, hours = pay.hours) {
    switch (basis(pay)) {
      case "hourly": return pay.salary;
      case "daily": return pay.salary / hours;
      default: return pay.salary / (days * hours);
    }
  }
  function monthly(pay, days = pay.days, hours = pay.hours) {
    switch (basis(pay)) {
      case "hourly": return pay.salary * hours * days;
      case "daily": return pay.salary * days;
      default: return pay.salary;
    }
  }
  return { basis, employment, valid, hourly, monthly };
})();
if (typeof module !== "undefined" && module.exports) module.exports = PayRates;
