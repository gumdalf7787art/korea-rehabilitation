export function managementUrl(tab, params = {}) {
  const query = new URLSearchParams({ view: "manage", tab, ...params });
  return "/member?" + query;
}

export function handoutAdminUrl(params = {}) {
  return managementUrl("events", { section: "handouts", ...params });
}

export function conferenceTrendFilters({ trendYears, trendSeason }) {
  return {
    trendYears: trendYears === "5" ? "5" : "3",
    trendSeason: ["spring", "fall"].includes(trendSeason) ? trendSeason : "all",
  };
}
