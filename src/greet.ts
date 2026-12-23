export function greet(
  name?: string,
  greeting?: string,
  upper = false,
  lower = false,
): string {
  const trimmedName = name?.trim() || "World";
  const trimmedGreeting = greeting?.trim() || "Hello";
  const shownName = upper
    ? trimmedName.toUpperCase()
    : lower
      ? trimmedName.toLowerCase()
      : trimmedName;
  return `${trimmedGreeting}, ${shownName}!`;
}
