export function detectPlatform(platforms, url) {
  if (!platforms?.length || !url) return null;
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  return (
    platforms.find((platform) =>
      platform.hosts.some((candidate) => host === candidate || host.endsWith(`.${candidate}`))
    ) || null
  );
}

export function platformLabel(platforms, id) {
  return platforms.find((platform) => platform.id === id)?.label || "";
}
