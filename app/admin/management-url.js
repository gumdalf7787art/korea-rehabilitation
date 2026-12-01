export function managementUrl(tab, params = {}) {
  const query = new URLSearchParams({ view: "manage", tab, ...params });
  return "/member?" + query;
}
