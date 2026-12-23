export function greet(
  name?: string,
  greeting?: string,
  upper = false,
  mark?: string,
): string {
  const trimmedName = name?.trim() || "World";
  const trimmedGreeting = greeting?.trim() || "Hello";
  const trimmedMark = mark?.trim() || "!";
  return `${trimmedGreeting}, ${upper ? trimmedName.toUpperCase() : trimmedName}${trimmedMark}`;
}
