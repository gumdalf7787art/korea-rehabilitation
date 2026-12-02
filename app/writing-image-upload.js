export async function uploadEditorImage(url, file) {
  const response = await fetch(url, { method: "POST", body: file }).catch(() => null);
  const data = await response?.json().catch(() => null);
  if (!response?.ok || !data?.key) throw new Error(data?.error || "이미지를 올리지 못했습니다. 다시 시도해 주세요.");
  return { key: data.key };
}
