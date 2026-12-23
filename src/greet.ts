export function greet(
  name?: string,
  greeting?: string,
  upper = false,
  suffix?: string,
): string {
  const trimmedName = name?.trim() || "World";
  const trimmedGreeting = greeting?.trim() || "Hello";
  const trimmedSuffix = suffix?.trim() || "!";
  return `${trimmedGreeting}, ${upper ? trimmedName.toUpperCase() : trimmedName}${trimmedSuffix}`;
}
