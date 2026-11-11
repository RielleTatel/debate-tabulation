export async function api<T>(
  path: string,
  body?: unknown,
  method = "POST",
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: "same-origin",
    ...(body === undefined
      ? {}
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error ?? "The request could not be completed.");
  return result as T;
}
export const field = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim();
export const numberText = (value: number) =>
  new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value);
export const stageName = (stage: string, index: number) =>
  stage === "preliminary"
    ? `Round ${index}`
    : stage === "semifinal"
      ? "Semifinals"
      : "Final";
export const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "The operation could not be completed.";
